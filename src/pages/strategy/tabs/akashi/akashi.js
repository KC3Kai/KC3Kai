(function(){
	"use strict";
	
	KC3StrategyTabs.akashi = new KC3StrategyTab("akashi");
	
	KC3StrategyTabs.akashi.definition = {
		tabSelf: KC3StrategyTabs.akashi,
		upgrades: {},
		today: {},
		todaySortedIds: [],
		ships: [],
		gears: [],
		heldGearRosterIds: [],
		instances: {},
		hideNotImprovable: false,
		showEquippedLocked: false,
		akashiCacheKey: "akashi:equiplist",
		
		/* INIT
		Prepares static data needed
		---------------------------------*/
		init :function(){
			// Get upgrade data
			var akashiData = $.ajax('../../data/akashi.json', { async: false }).responseText;
			this.upgrades = JSON.parse(akashiData);
			ConfigManager.load();
			this.showEquippedLocked = !!ConfigManager.sr_akashi_slock;
		},

		/* RELOAD
		Prepares latest player data
		---------------------------------*/
		reload :function(){
			const self = this;
			PlayerManager.hq.load();
			PlayerManager.loadConsumables();
			PlayerManager.loadBases();
			KC3ShipManager.load();
			KC3GearManager.load();
			
			this.ships = [];
			this.gears = [];
			this.heldGearRosterIds = [];
			this.instances = {};
			this.priorities = this.getPriorities();
			this.clearCache(this.currentDayName || KC3StrategyTabs.pageParams[1]);
			
			// Get API IDs of all player ships, remember all roster IDs of gears they hold
			$.each(KC3ShipManager.list, function(index, ThisShip){
				if(self.ships.indexOf(ThisShip.masterId) === -1){
					self.ships.push(ThisShip.masterId);
					// Doesn't matter to hold some -1 in array
					self.heldGearRosterIds.push(...ThisShip.items);
				}
			});
			
			// Get all roster IDs of planes held in LBAS
			$.each(PlayerManager.bases, function(index, LandBase){
				for(var squad in LandBase.planes){
					self.heldGearRosterIds.push(LandBase.planes[squad].api_slotid);
				}
			});
			$.each(PlayerManager.baseConvertingSlots, function(index, rosterId){
				self.heldGearRosterIds.push(rosterId);
			});
			
			// Get API IDs of all player gear
			$.each(KC3GearManager.list, function(index, ThisGear){
				if(self.gears.indexOf(ThisGear.masterId) === -1){
					self.gears.push(ThisGear.masterId);
				}
				
				if(typeof self.instances[ThisGear.masterId] == "undefined"){
					self.instances[ThisGear.masterId] = {
						total:0, star0:0, star0_5:0, star6_9:0, starmax:0,
						unequipped:0, free:0, freestar0:0
					};
				}
				self.instances[ThisGear.masterId].id = ThisGear.masterId;
				self.instances[ThisGear.masterId].total += 1;
				self.instances[ThisGear.masterId].star0 += (!ThisGear.stars) & 1;
				self.instances[ThisGear.masterId].star0_5 += (!ThisGear.stars || ThisGear.stars < 6) & 1;
				self.instances[ThisGear.masterId].star6_9 += (ThisGear.stars >= 6 && ThisGear.stars < 10) & 1;
				self.instances[ThisGear.masterId].starmax += (ThisGear.stars == 10) & 1;
				// amount of every single level, for costs different from others in the same range
				const byLevel = self.instances[ThisGear.masterId].byLevel = self.instances[ThisGear.masterId].byLevel || {};
				byLevel[ThisGear.stars || 0] = (byLevel[ThisGear.stars || 0] || 0) + 1;
				self.instances[ThisGear.masterId].unequipped += 1 & (self.heldGearRosterIds.indexOf(ThisGear.itemId) === -1);
				self.instances[ThisGear.masterId].free += 1 & (!ThisGear.lock &&
					self.heldGearRosterIds.indexOf(ThisGear.itemId) === -1);
				self.instances[ThisGear.masterId].freestar0 += 1 & (!ThisGear.stars && !ThisGear.lock &&
					self.heldGearRosterIds.indexOf(ThisGear.itemId) === -1);
			});
		},
		
		/* EXECUTE
		Places data onto the interface
		---------------------------------*/
		execute :function(){
			const self = this;
			if(!KC3Master.available) { return; }
			self.hideNotImprovable = false;
			$(".loading").show();
			const equipListElm = $(".tab_akashi .equipment_list");

			$(".tab_akashi .weekday").each(function(){
				$(this).text(Date.getDayName($(this).prop("id").substr(8)).toUpperCase());
			});
			$(".tab_akashi .weekday").on("click", function(e){
				if(e.altKey) {
					KC3StrategyTabs.gotoTab(null, $(this).data("value"));
				} else {
					const extraParams = KC3StrategyTabs.pageParams.slice(2);
					KC3StrategyTabs.gotoTab(null, extraParams.every(v => !v) ? $(this).data("value") :
						[$(this).data("value"), ...extraParams]);
				}
			});

			$("#disabled_toggle").on("click", function(){
				self.hideNotImprovable = !self.hideNotImprovable;
				const toggleClasses = ".equipment.disabled,"
					+ (self.showEquippedLocked ? "" : ".equipment.equipped,")
					+ ".equipment.insufficient";
				$(toggleClasses, equipListElm).toggle(!self.hideNotImprovable);
			});

			if(KC3StrategyTabs.pageParams[3] !== undefined){
				this.showEquippedLocked = !!parseInt(KC3StrategyTabs.pageParams[3]);
				ConfigManager.load();
				ConfigManager.sr_akashi_slock = this.showEquippedLocked;
				ConfigManager.save();
			}
			const refreshOnToggleEquippedLocked = () => {
				$(".loading").show();
				$("#equipped_checkbox").prop("disabled", true);
				$(".equipment.disabled,.equipment.equipped,.equipment.insufficient", equipListElm).show();
				this.reload();
				// To recheck consumable items if locked
				setTimeout(function(){
					KC3StrategyTabs.gotoTab(null, [KC3StrategyTabs.pageParams[1], KC3StrategyTabs.pageParams[2],
						self.showEquippedLocked & 1]);
				}, 0);
			};
			$("#equipped_checkbox").on("change", function(){
				self.showEquippedLocked = this.checked;
				refreshOnToggleEquippedLocked();
			}).prop("checked", this.showEquippedLocked);

			// Link to weekday specified by hash parameter
			if(!!KC3StrategyTabs.pageParams[1]){
				this.showDay(KC3StrategyTabs.pageParams[1], KC3StrategyTabs.pageParams[2]);
			}else{
				// Select today
				this.showDay();
			}

			// Clear cache of other days (and refresh current) on priorities changed
			const updateCachedHtml = (refreshCurrent = true) => {
				this.clearCache();
				if (refreshCurrent) {
					const dowKey = this.getCacheKey(this.currentDayName);
					KC3Cache.setSync(dowKey, equipListElm.html());
				}
			};
			$(".eq_priority--toggle").on("click", function () {
				const ThisBox = $(this).closest(".equipment");
				const itemId = Number(ThisBox.data("item_id"));
				if (self.priorities.includes(itemId)) {
					self.priorities = self.priorities.filter((id) => id !== itemId);
				} else {
					self.priorities.push(itemId);
				}
				self.savePriorities();
				$(this).toggleClass("on");
				$(".eq_priority--up, .eq_priority--down", ThisBox).toggleClass("off");
				// ensure item on next show will get new position
				updateCachedHtml(false);
			});

			$(".eq_priority--up").on("click", function () {
				if ($(this).hasClass("off")) return;
				const ThisBox = $(this).closest(".equipment");
				const prev = ThisBox.prev();
				// if previous element exists and it's not favorite
				if (prev.length > 0 && prev.find(".eq_priority--toggle.on").length === 0){
					// just reload akashi list
					return self.execute();
				}
				// otherwise move item in priority list
				const itemId = Number(ThisBox.data("item_id"));
				if (self.priorities.indexOf(itemId) === 0) return;
				const index = self.priorities.indexOf(itemId);
				const newIndex = self.priorities.indexOf(prev.data("item_id"));
				self.priorities.splice(index, 1);
				self.priorities.splice(newIndex, 0, itemId);
				self.savePriorities();
				prev.before(ThisBox);
				updateCachedHtml();
			});

			$(".eq_priority--down").on("click", function () {
				if ($(this).hasClass("off")) return;
				const ThisBox = $(this).closest(".equipment");
				const next = ThisBox.next();
				// if previous element exists and it's not favorite
				if (next.length > 0 && next.find(".eq_priority--toggle.on").length === 0){
					// just reload akashi list
					return self.execute();
				}
				// otherwise move item in priority list
				const itemId = Number(ThisBox.data("item_id"));
				if (self.priorities.indexOf(itemId) === self.priorities.length - 1) return;
				const index = self.priorities.indexOf(itemId);
				const newIndex = self.priorities.indexOf(next.data("item_id"));
				self.priorities.splice(index, 1);
				self.priorities.splice(newIndex, 0, itemId);
				self.savePriorities();
				next.after(ThisBox);
				updateCachedHtml();
			});

			$(".loading").fadeOut();
		},
		
		showDay :function(dayName, viewMasterId){
			const self = this;
			const todayDow = Date.getJstDate().getDay();
			dayName = (dayName || $("#weekday-{0}".format(todayDow)).data("value")).toLowerCase();
			const dayIdx = {"sun":0,"mon":1,"tue":2,"wed":3,"thu":4,"fri":5,"sat":6}[dayName];
			$(".weekdays .weekday").removeClass("active");
			$(".weekdays .weekday[data-value={0}]".format(dayName)).addClass("active");
			var ResBox;
			this.currentDayName = dayName;
			this.today = this.upgrades[dayName];
			// Sort gears order by category ID asc, master ID asc
			this.todaySortedIds = Object.keys(this.today).map(v => Number(v)).sort((a, b) => {
				if(self.priorities.includes(a) || self.priorities.includes(b)) {
					if(!self.priorities.includes(a)) return 1;
					if(!self.priorities.includes(b)) return -1;
					return self.priorities.indexOf(a) - self.priorities.indexOf(b);
				}
				return (KC3Master.slotitem(a).api_type || [])[2] - (KC3Master.slotitem(b).api_type || [])[2]
					|| Number(a) - Number(b);
			});
			
			const shipClickFunc = function(e){
				KC3StrategyTabs.gotoTab("mstship", $(this).attr("alt"));
			};
			const gearClickFunc = function(e){
				if(e.altKey) {
					KC3StrategyTabs.gotoTab(null, dayName, $(this).attr("alt"));
				} else {
					KC3StrategyTabs.gotoTab("mstgear", $(this).attr("alt"));
				}
			};
			const gearNameClickFunc = function(e){
					KC3StrategyTabs.gotoTab("gears", $(this).data("item_type3"), $(this).data("item_id"));
			};
			const toAmountStr = function(v){
				return typeof v === "undefined" || v < 0  ? "?" : String(v);
			};
			const destructConsumeResource = function(res4, res5){
				var [itemName, itemCount] = Array.isArray(res4) ? res4[0] : [res4, res5];
				itemName = typeof itemName === "string" || itemName > 0 ? itemName : null;
				return [itemName, itemCount];
			};
			const toSlotOrUseItem = function(v){
				return typeof v === "string" && v.startsWith("consumable")
					? [Number(v.match(/_(\d+)$/)[1]), KC3Meta.useItemName(v.match(/_(\d+)$/)[1])]
					: KC3Master.slotitem(v);
			};
			const showDevScrew = function(stars, devmats, devmatsGS, screws, screwsGS){
				$(".eq_res_value.devmats.plus{0} .val".format(stars), ResBox)
					.text(toAmountStr(devmats));
				$(".eq_res_value.devmats.plus{0} .cnt".format(stars), ResBox)
					.text("({0})".format(toAmountStr(devmatsGS)));
				$(".eq_res_value.screws.plus{0} .val".format(stars), ResBox)
					.text(toAmountStr(screws));
				$(".eq_res_value.screws.plus{0} .cnt".format(stars), ResBox)
					.text("({0})".format(toAmountStr(screwsGS)));
			};
			const showConsumedItem = function(stars, consumedItem, amount, container = ResBox){
				if(!consumedItem){
					$(".eq_res_icon.consumed_icon.plus{0}".format(stars), container).hide();
					$(".eq_res_value.consumed_name.plus{0}".format(stars), container).hide();
					return;
				}
				// Array represents the id and name of useitem (not slotitem)
				if(Array.isArray(consumedItem)){
					$(".eq_res_icon.consumed_icon.plus{0} img".format(stars), container)
						.attr("src", KC3Meta.useitemIcon(consumedItem[0]))
						.parent().removeClass("hover").addClass("useitem");
					$(".eq_res_value.consumed_name.plus{0} .val".format(stars), container)
						.text(consumedItem[1])
						.removeClass("hover")
						.attr("title", "[{0}] {1}".format(consumedItem[0], consumedItem[1]));
					$(".eq_res_value.consumed_name.plus{0} .cnt".format(stars), container)
						.text("x{0}".format(toAmountStr(amount)));
					return;
				}
				$(".eq_res_icon.consumed_icon.plus{0} img".format(stars), container)
					.attr("src", KC3Meta.itemIcon(consumedItem.api_type[3]));
				$(".eq_res_icon.consumed_icon.plus{0}".format(stars), container)
					.attr("alt", consumedItem.api_id);
				$(".eq_res_value.consumed_name.plus{0} .val".format(stars), container)
					.attr("data-item_id", consumedItem.api_id)
					.attr("data-item_type3", consumedItem.api_type[3])
					.addClass("hover")
					.text(KC3Meta.gearName(consumedItem.api_name))
					.attr("title", "[{0}] {1}".format(consumedItem.api_id, KC3Meta.gearName(consumedItem.api_name)));
				$(".eq_res_value.consumed_name.plus{0} .cnt".format(stars), container)
					.text("x{0}".format(toAmountStr(amount)));
			};
			const showConsumedItemList = function(stars, resArrElm4, resArrElm5, container = ResBox){
				var consumedResArr = Array.isArray(resArrElm4) ? resArrElm4 : [[resArrElm4, resArrElm5]];
				consumedResArr.forEach((res, i) => {
					let [itemName, itemCount] = destructConsumeResource(res[0], res[1]);
					if(i === 0){
						if(itemName !== null){
							let consumedItem = toSlotOrUseItem(itemName);
							showConsumedItem(stars, consumedItem, itemCount, container);
							checkConsumedItem(stars, consumedItem, itemCount, container);
						} else {
							showConsumedItem(stars, null, container);
						}
					} else if(itemName !== null){
						let extraBox = $(".extra_consumed.template.plus{0}".format(stars), container)
							.clone().removeClass("template")
							.appendTo($(".eq_res_line.plus{0}".format(stars), container));
						let consumedItem = toSlotOrUseItem(itemName);
						showConsumedItem(stars, consumedItem, itemCount, extraBox);
						checkConsumedItem(stars, consumedItem, itemCount, extraBox);
						extraBox.show();
					}
				});
			};
			const checkDevScrew = function(stars, itemId, devmats, screws){
				var redLine = false;
				if((PlayerManager.consumables.devmats || 0) < devmats){
					redLine = true;
					$(".eq_res_value.devmats.plus{0} .val".format(stars), ResBox).addClass("insufficient");
				}
				if((PlayerManager.consumables.screws || 0) < screws){
					redLine = true;
					$(".eq_res_value.screws.plus{0} .val".format(stars), ResBox).addClass("insufficient");
				}
				$(".eq_res_label.plus{0}".format(stars), ResBox).attr("title",
					(self.instances[itemId]||{})["star"+stars] || 0);
				if(!self.instances[itemId] || !self.instances[itemId]["star"+stars]){
					redLine = true;
					$(".eq_res_label.plus{0}".format(stars), ResBox).addClass("insufficient");
				}
				if(redLine){
					$(".eq_res_line.plus{0}".format(stars), ResBox).addClass("insufficient");
				}
			};
			const checkConsumedItem = function(stars, consumedItem, amount, container = ResBox){
				$(".eq_res_value.consumed_name.plus{0} .cnt".format(stars), container)
					.removeClass("insufficient locked")
					.removeAttr("title");
				// Check useitem instead of slotitem
				if(Array.isArray(consumedItem)){
					if((PlayerManager.getConsumableById(consumedItem[0] || 0) || 0) < amount){
						$(".eq_res_line.plus{0}".format(stars), container).addClass("insufficient");
						$(".eq_res_value.consumed_name.plus{0} .cnt".format(stars), container).addClass("insufficient");
					}
					return;
				}
				$(".eq_res_value.consumed_name.plus{0} .cnt".format(stars), container).attr("title",
					"{0} (\u2605+0 /total: {1} /{2})".format(
						(self.instances[consumedItem.api_id]||{}).freestar0 || 0,
						(self.instances[consumedItem.api_id]||{}).star0 || 0,
						(self.instances[consumedItem.api_id]||{}).total || 0
					)
				);
				if(!self.instances[consumedItem.api_id]
					|| self.instances[consumedItem.api_id].star0 < amount){
					$(".eq_res_line.plus{0}".format(stars), container).addClass("insufficient");
					$(".eq_res_value.consumed_name.plus{0} .cnt".format(stars), container).addClass("insufficient");
				} else if(!!self.instances[consumedItem.api_id]
					&& self.instances[consumedItem.api_id].freestar0 < amount){
					$(".eq_res_line.plus{0}".format(stars), container).addClass(self.showEquippedLocked ? "locked" : "insufficient");
					$(".eq_res_value.consumed_name.plus{0} .cnt".format(stars), container).addClass("locked");
				}
			};
			
			//console.time(dowKey);
			const dowKey = this.getCacheKey(dayName);
			const equipListElm = $(".tab_akashi .equipment_list");
			KC3Cache.getOrInsertComputed(dowKey, () => {
				equipListElm.html("");
				const boxTemplate = $(".tab_akashi .factory .equipment");
				const shipBoxTemplate = $(".tab_akashi .factory .eq_ship");
				const resBoxTemplate = $(".tab_akashi .factory .eq_res");
				$.each(this.todaySortedIds, function(_, itemId){
					const shipList = self.today[itemId];
					const itemMst = KC3Master.slotitem(itemId);
					const itemName = KC3Meta.gearNameById(itemId);
					const itemIconType = (itemMst.api_type || [])[3] || 0;
					
					const ThisBox = boxTemplate.clone();
					ThisBox.attr("data-item_id", itemId)
						.attr("id", "akashi-{0}-{1}".format(dayName, itemId));
					$(".eq_priority--toggle", ThisBox)
						.toggleClass("on", self.priorities.includes(Number(itemId)));
					$(".eq_priority--up,.eq_priority--down", ThisBox)
						.toggleClass("off", !self.priorities.includes(Number(itemId)));

					$(".eq_icon img", ThisBox)
						.attr("src", KC3Meta.itemIcon(itemIconType))
						.attr("alt", itemId);
					$(".eq_name", ThisBox).text(itemName)
						.attr("title", "[{0}] {1}".format(itemId, itemName))
						// Must use attr format instead of jq data, in order to be cached as html
						.attr("data-item_id", itemId).attr("data-item_type3", itemIconType);
					
					var hasShip = false;
					// If shipList not empty means all ships can upgrade this item
					if(shipList.length === 0){
						hasShip = true;
					}
					
					// If player has this item, check for marking
					const hasGear = self.gears.indexOf(parseInt(itemId, 10)) > -1;
					
					for(let idx in shipList){
						const shipId = shipList[idx];
						
						// If player has any of needed ships, check for marking
						if(self.ships.indexOf( shipId ) > -1){
							hasShip = true;
						}
						
						// Add to ship list
						const ShipBox = shipBoxTemplate.clone();
						$(".eq_ship_icon img", ShipBox)
							.attr("src", KC3Meta.shipIcon(shipId, undefined, false))
							.attr("alt", shipId);
						$(".eq_ship_name", ShipBox)
							.text( KC3Meta.shipName(shipId))
							.attr("title", "[{0}] {1}".format(shipId, KC3Meta.shipName(shipId)));
						$(".eq_ships", ThisBox).append(ShipBox);
					}
					
					// If doesn't have either ship or gear, show disabled red box
					ThisBox.toggleClass("disabled", !hasGear || !hasShip)
					// If all gear equipped, show yellow box
						.toggleClass("equipped", hasGear && hasShip && !self.instances[itemId].unequipped);
					
					const imps = WhoCallsTheFleetDb.getItemImprovement(itemId);
					var dbSecShips = [];
					if(Array.isArray(imps) && imps.length > 0){
						const improveList = [];
						$.each(imps, function(_, imp){
							var dowReq = false;
							imp.req.forEach(function(reqArr){
								// DOW check
								dowReq |= !Array.isArray(reqArr[0]) || reqArr[0][dayIdx];
								// Yet another has ship check on reqArr[1]
								if(reqArr[0][dayIdx] && Array.isArray(reqArr[1]))
									dbSecShips.push(...reqArr[1]);
							});
							if(dowReq) improveList.push(imp);
						});
						if(dbSecShips.length){
							$(".eq_ships", ThisBox).attr("title", "[{0}]".format(dbSecShips.join(",")));
							// Check inconsistent part of required ships for developers, obsoleted since WCTFDB no longer updated
							/*
							if(ConfigManager.devOnlyPages){
								if(shipList.length !== dbSecShips.length || dbSecShips.some(id => !shipList.includes(id)))
									$(".eq_ships", ThisBox).css("background-color", "aquamarine");
								if(shipList.some(id => !dbSecShips.includes(id)))
									$(".eq_ships", ThisBox).css("background-color", "aliceblue");
							}
							*/
						}
						$.each(improveList, function(_, imp){
							ResBox = resBoxTemplate.clone();
							var resArr = imp.resource || [[]];
							
							// Add some precondition ship icons as not check them yet
							if(improveList.length > 1){
								const shipIcons = $(".eq_res_label.material", ResBox);
								shipIcons.empty();
								imp.req.forEach(function(reqArr){
									if(reqArr[0][dayIdx] && reqArr[1] && reqArr[1].length){
										reqArr[1].forEach(function(reqShipId){
											const remodel = WhoCallsTheFleetDb.getShipRemodel(reqShipId);
											if(!remodel || !remodel.prev
												|| reqArr[1].indexOf(remodel.prev) < 0){
												shipIcons.append(
													$("<img/>").attr("src", KC3Meta.shipIcon(reqShipId, undefined, false))
													.width("16px").height("16px").attr("title", "[{0}]".format(reqShipId))
												);
											}
										});
									}
								});
							}
							
							$(".eq_res_value.fuel", ResBox).text(toAmountStr(resArr[0][0]));
							$(".eq_res_value.ammo", ResBox).text(toAmountStr(resArr[0][1]));
							$(".eq_res_value.steel", ResBox).text(toAmountStr(resArr[0][2]));
							$(".eq_res_value.bauxite", ResBox).text(toAmountStr(resArr[0][3]));
							if(PlayerManager.hq.lastMaterial[0] < resArr[0][0]
								|| PlayerManager.hq.lastMaterial[1] < resArr[0][1]
								|| PlayerManager.hq.lastMaterial[2] < resArr[0][2]
								|| PlayerManager.hq.lastMaterial[3] < resArr[0][3]){
								$(".eq_res_line.material", ResBox).addClass("insufficient");
							}

							const maxLevel = imp.max_level || 11;
							const groupArr = ["0_5", "6_9", "max"];

							for (let i = 0; i < 2; i++) {
								const group = [parseInt(groupArr[i][0]), parseInt(groupArr[i][2])];
								const res = resArr[i + 1];

								// if group is unreachable due to level cap, hide it
								if (group[0] >= maxLevel) {
									$(".eq_res_line.plus{0}".format(groupArr[i]), ResBox).addClass("insufficient").hide();
								} else {
									showDevScrew(groupArr[i], res[0], res[1], res[2], res[3]);
									checkDevScrew(groupArr[i], itemId, res[1], res[2]);
									showConsumedItemList(groupArr[i], res[4], res[5]);

									if (group[0] < maxLevel && group[1] + 1 >= maxLevel) {
										// Gears reached the max level can not be improved any more
										const byLevel = (self.instances[itemId] || {}).byLevel || {};
										const owned = Object.keys(byLevel).reduce((sum, level) => sum + (level >= group[0] && level < maxLevel ? byLevel[level] : 0), 0);
										$(".eq_res_label.plus{0}".format(groupArr[i]), ResBox).html("&#x2605;+{0}~+{1}".format(group[0], maxLevel - 1))
											.attr("title", owned).toggleClass("insufficient", !owned);
										if(!owned) $(".eq_res_line.plus{0}".format(groupArr[i]), ResBox).addClass("insufficient");
										// add level cap note
										$("<div/>").addClass("eq_res_line plus_level level_extras")
											.append($("<div/>").addClass("eq_res_label").html("&nbsp;"))
											.append($("<div/>").addClass("level_extra").append(
												$("<span/>").addClass("level_label").html("max &#x2605;+{0}".format(maxLevel))
											)).insertBefore($(".eq_res_line.plus{0}".format(groupArr[i + 1]), ResBox))
											.after($("<div/>").addClass("clear"));
									}
								}
							}
							
							// Costs of some levels are different from others in the same range,
							// eg: extra items consumed since +7, show them in additional lines grouped by the same costs
							const levelGroups = [];
							Object.keys(imp.levels || {}).map(Number).sort((a, b) => a - b).forEach(level => {
								const row = imp.levels[level], last = levelGroups[levelGroups.length - 1];
								// null means extra items consumed but unknown yet
								if(!(Array.isArray(row) || row === null) || level < 0 || level > 9) return;
								if(last && last.to === level - 1 && (level < 6) === (last.from < 6)
									&& JSON.stringify(last.row) === JSON.stringify(row)){
									last.to = level;
								} else {
									levelGroups.push({ from: level, to: level, row: row });
								}
							});
							levelGroups.forEach(group => {
								const range = group.from < 6 ? "0_5" : "6_9";
								const stars = group.from === group.to ? String(group.from) : "{0}_{1}".format(group.from, group.to);
								// lines of 0~5 go before line of 6~9, lines of 6~9 go before line of max
								const nextLine = group.from < maxLevel && group.to + 1 >= maxLevel
									? $(".eq_res_line.plus_level.level_extras", ResBox)
									: $(".eq_res_line.plus{0}".format(group.from < 6 ? "6_9" : "max"), ResBox);
								let owned = 0;
								for(let level = group.from; level <= group.to; level++){
									owned += ((self.instances[itemId] || {}).byLevel || {})[level] || 0;
								}
								// Only show what are different from the line of range, mostly extra consumed items
								const rangeRow = resArr[group.from < 6 ? 1 : 2] || [];
								const isUnknown = group.row === null;
								if(isUnknown) group.row = rangeRow;
								const toItems = (row) => (Array.isArray(row[4]) ? row[4] : [[row[4], row[5]]])
									.filter(res => destructConsumeResource(res[0], res[1])[0] !== null);
								const rangeItems = toItems(rangeRow).map(res => JSON.stringify(res));
								const levelItems = toItems(group.row);
								const extraItems = levelItems.filter(res => !rangeItems.includes(JSON.stringify(res)));
								const isExtraOnly = extraItems.length === levelItems.length - rangeItems.length
									&& [0, 1, 2, 3].every(i => group.row[i] === rangeRow[i]);
								if(isExtraOnly){
									// All levels of a range consuming extra items only, share one compact line
									let extrasLine = $(".eq_res_line.level_extras.range{0}".format(range), ResBox);
									if(!extrasLine.length){
										extrasLine = $("<div/>").addClass("eq_res_line plus_level level_extras range" + range)
											.append($("<div/>").addClass("eq_res_label").html("&nbsp;"))
											.insertBefore(nextLine);
										$("<div/>").addClass("clear").insertAfter(extrasLine);
									}
									const extraBox = $("<div/>").addClass("level_extra").appendTo(extrasLine);
									$("<span/>").addClass("level_label").toggleClass("insufficient", !owned)
										.attr("title", owned).html("&#x2605;+{0}".format(
											group.from === group.to ? group.from : "{0}~{1}".format(group.from, group.to)
										)).appendTo(extraBox);
									if(isUnknown) $("<span/>").addClass("name").text("?").appendTo(extraBox);
									extraItems.forEach(res => {
										const [itemName, itemCount] = destructConsumeResource(res[0], res[1]);
										const consumedItem = toSlotOrUseItem(itemName);
										const isUseitem = Array.isArray(consumedItem);
										const counts = isUseitem ? {} : self.instances[consumedItem.api_id] || {};
										const name = isUseitem ? consumedItem[1] : KC3Meta.gearName(consumedItem.api_name);
										const isInsufficient = isUseitem
											? (PlayerManager.getConsumableById(consumedItem[0] || 0) || 0) < itemCount
											: (counts.star0 || 0) < itemCount;
										$("<img/>").attr("src", isUseitem ? KC3Meta.useitemIcon(consumedItem[0])
											: KC3Meta.itemIcon((consumedItem.api_type || [])[3]))
											.attr("title", "[{0}] {1}".format(isUseitem ? consumedItem[0] : consumedItem.api_id, name))
											.attr("alt", isUseitem ? "" : consumedItem.api_id)
											.toggleClass("hover", !isUseitem)
											.appendTo(extraBox);
										$("<span/>").addClass("name").text(name)
											.attr("title", "[{0}] {1}".format(isUseitem ? consumedItem[0] : consumedItem.api_id, name))
											.attr("data-item_id", isUseitem ? "" : consumedItem.api_id)
											.attr("data-item_type3", isUseitem ? "" : (consumedItem.api_type || [])[3])
											.toggleClass("hover", !isUseitem)
											.appendTo(extraBox);
										$("<span/>").addClass("cnt").text("x{0}".format(toAmountStr(itemCount)))
											.toggleClass("insufficient", isInsufficient)
											.toggleClass("locked", !isUseitem && !isInsufficient && (counts.freestar0 || 0) < itemCount)
											.attr("title", name)
											.appendTo(extraBox);
									});
									return;
								}
								// a fresh line from template, since the one in ResBox already filled
								const levelLine = $(".eq_res_line.plus{0}".format(range), resBoxTemplate).clone();
								levelLine.find("*").addBack().each(function(){
									if($(this).hasClass("plus" + range)){
										$(this).removeClass("plus" + range).addClass("plus" + stars);
									}
								});
								levelLine.addClass("plus_level");
								$(".eq_res_label", levelLine).html("&#x2605;+{0}".format(
									group.from === group.to ? group.from : "{0}~+{1}".format(group.from, group.to)
								));
								levelLine.insertBefore(nextLine);
								$("<div/>").addClass("clear").insertAfter(levelLine);
								if(self.instances[itemId]) self.instances[itemId]["star" + stars] = owned;
								showDevScrew(stars, group.row[0], group.row[1], group.row[2], group.row[3]);
								checkDevScrew(stars, itemId, group.row[1], group.row[2]);
								showConsumedItemList(stars, group.row[4], group.row[5]);
							});
							if(imp.upgrade && imp.upgrade[0] > 0){
								showDevScrew("max", resArr[3][0], resArr[3][1], resArr[3][2], resArr[3][3]);
								checkDevScrew("max", itemId, resArr[3][1], resArr[3][2]);
								showConsumedItemList("max", resArr[3][4], resArr[3][5]);
								const upgradedItem = KC3Master.slotitem(imp.upgrade[0]);
								const upgradedItemIconType = (upgradedItem.api_type || [])[3] || 0;
								$(".eq_next .eq_res_icon img", ResBox)
									.attr("src", KC3Meta.itemIcon(upgradedItemIconType));
								$(".eq_next .eq_res_icon", ResBox).attr("alt", upgradedItem.api_id);
								$(".eq_next .eq_res_name .name_val", ResBox)
									.text(KC3Meta.gearName(upgradedItem.api_name))
									.attr("data-item_id", upgradedItem.api_id)
									.attr("data-item_type3", upgradedItemIconType);
								if(imp.upgrade[1]){
									$(".eq_next .eq_res_name .stars_val", ResBox).text(
										imp.upgrade[1] >= 10 ? "max" : "+"+imp.upgrade[1]
									);
								} else {
									$(".eq_next .eq_res_name .stars", ResBox).hide();
								}
								$(".eq_next .eq_res_name", ResBox).attr("title",
									"[{0}] {1}".format(upgradedItem.api_id, KC3Meta.gearName(upgradedItem.api_name))
								);
							} else {
								$(".eq_res_line.plusmax", ResBox).addClass("insufficient").hide();
								$(".eq_next", ResBox).hide();
							}
							$(".eq_resources", ThisBox).append(ResBox);
							// If materials or all consumables insufficient, add a class to hide this item
							ThisBox.toggleClass("insufficient",
								hasGear && hasShip && (
								$(".eq_res_line.material", ResBox).hasClass("insufficient") ||
								$(".eq_res_line.insufficient", ResBox).length >=
									$(".eq_res_line", ResBox).not(".level_extras").length - 1
								)
							);
						});
					} else {
						$(".eq_resources", ThisBox).hide();
					}
					equipListElm.append(ThisBox);
				});
				return equipListElm.html();
			}, (cachedHtml) => {
				equipListElm.html(cachedHtml);
			});
			// Bind all click events
			$(".eq_ship_icon img", equipListElm).click(shipClickFunc);
			$([
				".eq_icon img",
				".eq_next .eq_res_icon",
				".eq_res_icon.consumed_icon.hover",
				".level_extra img.hover"
			].join(","), equipListElm).click(gearClickFunc);
			$([
				".eq_name",
				".eq_next .eq_res_name .name_val",
				".eq_res_value.consumed_name .val.hover",
				".level_extra .name.hover"
			].join(","), equipListElm).click(gearNameClickFunc);
			//console.timeEnd(dowKey);
			
			if(!!viewMasterId) {
				// Ensure scroll window to specified anchor
				setTimeout(function(){
					const target = $("#akashi-{0}-{1}".format(dayName, viewMasterId));
					if(target.length) target.get(0).scrollIntoView();
				}, 500);
			}
		},

		clearCache: function(dayName) {
			if(dayName){
				KC3Cache.remove(this.getCacheKey(dayName));
			} else {
				["sun","mon","tue","wed","thu","fri","sat"].forEach(dow => {
					KC3Cache.remove(this.getCacheKey(dow));
				});
			}
		},

		getCacheKey: function(dayName) {
			return [this.akashiCacheKey, dayName].compact().join(":");
		},

		getPriorities: function() {
			var priorities = [];
			if (!localStorage.srAkashiPriorities) {
				localStorage.srAkashiPriorities = JSON.stringify(priorities);
			} else {
				try {
					priorities = JSON.parse(localStorage.srAkashiPriorities);
				} finally {
					priorities = Array.isArray(priorities) ? priorities.map(v => Number(v)).compact() : [];
				}
			}
			return priorities;
		},

		setPriorities: function(priorityList = []) {
			localStorage.srAkashiPriorities = JSON.stringify(priorityList);
		},

		savePriorities: function () {
			this.setPriorities(this.priorities);
		}
	};
	
})();
