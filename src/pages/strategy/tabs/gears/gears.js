(function(){
	"use strict";

	KC3StrategyTabs.gears = new KC3StrategyTab("gears");

	KC3StrategyTabs.gears.definition = {
		tabSelf: KC3StrategyTabs.gears,

		defaultSettings: {
			groupIconsByType: false,
			recentType: 1,
			types: {},
		},
		settings: {},
		_items: {},
		_holders: {},
		_comparator: {},
		_currentTypeId: 1, // keep track of current type_id
		_currentItemId: 0, // keep track of item id to be focused
		_allProperties: ["sc","fp","tp","aa","ar","as","ev","ls","dv","ht","rn","or","dc","dp","ap","rk","rm","hk"],
		_defaultCompareMethod: {
			// main guns
			"t1": "fp",
			"t2": "fp",
			"t3": "fp",
			// secondary
			"t4": "fp",
			// torpedo
			"t5": "tp",
			// fighter
			"t6": "aa",
			// dive bomber
			"t7": "dv",
			// torpedo bomber
			"t8": "tp",
			// scout
			"t9": "ls",
			// seaplane, default to overall stat
			"t10": "overall",
			// radar
			"t11": "overall",
			// type 3 shell
			"t12": "aa",
			// AP
			"t13": "fp",
			// dam con
			"t14": "overall",
			// AA gun
			"t15": "aa",
			"t16": "aa",
			// ASW
			"t17": "as",
			"t18": "as",
			// engine
			"t19": "ev",
			// landing craft
			"t20": "overall",
			// autogyro
			"t21": "as",
			// ASW patrol
			"t22": "overall",
			// bulge
			"t23": "ar",
			// searchlight
			"t24": "ls",
			// drum
			"t25": "overall",
			// repair facility
			"t26": "overall",
			// star shell
			"t27": "overall",
			// fleet command facility
			"t28": "overall",
			// skilled aircraft personnel
			"t29": "overall",
			// AAFD
			"t30": "aa",
			// WG42
			"t31": "overall",
			// skilled lookout
			"t32": "overall",
			// flying boat
			"t33": "overall",
			// combat ration
			"t34": "overall",
			// underway replenishment
			"t35": "overall",
			// land tank
			"t36": "overall",
			// land base bomber
			"t37": "overall",
			// land base interceptor (navy)
			"t38": "ht",
			// jet bomber (keiun)
			"t39": "dv",
			// jet bomber (kikka)
			"t40": "dv",
			// transport material
			"t41": "overall",
			// submarine radar
			"t42": "ev",
			// seaplane fighter
			"t43": "aa",
			// land base fighter (army)
			"t44": "aa",
			// night fighter
			"t45": "aa",
			// night torpedo bomber
			"t46": "tp",
			// ASW land base bomber
			"t47": "as",
			// land base assault
			"t48": "overall",
			// land base heavy bomber
			"t49": "dv",
			// night recon
			"t50": "ht",
			// night seaplane bomber
			"t51": "dv",
			// army units
			"t52": "overall",
			// smoke generator
			"t54": "overall",
			// barrage balloon
			"t55": "overall",
			// land base jet fighter
			"t56": "aa",
			// land base canard interceptor
			"t57": "aa",
			// night dive bomber
			"t58": "dv",
			// flying wing jet bomber
			"t59": "dv",
			// jet fighter
			"t60": "aa",
			// all types
			"tall": "type",
		},
		_landPlaneTypes: KC3GearManager.landBasedAircraftType3Ids,

		/* Initialize comparators
		---------------------------------*/
		initComparator: function() {
			const mkComparator = function(propertyGetter) {
				return function(a,b) {
					// for equipments, greater usually means better xD
					// so the comparison is flipped
					const result = propertyGetter(b) - propertyGetter(a);
					// additionally, if they look the same on the given stat
					// we compare all properties by taking their sum.
					if (result === 0) {
						return sumAllGetter(b) - sumAllGetter(a)
							|| a.id - b.id;
					} else {
						return result;
					}
				};
			};
			const self = this;
			const allProperties = this._allProperties;
			const sumAllGetter = function(obj) {
				return allProperties
					.map( function(p) { return obj.stats[p] || 0; } )
					.reduce( function(a,b) { return a+b; }, 0);
			};

			allProperties.forEach( function(property,i) {
				const getter = function(obj) {
					return obj.stats[property];
				};
				self._comparator[property] = mkComparator(getter);
			});
			self._comparator.overall = function(a,b) {
				return sumAllGetter(b) - sumAllGetter(a)
					|| a.id - b.id;
			};
			self._comparator.type = function(a,b) {
				return a.type_id - b.type_id
					|| self._comparator[self._defaultCompareMethod["t" + a.type_id] || "overall"](a, b)
					|| a.id - b.id;
			};
			self._comparator.total = function(a,b) {
				return (b.held.length+b.extras.length) - (a.held.length+a.extras.length)
					|| b.extras.length - a.extras.length
					|| a.type_id - b.type_id
					|| a.id - b.id;
			};
			self._comparator.ingame = function(a,b) {
				// in-game it sorted by sp(api_type[2]) asc, masterId asc, itemId asc
				return a.category - b.category
					|| a.id - b.id;
			};
		},

		/* INIT
		Prepares static data needed
		---------------------------------*/
		init :function(){
			$.extend(true, this.settings, this.defaultSettings);
			const akashiData = $.ajax('../../data/akashi.json', { async: false }).responseText;
			this.upgrades = JSON.parse(akashiData);
			this.initComparator();
		},

		/* RELOAD
		Prepares latest player data
		---------------------------------*/
		reload :function(){
			// Reload data from local storage
			KC3ShipManager.load();
			KC3GearManager.load();
			PlayerManager.loadBases();
			// Clean old data
			this._items = {};
			this._holders = {};
			// Compile equipment holders
			for(const ctr in KC3ShipManager.list){
				const ship = KC3ShipManager.list[ctr];
				for(const idx in ship.items){
					this.checkShipSlotForItemHolder(idx, ship);
				}
				this.checkShipSlotForItemHolder(-1, ship);
			}
			for(const ctr in PlayerManager.bases){
				this.checkLbasSlotForItemHolder(PlayerManager.bases[ctr]);
			}
			// Compile ships on Index
			for(const ctr in KC3GearManager.list){
				const ThisItem = KC3GearManager.list[ctr];
				const MasterItem = ThisItem.master();
				if(!MasterItem) continue;

				// Check if slotitem_type is filled
				if(typeof this._items["t"+MasterItem.api_type[3]] == "undefined"){
					this._items["t"+MasterItem.api_type[3]] = [];
				}
				const ThisType = this._items["t"+MasterItem.api_type[3]];

				// Check if slotitem_id is filled
				if(typeof ThisType["s"+MasterItem.api_id] == "undefined"){
					ThisType["s"+MasterItem.api_id] = {
						id: ThisItem.masterId,
						type_id: MasterItem.api_type[3],
						category: KC3Master.equip_type_sp(ThisItem.masterId, MasterItem.api_type[2]),
						english: ThisItem.name(),
						japanese: MasterItem.api_name,
						stats: {
							fp: MasterItem.api_houg,
							tp: MasterItem.api_raig,
							aa: MasterItem.api_tyku,
							ar: MasterItem.api_souk,
							as: MasterItem.api_tais,
							ev: MasterItem.api_houk,
							ls: MasterItem.api_saku,
							dv: MasterItem.api_baku,
							ht: MasterItem.api_houm,
							rn: MasterItem.api_leng,
							or: MasterItem.api_distance,
							// Following not real stats, sc = super categories this icon type belonged to
							sc: KC3Meta.itemTypesByType3(MasterItem.api_type[3]).length,
							dc: ThisItem.isDepthCharge() & 1,
							dp: ThisItem.isDepthChargeProjector() & 1,
							ap: KC3GearManager.aswArmorPenetrationIds.includes(ThisItem.masterId) & 1,
							rk: KC3GearManager.antiLandDiveBomberIds.includes(ThisItem.masterId) & 1,
							rm: KC3GearManager.highAltitudeInterceptorIds.includes(ThisItem.masterId) & 1,
							hk: KC3GearManager.evadeAntiAirFireIds.includes(ThisItem.masterId) ?
								Math.max(0, 2 - KC3Meta.antiAirResistMods(ThisItem.masterId).sumValues()) : 0,
						},
						held: [],
						extras: [],
						arranged: {}
					};
				}

				const holder = this._holders["s"+ThisItem.itemId];
				const item = ThisType["s"+MasterItem.api_id];

				// Add this item to the instances if being held by someone
				if(typeof holder != "undefined"){
					var itemSimple = {
						id: ThisItem.itemId,
						level: ThisItem.stars,
						locked: ThisItem.lock,
						holder: holder,
					};
					item.held.push(itemSimple);

					if( !item.arranged[ThisItem.stars] )
						item.arranged[ThisItem.stars] = {
							held: [],
							holder: {},
							extraCount: 0,
							heldCount: 0
						};
					item.arranged[ThisItem.stars].held.push(itemSimple);

					if( !item.arranged[ThisItem.stars].holder[holder.rosterId] )
						item.arranged[ThisItem.stars].holder[holder.rosterId] = {
							held: [],
							holder: holder,
							inexslot: holder.ex_item === ThisItem.itemId,
							count: 0
						};
					item.arranged[ThisItem.stars].holder[holder.rosterId].held.push(itemSimple);

					item.arranged[ThisItem.stars].holder[holder.rosterId].count++;
					item.arranged[ThisItem.stars].heldCount++;
				}else{
					// It's an extra equip on inventory
					item.extras.push({
						id: ThisItem.itemId,
						level: ThisItem.stars,
						locked: ThisItem.lock
					});

					if( !item.arranged[ThisItem.stars] )
						item.arranged[ThisItem.stars] = {
							held: [],
							holder: {},
							extraCount: 0,
							heldCount: 0
						};

					item.arranged[ThisItem.stars].extraCount++;
				}
			}
		},

		loadSettings: function () {
			const saved = localStorage.getObject("srGearList");
			$.extend(this.settings, saved);
		},

		saveSettings: function () {
			localStorage.setObject("srGearList", this.settings);
		},

		/* Check a ship's equipment slot of an item is equipped
		--------------------------------------------*/
		checkShipSlotForItemHolder :function(slot, ThisShip){
			if(slot < 0){
				if(ThisShip.ex_item > 0){
					this._holders["s"+ThisShip.ex_item] = ThisShip;
				}
			} else if(ThisShip.items[slot] > 0){
				this._holders["s"+ThisShip.items[slot]] = ThisShip;
			}
		},

		/* Check LBAS slot of an aircraft is equipped
		--------------------------------------------*/
		checkLbasSlotForItemHolder :function(LandBase){
			for(const squad in LandBase.planes){
				if(LandBase.planes[squad].api_slotid > 0){
					this._holders["s"+LandBase.planes[squad].api_slotid] = LandBase;
				}
			}
		},

		/* EXECUTE
		Places data onto the interface
		---------------------------------*/
		execute :function(){
			const self = this;
			this.loadSettings();

			const addIconsForAllMasterItemTypes = () => {
				KC3Master.all_slotitem_icontypes().forEach(type => {
					// skip Saiun (Disassembled for Transport)
					if(type !== 41) $(".tab_gears .item_types.netural_order .text").before(
						$("<div><img /></div>")
							.addClass("item_type hover")
							.attr("data-type", type)
					);
				});
			};
			addIconsForAllMasterItemTypes();
			$(".tab_gears .item_stat img, .tab_gears .sortControl img").each((_, img) => {
				$(img).attr("src", KC3Meta.statIcon($(img).parent().data("stat")));
			});
			$(".tab_gears .item_types .item_type img").each((_, img) => {
				$(img).attr("src", KC3Meta.itemIcon($(img).parent().data("type")));
			}).on("error", e => {
				$(e.target).unbind("error").attr("src", "/assets/img/ui/empty.png");
			});
			$(".tab_gears .item_types .item_type").each((_, elm) => {
				$(elm).attr("title", KC3Meta.gearTypeName(3, $(elm).data("type")));
			});
			$(".tab_gears .item_type").on("click", function(){
				KC3StrategyTabs.gotoTab(null, $(this).data("type"));
			});

			const toggleItemTypes = () => {
				$(".tab_gears .item_types.grouped_bytype").toggle(this.settings.groupIconsByType);
				$(".tab_gears .item_types.netural_order").toggle(!this.settings.groupIconsByType);
				$(".tab_gears input[type=checkbox][name=group_bytype_box]").prop("checked", this.settings.groupIconsByType);
			};
			toggleItemTypes();
			$(".tab_gears input[type=checkbox][name=group_bytype_box]").on("change", (e) => {
				this.settings.groupIconsByType = !!$(".tab_gears input[type=checkbox][name=group_bytype_box]:checked").val();
				this.saveSettings();
				toggleItemTypes();
			});

			$(".tab_gears .reset_settings.btn").on("click", function(){
				localStorage.removeItem("srGearList");
				self.settings = $.extend(true, {}, self.defaultSettings);
				KC3StrategyTabs.reloadTab(undefined, true);
			});

			// setup sort methods
			const sortControls = this._allProperties.slice(0);
			sortControls.push( "overall" );
			sortControls.push( "type" );
			sortControls.push( "total" );
			sortControls.push( "ingame" );
			sortControls.forEach( function(property,i) {
				$(".tab_gears .itemSorters .sortControl." + property).on("click", function() {
					KC3StrategyTabs.gotoTab(null, self._currentTypeId, self._currentItemId, property);
				});
				
			});

			if (!!KC3StrategyTabs.pageParams[1]) {
				let [typeId, itemId, sortMethod] = KC3StrategyTabs.pageParams.slice(1);
				if (this.settings.types[typeId]) {
					sortMethod = sortMethod || this.settings.types[typeId].sort;
				}
				this.switchTypeAndSort(typeId, itemId, sortMethod);
			} else {
				const typeId = this.settings.recentType || $(".tab_gears .item_type").first().data("type");
				let sortMethod;
				if (this.settings.types[typeId]) {
					sortMethod = this.settings.types[typeId].sort;
				}
				this.switchTypeAndSort(typeId, undefined, sortMethod);
			}
		},

		switchTypeAndSort: function (typeId, itemId, sortMethod) {
			const compareMethod = sortMethod || this._defaultCompareMethod["t" + typeId] || "overall";
			this.updateSorters(typeId);
			this._currentTypeId = typeId;
			this._currentItemId = itemId || 0;
			this.showType(typeId, compareMethod);

			this.settings.recentType = typeId;
			this.settings.types[typeId] = this.settings.types[typeId] || {};
			this.settings.types[typeId].sort = sortMethod;
			this.saveSettings();

			if (itemId > 0) {
				// Ensure scroll window to specified anchor
				setTimeout(function(){
					const target = $("#gears-{0}-{1}".format(typeId, itemId));
					if(target.length) target.get(0).scrollIntoView();
				}, 500);
			}
		},

		/*
		 * get all available type ids from _items
		 */
		getAllAvailableTypes: function() {
			const allTypeIds = [];
			for (const ty in this._items) {
				if (this._items.hasOwnProperty(ty) && ty.startsWith('t')) {
					allTypeIds.push( parseInt(ty.slice(1)) );
				}
			}
			allTypeIds.sort(function(a,b){return a-b;});
			return allTypeIds;
		},
		/* check available items and show or hide sorters accordingly
		  ------------------------------------------*/
		updateSorters: function(type_id) {
			const self = this;
			const statSets = {};
			const allProperties = self._allProperties;
			allProperties.forEach(function(p,i) {
				statSets[p] = [];
			});

			// grab stat from all available slotitems
			function accumulateStats(statSets,ThisSlotitem) {
				return function(p,i) {
					statSets[p].push( ThisSlotitem.stats[p] );
				};
			}

			if (type_id === "all") {
				$.each(this.getAllAvailableTypes(), function (i,typeId) {
					const tyInd = "t" + typeId;
					for (const item in self._items[tyInd]) {
						const ThisSlotitem = self._items[tyInd][item];
						allProperties.forEach(accumulateStats(statSets, ThisSlotitem));
					}
				});
			} else {
				for (const item in self._items["t"+type_id]) {
					const ThisSlotitem = self._items["t"+type_id][item];
					allProperties.forEach(accumulateStats(statSets, ThisSlotitem));
				}
			}

			const removeDuplicates = function(xs) {
				const result = [];
				xs.forEach(function(v,i) {
					if (result.indexOf(v) === -1)
						result.push(v);
				});
				return result;
			};

			// making sets for each stat values
			allProperties.forEach(function(p,i) {
				statSets[p] = removeDuplicates( statSets[p] );
			});

			allProperties.forEach(function(p,i) {
				const q = ".tab_gears .itemSorters .sortControl." + p;
				if ((statSets[p].length <= 1 &&
					self._defaultCompareMethod["t"+type_id] !== p)
					|| (p==="or" && self._landPlaneTypes.indexOf(Number(type_id))<0)
					|| p === "sc"
				) {
					$(q).addClass("hide");
				} else {
					$(q).removeClass("hide");
				}
			});

			// show special stats icon for interceptor and land base fighter
			if(KC3GearManager.interceptorsType3Ids.includes(Number(type_id))){
				$(".itemSorters .sortControl.ht").attr("title", KC3Meta.term("ShipAccAntiBomber"));
				$(".itemSorters .sortControl.ht img").attr("src", KC3Meta.statIcon("ib"));
				$(".itemSorters .sortControl.ev").attr("title", KC3Meta.term("ShipEvaInterception"));
				$(".itemSorters .sortControl.ev img").attr("src", KC3Meta.statIcon("if"));
			} else {
				$(".itemSorters .sortControl.ht").attr("title", KC3Meta.term("ShipAccuracy"));
				$(".itemSorters .sortControl.ht img").attr("src", KC3Meta.statIcon("ht"));
				$(".itemSorters .sortControl.ev").attr("title", KC3Meta.term("ShipEvasion"));
				$(".itemSorters .sortControl.ev img").attr("src", KC3Meta.statIcon("ev"));
			}

			const q = ".tab_gears .itemSorters .sortControl.type";
			if (type_id === "all") {
				$(q).removeClass("hide");
				// there are too many sorters
				$(".tab_gears .itemSorters .sortControl.sc" +
					", .tab_gears .itemSorters .sortControl.rk" +
					", .tab_gears .itemSorters .sortControl.hk" +
					", .tab_gears .itemSorters .sortControl.dc" +
					", .tab_gears .itemSorters .sortControl.dp" +
					", .tab_gears .itemSorters .sortControl.ap" +
					", .tab_gears .itemSorters .sortControl.rm").addClass("hide");
			} else {
				$(q).addClass("hide");
			}
		},

		/* Show slotitem type, with a compare method
		--------------------------------------------*/
		showType :function(type_id, compareMethod){
			const self = this;
			$(".tab_gears .item_type").removeClass("active");
			$(".tab_gears .item_type[data-type={0}]".format(type_id)).addClass("active");
			const itemListElem = $(".tab_gears .item_list").html("");

			const shipClickFunc = function(e){
				KC3StrategyTabs.gotoTab("mstship", $(this).attr("alt"));
			};
			const gearClickFunc = function(e){
				if(e.altKey) {
					KC3StrategyTabs.gotoTab(null, self._currentTypeId, $(this).attr("alt"));
				} else {
					KC3StrategyTabs.gotoTab("mstgear", $(this).attr("alt"));
				}
			};
			const comparator = this._comparator[compareMethod];
			if (typeof comparator == "undefined") {
				console.warn("Missing comparator for:", compareMethod);
			} else {
				$(".tab_gears .sortControl").removeClass("active");
				$(".tab_gears .sortControl.{0}".format(compareMethod)).addClass("active");
			}
			// Build details of gear instances. Notes: 'locked' emojis have to be UTF16 escaped for compatibility of old browser
			const getItemList = (held = [], extras = []) => held.concat(extras).sort((a, b) => a.id - b.id)
				.map(i => `#${i.id}\t\u2605+${i.level}`
					+ `\t${!i.locked ? (!i.holder ? "\uD83D\uDD13" : "\uD83D\uDD11") : (!i.holder ? "\uD83D\uDD12" : "\uD83D\uDD10")}`);

			function showEqList(i,arranged){
				if( !arranged[i].heldCount ) return null;
				let div = $(), holderDiv;
				$.each(arranged[i].holder, (rosterId, item) => {
					// Here multi-line strings template apparently better
					if(item.holder instanceof KC3LandBase){
						holderDiv = $('<div/>', {
							'class' : 'holder',
							'html'  : `<img src="${KC3Meta.itemIcon(33)}" />
								<font>${KC3Meta.term("EquipmentListLbasWorld").format(item.holder.map)}</font>
								<span>#${item.holder.rid}</span>
								<span>x${item.count}</span>`
						});
						$("img", holderDiv)
							.attr("title", getItemList(arranged[i].held).join("\n"));
					} else {
						const masterId = item.holder.masterId;
						holderDiv = $('<div/>', {
							'class' : 'holder',
							'html'  :
								`<img src="${KC3Meta.shipIcon(masterId,"/assets/img/ui/empty.png")}"/>
								<font>${item.holder.name()}</font>
								<span>Lv${item.holder.level}</span>
								<span>x${item.count}</span>`
						});
						$("img", holderDiv).addClass("shipiconimg hover")
							.toggleClass("exslot", !!item.inexslot)
							.attr("title", `[${masterId}] ${item.holder.name()} #${item.holder.rosterId}\n${getItemList(item.held).join("\n")}`)
							.attr("alt", masterId)
							.on("click", shipClickFunc);
						$("font", holderDiv).attr("title", `#${rosterId} ${item.holder.name()}${!item.holder.lock ? " \uD83D\uDD13" : ""}`);
					}
					div = div.add(holderDiv);
				});
				return div;
			}

			const SlotItems = [], typeStats = {
				total: 0,
				unheld: 0,
				unlocked: 0,
				nostar: 0,
			};
			const pushSlotItemsByType = (typedItemsArr) => {
				for (const sId in typedItemsArr) {
					const slotitem = typedItemsArr[sId];
					SlotItems.push(slotitem);
					typeStats.total += slotitem.held.length + slotitem.extras.length;
					typeStats.unheld += slotitem.extras.length;
					slotitem.held.forEach(itemSimple => {
						typeStats.unlocked += !itemSimple.locked & 1;
						typeStats.nostar += !itemSimple.level & 1;
					});
					slotitem.extras.forEach(itemSimple => {
						typeStats.unlocked += !itemSimple.locked & 1;
						typeStats.nostar += !itemSimple.level & 1;
					});
				}
			};
			if (type_id === "all") {
				$.each(this.getAllAvailableTypes(), function(_,typeId) {
					const tyInd = "t"+typeId;
					pushSlotItemsByType(self._items[tyInd]);
				});
				typeStats.useitem = typeStats.total - KC3GearManager.countNonUseitem();
			} else {
				pushSlotItemsByType(this._items["t"+type_id]);
			}

			SlotItems.sort( comparator );
			const dayOfWeek = Date.getJstDate().getDay();
			const allProperties = this._allProperties;
			const itemTemplate = $(".tab_gears .factory .slotitem");
			$.each(SlotItems, function(index, ThisSlotitem) {
				const ItemElem = itemTemplate.clone();
				ItemElem.attr("id", "gears-{0}-{1}".format(ThisSlotitem.type_id, ThisSlotitem.id));
				$(".icon img", ItemElem)
					.attr("src", KC3Meta.itemIcon(ThisSlotitem.type_id))
					.on("error", function() { $(this).unbind("error").attr("src", "/assets/img/ui/empty.png"); })
					.attr("title", `[${ThisSlotitem.id}]\n${getItemList(ThisSlotitem.held, ThisSlotitem.extras).join("\n")}`)
					.attr("alt", ThisSlotitem.id)
					.on("click", gearClickFunc);
				$(".english", ItemElem).text(ThisSlotitem.english);
				$(".japanese", ItemElem).text(ThisSlotitem.japanese)
					.toggle(ConfigManager.language != "jp");

				["sun", "mon", "tue", "wed", "thu", "fri", "sat"].forEach((day, dayIndex) => {
					if (self.upgrades[day] && Array.isArray(self.upgrades[day][ThisSlotitem.id])) {
						$("<a></a>").text(Date.getDayName(dayIndex))
							.attr("title",
								self.upgrades[day][ThisSlotitem.id].map(shipId => KC3Meta.shipName(shipId)).join(", ")
							).attr("href", `#akashi-${day}-${ThisSlotitem.id}`)
							.toggleClass("sel", dayIndex === dayOfWeek)
							.appendTo($(".upgradeDays", ItemElem));
					}
				});

				allProperties.forEach( function(v,i) {
					self.slotitem_stat(ItemElem, ThisSlotitem, v);
				});

				for( const i in ThisSlotitem.arranged ){
					$('<dl/>').append(
						$('<dt/>', {
							'class': i === 0 ? 'base' : '',
							'html' : `<img src="/assets/img/client/eqstar.png"><span>+${i}</span>`
						}).append( $('<small/>').html(
							'x' + (ThisSlotitem.arranged[i].heldCount + ThisSlotitem.arranged[i].extraCount)
							+ (!ThisSlotitem.arranged[i].heldCount ? '' :
								KC3Meta.term("EquipmentListEquipLabel").format(ThisSlotitem.arranged[i].heldCount, ThisSlotitem.arranged[i].extraCount)
							)
						) )
					).append( $('<dd/>').append(showEqList(i,ThisSlotitem.arranged)) )
					.appendTo( ItemElem.children('.holders') );
				}

				$('<dl/>').append( $('<dd/>').html(
					KC3Meta.term("EquipmentListTotalLabel").format(
						(ThisSlotitem.held.length + ThisSlotitem.extras.length),
						(!ThisSlotitem.held.length ? '' :
							KC3Meta.term("EquipmentListEquipLabel").format(ThisSlotitem.held.length, ThisSlotitem.extras.length)
						)
					)
				)).appendTo( ItemElem.children('.holders') );
				itemListElem.append(ItemElem);
			});

			const footerTxt = KC3Meta.term("EquipmentListSummaryFooter").format(
				typeStats.total, typeStats.unheld, typeStats.unlocked,
				typeStats.useitem === undefined ? "" : KC3Meta.term("EquipmentListUseitemLabel").format(
					typeStats.useitem,
					"{0} /{1}".format(KC3GearManager.countNonUseitem(), PlayerManager.hq.gearSlots)
				)
			);
			itemListElem.append(
				$('<div class="summary footer">').html(footerTxt)
			);

		},

		/* Determine if an item has a specific stat
		--------------------------------------------*/
		slotitem_stat :function(ItemElem, SlotItem, statName){
			if(statName === "sc") {
				// show its super category icon as an indicator if this icon belonged to 2 more categories
				$(".stats .item_sc", ItemElem).toggle(SlotItem.stats.sc > 1)
					.attr("title", KC3Meta.gearTypeName(2, SlotItem.category));
				$(".stats .item_sc span", ItemElem).hide()
					.text(KC3Meta.gearTypeName(2, SlotItem.category));
				$(".stats .item_sc img", ItemElem).attr("src",  KC3Meta.itemIcon(
						KC3Meta.itemUniqueIconByType2(SlotItem.category, SlotItem.type_id)
					)
				);
			} else if(statName === "rk") {
				$(".stats .item_rk", ItemElem).toggle(!!SlotItem.stats.rk);
			} else if(statName === "rm") {
				$(".stats .item_rm", ItemElem).toggle(!!SlotItem.stats.rm);
			} else if(statName === "dc") {
				$(".stats .item_dc", ItemElem).toggle(!!SlotItem.stats.dc);
			} else if(statName === "dp") {
				$(".stats .item_dp", ItemElem).toggle(!!SlotItem.stats.dp);
			} else if(statName === "ap") {
				$(".stats .item_ap", ItemElem).toggle(!!SlotItem.stats.ap);
			} else if(statName === "hk") {
				if(SlotItem.stats.hk > 0) {
					$(".stats .item_hk", ItemElem).width(70).show();
					$(".stats .item_hk span", ItemElem).text(
						"x{0}/x{1}".format(KC3Meta.antiAirResistMods(SlotItem.id))
					);
				} else {
					$(".stats .item_hk", ItemElem).hide();
				}
			} else if(SlotItem.stats[statName] !== 0 && (statName !== "or" ||
				(statName === "or" && this._landPlaneTypes.indexOf(SlotItem.type_id)>-1)
			)){
				// accuray icon -> anti-bomber
				if(statName === "ht" &&
					KC3GearManager.interceptorsType2Ids.includes(Number(SlotItem.category))){
					$(".stats .item_ht", ItemElem).attr("title", KC3Meta.term("ShipAccAntiBomber"));
					$(".stats .item_ht img", ItemElem).attr("src", KC3Meta.statIcon("ib"));
				}
				// evasion icon -> interception
				if(statName === "ev" &&
					KC3GearManager.interceptorsType2Ids.includes(Number(SlotItem.category))){
					$(".stats .item_ev", ItemElem).attr("title", KC3Meta.term("ShipEvaInterception"));
					$(".stats .item_ev img", ItemElem).attr("src", KC3Meta.statIcon("if"));
				}
				if(statName === "rn"){
					$(".stats .item_{0} span".format(statName), ItemElem)
						.text(KC3Meta.gearRange(SlotItem.stats[statName]));
				} else {
					$(".stats .item_{0} span".format(statName), ItemElem)
						.text(SlotItem.stats[statName]);
				}
			} else {
				$(".stats .item_{0}".format(statName), ItemElem).hide();
			}
		}

	};

})();
