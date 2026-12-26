(function(){
	"use strict";
	
	const
		BATTLE_INVALID = 0,
		BATTLE_BASIC   = 1,
		BATTLE_NIGHT   = 2,
		BATTLE_AERIAL  = 4,
		BATTLE_NIGHT2DAY = 8,
		CASUAL_IMPL_WORLD = 41,
		
		// Sortie Boss Node Indicator
		// FIXME: this is not for translation. to test sortie status
		SORTIE_STRING  = {
			faild : "Did not reach boss",
			fresh : "Did not able to hurt",
			graze : "Hurt the boss a little",
			light : "Lightly Damages the Boss",
			modrt : "Moderately Damages the Boss",
			heavy : "Heavily Damages the Boss",
			despe : "Leaves the boss below 10HP",
			endur : "Leaves the boss below 2HP",
			destr : "Completely destroys"
		};

	/* KC3改 Sortie Logs
			Arguments:
			tabRefer -- StrategyTab object reference
			callable -- database function
	*/
	window.KC3SortieLogs = function(tabCode) {
		this.tabSelf        = KC3StrategyTabs[tabCode];
		// Shared factory markup, loaded together with the tab HTML
		this.tabSelf.sharedHtml = ["tabs/_shared/sortielogs.html"];
		this.maps           = {};
		this.selectedWorld  = 0;
		this.selectedMap    = 0;
		this.itemsPerPage   = 20;
		this.currentSorties = [];
		this.stegcover64    = "";
		this.exportingReplay = false;
		this.scrollVars     = {};
		this.ledgerMaxConcurrent = 2;
		// Ledger tooltip per sortie id, kept across list rebuilds (page or setting change)
		this.ledgerTips = new Map();
		this.defaultSettings = {
			regular: { world: 0, map: 0 },
			event: { world: 0, map: 0 },
			loadLedger: false,
			bossArrival: false,
			onlyBattle: false,
			evalShipState: true,
			evalYasen: false,
			clearMode: 'all',
		};
		this.settings = {};

		/* INIT
		Prepares static data needed
		---------------------------------*/
		this.init = function(){
			$.extend(true, this.settings, this.defaultSettings);
			this.locale = KC3Translation.getLocale();
		};

		/* RELOAD
		Prepares reload-able data
		---------------------------------*/
		this.reload = function(){
			ConfigManager.load();
			this.maps = JSON.parse(localStorage.maps || "{}");
			this.exportingReplay = false;
			this.enterCount = 0;
			this.itemsPerPage = ConfigManager.sr_items_per_page || 20;
		};

		/* LEAVE
		---------------------------------*/
		this.leave = function () {
			this.stopLimiters();
			this.ledgerTips.clear();
		};

		/* EXECUTE
		Places data onto the interface
		---------------------------------*/
		this.execute = function(){
			$("#contentHtml").addClass("sortie_logs");
			const self = this;
			this.scrollVars[tabCode] = this.scrollVars[tabCode] || {};
			this.loadSettings();
			this.loadSettingToggles();
			this.loadWorldSelect();
			this.loadWorldsFromStorage();
			
			// On-change world dropdown menus
			$(`.tab_${tabCode} .world-select`).on("change", (ev) => {
				const world = ev.target.value;
				KC3StrategyTabs.gotoTab(null, world);
			});

			// On-change clear mode dropdown
			$(`.tab_${tabCode} .clear-mode-select`)
				.val(this.settings.clearMode)
				.on("change", (ev) => {
					this.settings.clearMode = ev.target.value;
					this.saveSettings();
					this.showMap();
				});

			// On-click world menus
			$(".tab_"+tabCode+" .world_list .world_box").on("click", function(){
				if(!$(".world_text",this).text().length) { return false; }
				const world = $(this).data("world_num");
				// Force to update settings when all world is selected on demand
				if(!world && tabCode === "maps") {
					self.settings.regular.world = 0;
					self.settings.regular.map = 0;
					self.saveSettings();
				}
				KC3StrategyTabs.gotoTab(null, world);
			});
			
			// Toggle-able world scroll
			$(".tab_"+tabCode+" .world_shift").on("click", function(){
				var le = 0;
				var cr = self.scrollVars[tabCode].world_off;
				var re = self.scrollVars[tabCode].world_max;
				self.scrollVars[tabCode].world_off = (cr = Math.max(le, Math.min(re, (function(e){
					if(e.hasClass("disabled"))
						return cr;
					else if(e.hasClass("left"))
						return cr - 1;
					else if(e.hasClass("right"))
						return cr + 1;
					else
						return cr;
				})($(this)))));
				updateScrollItem(self.scrollVars[tabCode], "world", tabCode === "maps" ? 87 : 116);
			});
			
			// On-click map menus
			$(".tab_"+tabCode+" .map_list").on("click", ".map_box", function(){
				KC3StrategyTabs.gotoTab(null, ...[self.selectedWorld, $(this).data("map_num")].compact());
			});
			
			// Toggle-able map scroll
			$(".tab_"+tabCode+" .map_shift").on("click", function(){
				var le = 0;
				var cr = self.scrollVars[tabCode].map_off;
				var re = self.scrollVars[tabCode].map_max;
				self.scrollVars[tabCode].map_off = (cr = Math.max(le, Math.min(re, (function(e){
					if(e.hasClass("disabled"))
						return cr;
					else if(e.hasClass("left"))
						return cr - 1;
					else if(e.hasClass("right"))
						return cr + 1;
					else
						return cr;
				})($(this)))));
				updateScrollItem(self.scrollVars[tabCode], "map", 97);
			});
			
			// On-click sortie ID export battle
			$(".sortie_list").on("click contextmenu", ".sortie_dl", function(e){
				e.preventDefault();
				self.exportBattleImg(parseInt($(this).data("id")), e);
			});
			
			// On-click single sortie toggles
			$(".tab_"+tabCode+" .sortie_list").on("click", ".sortie_box .sortie_toggles .sortie_toggle", function(){
				self.toggleSortie(this, false);
			});

			// On-click compact row: toggle F, N and S together
			$(".tab_"+tabCode+" .sortie_list").on("click", ".sortie_info", function(ev){
				if($(ev.target).closest(".sortie_dl, .sortie_id, .sortie_map, .sortie_toggle, a, button, input, select, label").length){
					return;
				}
				self.toggleItem($(this).closest(".sortie_box"));
			});
			$(".tab_"+tabCode+" .sortie_list").on("keydown", ".sortie_info", function(ev){
				if(ev.target !== this){
					return;
				}
				if(ev.key === "Enter" || ev.key === " " || ev.key === "Spacebar"){
					ev.preventDefault();
					self.toggleItem($(this).closest(".sortie_box"));
				}
			});
			
			// On-click batch sortie toggles
			$(".tab_"+tabCode+" .sortie_batch_toggles").append(
				$(".tab_"+tabCode+" .factory .sortie_column.sortie_toggles").clone()
			).createChildrenTooltips().on("click", ".sortie_toggles .sortie_toggle", function(){
				self.toggleSortie(this, true);
			});
			// Workaround for batch toggles (FNS only) not working as expected on first time toggling,
			// by adding display:none style initially to templates, due to slideDown() buggy on first time run.
			// No effects on ECA buttons since they have no templates.
			$(".factory .sortie_box .sortie_roster, .factory .sortie_box .sortie_nodes, .factory .sortie_box .sortie_stat").hide();
			
			// Select sorties per page
			$(".tab_"+tabCode+" .sortie_per_page select").on("change", function(){
				ConfigManager.load();
				ConfigManager.sr_items_per_page = Number($(this).val()) || 20;
				ConfigManager.save();
				self.itemsPerPage = ConfigManager.sr_items_per_page;
				self.showMap();
			}).val(self.itemsPerPage);
			
			if (!!KC3StrategyTabs.pageParams[1]) {
				const world = KC3StrategyTabs.pageParams[1];
				const map = KC3StrategyTabs.pageParams[2];
				this.switchWorld(world, map);
			} else if (tabCode === "maps" && this.settings.regular.world) {
				// Force to redirect and reload at once
				KC3StrategyTabs.loading = false;
				KC3StrategyTabs.gotoTab(null, ...[this.settings.regular.world, this.settings.regular.map].compact());
			} else if (tabCode === "event" && this.settings.event.world) {
				KC3StrategyTabs.loading = false;
				KC3StrategyTabs.gotoTab(null, ...[this.settings.event.world, this.settings.event.map].compact());
			} else {
				// Select default world (topmost for dropdown menu, otherwise `active` class for sidescroll menu)
				const dropdownselect = $(`.tab_${tabCode} .world-select`);
				const world = dropdownselect.length ? dropdownselect.val() :
					$(".tab_" + tabCode + " .world_list .world_box.active").data("world_num");
				this.switchWorld(world);
			}
		};

		this.loadSettings = () => {
			const saved = localStorage.getObject("srMaps");
			$.extend(this.settings, saved);
		};

		this.saveSettings = () => {
			localStorage.setObject("srMaps", this.settings);
		};

		this.stopLimiters = () => {
			KC3QueueManager.cancelTooltips(this.ledgerLimiter);
			this.ledgerLimiter = undefined;
		};

		this.startLimiters = () => {
			this.ledgerLimiter = KC3QueueManager.newTooltipLimiter(this.ledgerMaxConcurrent);
		};

		/**
		 * Load initial states and click events for setting checkboxes
		 */
		this.loadSettingToggles = () => {
			const root = $(`.tab_${tabCode} .settings`);
			const inputElements = [
				{
					id: 'load_ledger_tips_toggle',
					cfgKey: 'loadLedger',
				},
				{
					id: 'show_yasen_shipstate_toggle',
					cfgKey: 'evalYasen',
				},
				{
					id: 'show_new_shipstate_toggle',
					cfgKey: 'evalShipState',
					linkedConfig: 'sr_show_new_shipstate',
				},
				{
					id: 'non_battle_toggle',
					cfgKey: 'onlyBattle',
				},
				{
					id: 'boss_node_toggle',
					cfgKey: 'bossArrival',
				},
			];
			inputElements.forEach(config => {
				$(`#${config.id}`, root)
					.prop('checked', this.settings[config.cfgKey])
					.on('click', (e) => {
						this.settings[config.cfgKey] = !!e.target.checked;
						this.saveSettings();
						if (config.linkedConfig) {
							ConfigManager.load();
							ConfigManager[config.linkedConfig] = this.settings[config.cfgKey];
							ConfigManager.save();
						}
						if (config.cfgKey === 'loadLedger' && !this.settings[config.cfgKey]) {
							return;
						}
						this.showMap();
					});
			});
		};

		/**
		 * Load known world info for dropdown select menu.
		 */
		this.loadWorldSelect = () => {
			const root = $(`.tab_${tabCode} .world-select`);
			const baseOption = $('option', root).addClass('l10n');
			root.empty();
			KC3Meta.eventWorldTerm().forEach((world) => {
				const option = $(baseOption).clone();
				option.val(world.id);
				option.text(`[${world.id}] ${KC3Meta.term(world.label)}`);
				if (world.tooltip) {
					option.addClass('l10n_title');
					option.attr('title', KC3Meta.term(world.tooltip));
				}
				root.append(option);
			});
		};

		/**
		 * Load missing world info from localStorage if any.
		 */
		this.loadWorldsFromStorage = function(){
			var missingWorldCount = 0;
			var lastWorldId = 0;
			const sidescrollWorldselect = $(`.tab_${tabCode} .world_list`);
			const dropdownWorldselect = $(`.tab_${tabCode} .world-select`);
			const knownEventWorldIds = dropdownWorldselect.length ? KC3Meta.eventWorldTerm().map(o => o.id) : [];
			Object.keys(this.maps).sort((id1, id2) => {
					const m1 = id1.slice(-1), m2 = id2.slice(-1);
					let w1 = id1.slice(1, -1), w2 = id2.slice(1, -1);
					if(w1 === "7") w1 = "3.5";
					if(w2 === "7") w2 = "3.5";
					return Number(w1) - Number(w2) || Number(m1) - Number(m2);
				}).map(id => (Number(id.slice(1,-1))
				)).filter((w, idx, arr) => (idx > 0 ? w !== arr[idx - 1] : true
				)).filter(w => (KC3Meta.isEventWorld(w) == (tabCode === "event")
				)).forEach(id => {
					lastWorldId = id;
					const worldBox = $(".tab_{0} .world_list .world_box[data-world_num={1}]".format(tabCode, id));
					if(sidescrollWorldselect.length && !worldBox.length) {
						missingWorldCount += 1;
						const newWorldBox = $(".tab_{0} .factory .world_box".format(tabCode)).clone();
						newWorldBox.attr("data-world_num", id);
						// Only World ID here, no l10n since text might be too long
						$(".world_text", newWorldBox).text("World-" + id);
						$(".tab_{0} .world_list .clear".format(tabCode)).before(newWorldBox);
					}
					if(dropdownWorldselect.length) {
						if(!(KC3Meta.isEventWorld(id) && knownEventWorldIds.includes(id))) {
							missingWorldCount += 1;
							const newOption = $("<option />").attr("value", id)
								.text(tabCode === "event" ? KC3Meta.worldToDesc(id) : "World-" + id);
							dropdownWorldselect.prepend(newOption);
						}
					}
				});
			// Auto active latest event world if active is old
			if(tabCode === "event") {
				if(sidescrollWorldselect.length) {
					const oldActive = $(".tab_{0} .world_list .world_box.active".format(tabCode)).data("world_num");
					if(!oldActive || lastWorldId > Number(oldActive)) {
						$(".tab_{0} .world_list .world_box".format(tabCode)).removeClass("active");
						$(".tab_{0} .world_list .world_box[data-world_num={1}]".format(tabCode, lastWorldId)).addClass("active");
					}
				}
				if (dropdownWorldselect.length) {
					if (!this.settings.event.world) {
						dropdownWorldselect.prop("selectedIndex", 0);
					}
				}
			}
			return missingWorldCount;
		};

		// Max number of node chips per row, read from CSS
		const nodeMaxCols = function(sortieBox) {
			const edgeEl = $(".sortie_edges", sortieBox)[0];
			const value = edgeEl && parseInt(
				window.getComputedStyle(edgeEl).getPropertyValue("--event-node-cols-max"), 10
			);
			return value || 8;
		};

		// Update the expanded state of one sortie item
		const syncItemExpanded = function(box) {
			const anyActive = box.find(".sortie_info .sortie_toggles .sortie_toggle.active:not(.sortie_toggle_in)").length > 0;
			box.find(".sortie_info").attr("aria-expanded", anyActive ? "true" : "false");
		};

		// Common sortie toggling method
		const slideAnimTimeMs = 60;
		this.toggleSortie = function(origin, globalSwitch) {
			var targetName = $(origin).data("target");
			var targetParent = globalSwitch ? $(".tab_"+tabCode+" .sortie_box") : $(origin).parent().parent().parent();
			var targetBox = targetParent.find("."+targetName);

			if( $(origin).hasClass("active") ){
				$(origin).removeClass("active");
				if (globalSwitch) {
					targetParent.find("[data-target=" + targetName + "]").removeClass("active");
				}
				// Hide the target box
				targetBox.slideUp(slideAnimTimeMs);
			} else {
				$(origin).addClass("active");
				if (globalSwitch) {
					targetParent.find("[data-target=" + targetName + "]").addClass("active");
				}
				// Build the collapsed content on first expand
				targetParent.each(function(){
					buildPendingTarget($(this), targetName);
				});
				// Show the target box
				targetBox.slideDown(slideAnimTimeMs);
			}

			// Derive the expanded state from the active F/N/S toggles
			targetParent.each(function(){
				const box = $(this);
				const anyActive = box.find(".sortie_info .sortie_toggles .sortie_toggle.active:not(.sortie_toggle_in)").length > 0;
				box.toggleClass("expanded", anyActive);
				syncItemExpanded(box);
			});
		};

		// Toggle all F, N and S sections of one sortie item together
		this.toggleItem = function(sortieBox) {
			const self = this;
			const box = $(sortieBox);
			const toggles = box.find(".sortie_info .sortie_toggles .sortie_toggle:visible").filter(function(){
				return ["sortie_roster", "sortie_nodes", "sortie_stat"].includes($(this).data("target"));
			});
			const anyActive = toggles.filter(".active").length > 0;
			toggles.each(function(){
				if(anyActive === $(this).hasClass("active")){
					self.toggleSortie(this, false);
				}
			});
		};

		/* SWITCH WORLD
		Handle event on a world has been selected by clicking menu or by url
		---------------------------------*/
		this.switchWorld = function(worldNum, mapNum){
			const self = this;
			if (tabCode === "maps") {
				this.settings.regular.world = Number(worldNum || 0);
				this.settings.regular.map = Number(mapNum || 0);
				this.saveSettings();
			}
			if (tabCode === "event") {
				this.settings.event.world = Number(worldNum || 0);
				this.settings.event.map = Number(mapNum || 0);
				this.saveSettings();
			}
			self.selectedWorld = Number(worldNum) || 0;
			$(".tab_"+tabCode+" .world_list .world_box").removeClass("active");
			$(".tab_"+tabCode+" .world_list .world_box[data-world_num={0}]".format(self.selectedWorld)).addClass("active");
			$(`.tab_${tabCode} .world-select`).val(worldNum);

			$(".tab_"+tabCode+" .map_list").empty().css("width","").css("margin-left","");
			$(".tab_"+tabCode+" .page_list").empty();
			$(".tab_"+tabCode+" .sortie_list").empty();
			$(".tab_"+tabCode+" .settings #boss_node_toggle").prop("disabled", tabCode === "maps" && self.selectedWorld === 0);

			var countWorlds = $(".tab_"+tabCode+" .world_list .world_box").length;
			var maxDispWorlds = 6 + (tabCode === "maps" ? 2 : 0);
			var worldOffset = self.scrollVars[tabCode].world_off;
			var selectOffset = $(".tab_"+tabCode+" .world_list .world_box[data-world_num={0}]".format(self.selectedWorld)).index();
			if(worldOffset === undefined){
				self.scrollVars[tabCode].world_off = Math.min(selectOffset, countWorlds - maxDispWorlds);
			} else if(selectOffset < worldOffset){
				self.scrollVars[tabCode].world_off = selectOffset;
			} else if(selectOffset >= maxDispWorlds && worldOffset < selectOffset - maxDispWorlds - 1){
				self.scrollVars[tabCode].world_off = selectOffset - maxDispWorlds - 1;
			}
			self.scrollVars[tabCode].world_max = Math.max(0, countWorlds - maxDispWorlds);
			updateScrollItem(self.scrollVars[tabCode], "world", tabCode === "maps" ? 87 : 116);

			if(self.selectedWorld > 0){
				// As IndexedDB real-time updated, also load Storage maps
				self.maps = JSON.parse(localStorage.maps || "{}");
				// Add all maps in this world selection
				var mapBox,countMaps;
				mapBox = $(".tab_"+tabCode+" .factory .map_box").clone().appendTo(".tab_"+tabCode+" .map_list");
				$(".map_title", mapBox)
					.text((function(x){
						return KC3Meta.isEventWorld(x) ? KC3Meta.term("StrategyEventGo") : KC3Meta.term("StrategyNormalMapGo").format(x);
					})(self.selectedWorld));

				for(countMaps = 1;!!self.maps["m"+self.selectedWorld+countMaps];countMaps++){}
				$(".tab_"+tabCode+" .map_list").css("width",Math.max(7,countMaps)*100);

				mapBox.attr("data-map_num", 0);
				self.scrollVars[tabCode].map_off = countMaps >= 8 ? 1 : 0;
				self.scrollVars[tabCode].map_max = Math.max(0, countMaps - 7);
				mapBox.addClass("empty");
				mapBox.addClass("active");

				updateScrollItem(self.scrollVars[tabCode], "map", 97);

				const buildMapPreviewHtml = (world, map) => {
					var text = "";
					const containerStyles = {
						"font-size":"11px",
						"white-space":"nowrap",
					};
					const title = [
						'"' + (KC3Master.mapInfo(world, map).api_name || "") + '"',
						KC3Meta.term("BattleHistoryMinimapPreview").format(world, map)
					].join(" ");
					text += $("<div></div>").css({
						"width": "100%", "text-align": "center",
						"font-weight": "bold",
					}).text(title).prop("outerHTML");
					// Minimap images generated with tsunkit, eg: https://tsunkit.net/api/assets/images/maps/5-5?cleared=true&bigLetters=true&scale=0.25
					const mapId = [world, map].join("");
					const minimapImg = $("<img />")
						.attr("src", `/assets/img/client/minimaps/m${mapId}.png`)
						.attr("width", 300).attr("height", 180)
						.attr("alt", KC3Meta.term("MinimapImageFailure"));
					text += $("<div></div>").css("width", 300).css("height", 180)
						.append(minimapImg).prop("outerHTML");
					// Add LBAS range map if any, image generator: https://tsunkit.net/api/assets/images/maps/7-4?cleared=true&lbas=0&scale=0.25
					if(self.maps["m" + mapId].airBase > 0){
						const lbasMapImg = $("<img />")
							.attr("src", `/assets/img/client/minimaps/ab${mapId}.png`)
							.attr("width", 300).attr("height", 180)
							.attr("alt", KC3Meta.term("LbasRangeImageFailure"));
						text += $("<div></div>").css("width", 300).css("height", 180)
							.append(lbasMapImg).prop("outerHTML");
					}
					const elosBranches = KC3Meta.eLosNodeFactorBranches(mapId),
						elosBranchesKeys = Object.keys(elosBranches);
					if(elosBranchesKeys.length > 0){
						text += $("<div></div>").css("font-weight", "bold")
							.text(KC3Meta.term("BattleHistoryElosBranchesTitle")).prop("outerHTML");
						const elosInfo = $("<div></div>").css({
							"margin": "5px", "display":"grid",
							"grid-template-columns":"auto auto auto auto auto",
							"column-gap":"16px", "grid-column-gap":"16px",
						});
						elosBranchesKeys.forEach(nodeKey => {
							const nodeLine = $("<div></div>");
							const nodeInfo = elosBranches[nodeKey],
								nodeName = nodeInfo.node || nodeKey,
								lower = nodeInfo.lower || [],
								upper = nodeInfo.upper || [];
							nodeLine.append(`<div>\u25c9${nodeName}</div>`);
							nodeLine.append(`<div>\u00d7${nodeInfo.factor || "?"}</div>`);
							nodeLine.append(`<div>\u003c ${lower[0] || "??"} \u27a1 ${lower[1] || "?"}</div>`);
							nodeLine.append(`<div>\u2265 ${upper[0] || "??"} \u27a1 ${upper[1] || "?"}</div>`);
							nodeLine.append(`<div style="color:orangered;">${nodeInfo.note || ""}</div>`);
							elosInfo.append(nodeLine.html());
						});
						text += elosInfo.prop("outerHTML");
					}
					return $("<div></div>").css(containerStyles)
						.html(text).prop("outerHTML");
				};
				const diffStr = [
					KC3Meta.term("EventRankCasualAbbr"),
					KC3Meta.term("EventRankEasyAbbr"),
					KC3Meta.term("EventRankNormalAbbr"),
					KC3Meta.term("EventRankHardAbbr")
				];
				// Check player's map list, by map id: the saved order follows when each map was first seen
				$.each(Object.values(self.maps).sort((map1, map2) => map1.id - map2.id), function(index, element){
					var cWorld = (""+element.id).substr(0, (""+element.id).length-1);
					var cMap = (""+element.id).substr((""+element.id).length-1);

					// If this map is part of selected world
					if(cWorld == self.selectedWorld){
						mapBox = $(".tab_"+tabCode+" .factory .map_box").clone().appendTo(".tab_"+tabCode+" .map_list");
						mapBox.attr("data-map_num", cMap);
						$(".map_title", mapBox).text(
							(KC3Meta.isEventWorld(cWorld) ? "E" : cWorld) + "-" + cMap + " "
							+ (diffStr[element.difficulty - (cWorld >= CASUAL_IMPL_WORLD ? 1 : 0)] || "")
						);
						// Add mini map preview tooltip to normal world maps
						if(!KC3Meta.isEventWorld(cWorld) && !!cMap) {
							$(".map_title", mapBox).attr("title", buildMapPreviewHtml(cWorld, cMap)).lazyInitTooltip();
						}

						// Check unselected difficulty
						if(KC3Meta.isEventWorld(cWorld) && !element.difficulty) {
							mapBox.addClass("noclearnogauge");
							$(".map_hp_txt", mapBox).text(KC3Meta.term("BattleHistoryMapDiffUnselect"));
						} else {
							// EASY MODO STRIKES BACK
							if(ConfigManager.info_troll && element.difficulty==1) {
								mapBox.addClass("easymodokimoi");
							}
							// If this map is already cleared
							if(element.clear == 1 && !element.killsRequired){
								$(".map_hp_txt", mapBox).text(KC3Meta.term("BattleHistoryMapCleared"));
								mapBox.addClass("cleared");
								if(KC3Meta.isEventWorld(cWorld)) {
									mapBox.addClass((function(x, w){
										// New difficulty 'Casual' added since Winter 2018, and ID shifted +1
										if(w >= CASUAL_IMPL_WORLD){
											return ["", "casual", "easy", "normal", "hard"][x] || "";
										} else {
											return ["", "easy", "normal", "hard"][x] || "";
										}
									})(element.difficulty, cWorld));
								}
								if(typeof element.maxhp != "undefined")
									$(".map_hp_txt", mapBox).lazyInitTooltip()
										.attr("title", "{0} / {1}".format(element.curhp, element.maxhp));
								else if(KC3Meta.gauge(element.id)){
									const kills = KC3Meta.gauge(element.id);
									$(".map_hp_txt", mapBox).lazyInitTooltip()
										.attr("title", KC3Meta.term("BattleHistoryKillsReqTip").format(
											kills.length > 1 ? kills.sumValues() :
											element.killsRequired || KC3Meta.gauge(element.id, element.gaugeNum)
										));
								}
							}else{
								mapBox.addClass("notcleared");
								// If HP-based gauge
								if(typeof element.maxhp != "undefined"){
									// want to approach last kill as JUST DO IT instead leaving 1HP only.
									// but recent boss changes form for possible last dance and HP becomes lesser,
									// so only show it on 1HP, leave exact left HP shown even < element.baseHp.
									if(element.curhp > 1 || element.kind === "gauge-tp"){
										if((element.maxhp === 9999) || (element.curhp === 9999))
											$(".map_hp_txt", mapBox).text( "???? / ????" );
										else
											$(".map_hp_txt", mapBox).text( "{0} / {1}".format(element.curhp, element.maxhp) );
										$(".map_bar", mapBox).css("width", ((element.curhp/element.maxhp)*80)+"px");
									}else{
										mapBox.addClass("noclearnogauge");
										if(ConfigManager.info_troll)
											mapBox
												.addClass("justdoit")
												.attr("title", "Just kill her already, yesterday you said tommorow! JUST DO IT!!!"); // placeholder class...
										$(".map_hp_txt", mapBox).text(KC3Meta.term("StrategyEvents1HP"))
											.attr("title", "{0} < {1} / {2}".format(element.curhp, element.baseHp, element.maxhp))
											.lazyInitTooltip();
									}
								// If kill-based gauge
								}else{
									const totalKills = element.killsRequired || KC3Meta.gauge(element.id, element.gaugeNum);
									const totalGauges = KC3Meta.gauge(element.id).length || 1;
									const killsLeft = totalKills - element.kills;
									if(totalKills){
										if(killsLeft > 1)
											$(".map_hp_txt", mapBox).text(totalGauges > 1 ?
												KC3Meta.term("BattleHistoryMultiKillsProgress").format(element.gaugeNum, killsLeft, totalKills) :
												KC3Meta.term("BattleHistoryKillsProgress").format(killsLeft, totalKills)
											).attr("title", totalGauges > 1 ?
												"{0} / {1}".format(element.gaugeNum, totalGauges) : ""
											);
										else
											$(".map_hp_txt", mapBox).text( KC3Meta.term("StrategyEvents1HP") )
												.attr("title", totalGauges > 1 ?
													"{0} / {1}: {2} / {3}".format(element.gaugeNum, totalGauges, killsLeft, totalKills) :
													"{0} / {1}".format(killsLeft, totalKills)
												).lazyInitTooltip();
										$(".map_bar", mapBox).css("width", ((killsLeft/totalKills)*80)+"px");
									} else {
										mapBox.addClass("noclearnogauge");
										$(".map_hp_txt", mapBox).text("Not cleared");
									}
								}
							}

						}
					}
				});

				$("<div>").addClass("clear").appendTo(".tab_"+tabCode+" .map_list");
				if(!mapNum){
					self.switchMap($(".tab_"+tabCode+" .map_list .map_box.active").data("map_num"));
				} else {
					self.switchMap(mapNum);
				}
			}else{
				updateScrollItem(self.scrollVars[tabCode], "map", 97);
				self.showMap();
			}
		};

		/* SWITCH MAP
		Handle event on a map has been selected by clicking menu or by url
		---------------------------------*/
		this.switchMap = function(mapNum){
			var self = this;
			self.selectedMap = Number(mapNum);
			$(".tab_"+tabCode+" .map_box").removeClass("active");
			$(".tab_"+tabCode+" .map_box[data-map_num={0}]".format(self.selectedMap)).addClass("active");
			self.showMap();
		};
		
		/* A callback function to add more filtering conditions to database query.
		---------------------------------*/
		this.sortieFilter = function (sortie) {
			// Clear state filter (later event maps only, old event/regular maps don't have eventmap)
			if (tabCode === 'event' && this.settings.clearMode === 'pre') {
				if (!sortie.eventmap || sortie.eventmap.api_cleared !== 0) return false;
			} else if (tabCode === 'event' && this.settings.clearMode === 'post') {
				if (!sortie.eventmap || sortie.eventmap.api_cleared !== 1) return false;
			}
			// clear mode 'all' passes through
			return !this.settings.bossArrival
				// here judges by node event_id: 5 just like in-game and Node.js does,
				// although there is `.boss` property in battle records, but lower performance by doing more table query
				// known behavior: sorties which reached boss but no battle result recorded (eg: catbomb or F5) will hit still
				|| (Array.isArray(sortie.nodes) && sortie.nodes.some(
					node => node.eventId == 5
						// treat W1-6-N node as boss
						|| (node.eventId == 8 && sortie.world == 1 && sortie.mapnum == 6)
				));
		};
		
		/* SHOW MAP
		A map has been selected
		---------------------------------*/
		this.showMap = function(){
			var self = this;
			this.pageNum = 1;
			this.enterCount += 1;
			// Because showPage() is using async DB operation and time expensive (ofen > 1000ms),
			// to prevent executing and adding elements to list duplicatedly
			// when switch between worlds/maps quickly, should stop to re-enter it.
			var expectedEnterCount = this.enterCount;
			$(".tab_"+tabCode+" .page_list").empty();
			$(".tab_"+tabCode+" .sortie_list").empty();
			$(".tab_"+tabCode+" .sortie_controls").hide();

			const filterFunc = this.sortieFilter.bind(this);
			let query;
			// Show all sorties
			if (this.selectedWorld === 0) {
				query = KC3Database.count_normal_sorties(filterFunc).then((count) => {
					console.debug("Count of All:", count);
					return count;
				});
			} else {
				// Selected specific world
				// Show all on this world
				if (this.selectedMap === 0) {
					query = KC3Database.count_world(this.selectedWorld, filterFunc).then((count) => {
						console.debug("Count of World", self.selectedWorld, self.settings.bossArrival ? "Boss:" : ":", count);
						return count;
					});
				} else {
					// Selected specific map
					query = KC3Database.count_map(this.selectedWorld, this.selectedMap, filterFunc).then((count) => {
						console.debug("Count of Map", self.selectedWorld, self.selectedMap, self.settings.bossArrival ? "Boss:" : ":", count);
						return count;
					});
				}
			}
			query.then((count) => {
				if (expectedEnterCount === self.enterCount) {
					self.showPagination(count);
				}
			});
		};
		
		/* SHOW PAGINATION
		Show list of clickable page boxes
		---------------------------------*/
		this.showPagination = function(countSorties){
			var self = this;
			var countPages = Math.ceil( countSorties / this.itemsPerPage );
			$(".tab_"+tabCode+" .page_list").html('<ul class="pagination pagination-sm"></ul>');
			var twbsPageObj;
			if(countPages > 0){
				twbsPageObj = $(".tab_"+tabCode+" .pagination").twbsPagination({
					totalPages: countPages,
					visiblePages: 9,
					first: KC3Meta.term("TwbsPaginationFirstLabel"),
					prev: KC3Meta.term("TwbsPaginationPrevLabel"),
					next: KC3Meta.term("TwbsPaginationNextLabel"),
					last: KC3Meta.term("TwbsPaginationLastLabel"),
					onPageClick: function(event, page) {
						// only reload on different page, as event also triggered after init or enabled
						if(self.pageNum != page){
							self.showPage(page, twbsPageObj);
						}
					}
				});
				self.showPage(1, twbsPageObj);
				$(".tab_"+tabCode+" .sortie_controls .sortie_count").text(
					KC3Meta.term("BattleHistoryPagingInfoLine").format(countPages, countSorties)
				);
				// Use flex, not the block display jQuery show() would set
				$(".tab_"+tabCode+" .sortie_controls").css("display", "flex");
			}else{
				$(".tab_"+tabCode+" .pagination").hide();
			}
		};
		
		/* SHOW PAGE
		Determines list type and gets data from IndexedDB
		---------------------------------*/
		this.showPage = function(page, twbsPageObj){
			var self = this;
			this.stopLimiters();
			this.startLimiters();
			var startTime = Date.now();
			this.pageNum = page || 1;
			var postShowList = function(){
				var showPageTime = Date.now() - startTime;
				console.debug("Showing sortie history list took", showPageTime, "milliseconds");
				if(twbsPageObj) twbsPageObj.twbsPagination("enable");
			};
			// Prevent to quickly switch on pagination
			if(twbsPageObj) twbsPageObj.twbsPagination("disable");
			$(".tab_"+tabCode+" .pagination").show();
			$(".tab_"+tabCode+" .sortie_list").empty();

			const filterFunc = this.sortieFilter.bind(this);
			let query;
			// Show all sorties
			if (this.selectedWorld === 0) {
				query = KC3Database.get_normal_sorties(filterFunc, this.pageNum, this.itemsPerPage);
			} else {
				// Selected specific world
				// Show all on this world
				if (this.selectedMap === 0) {
					query = KC3Database.get_world(this.selectedWorld, filterFunc, this.pageNum, this.itemsPerPage);
				} else {
					// Selected specific map
					query = KC3Database.get_map(this.selectedWorld, this.selectedMap, filterFunc, this.pageNum, this.itemsPerPage);
				}
			}
			query.then((sortieList) => {
				self.showList(sortieList);
				postShowList();
			});
		};
		
		/* SHOW LIST
		Shows sorties on interface using list of collected sortie objects
		---------------------------------*/
		this.showList = function( sortieList ){
			const self = this;
			const shipClickFunc = function(e){
				KC3StrategyTabs.gotoTab("mstship", $(this).attr("alt"));
			};
			const gearClickFunc = function(e){
				KC3StrategyTabs.gotoTab("mstgear", $(this).attr("alt"));
			};
			const viewFleetAtManagerFunc = function(e) {
				const id = $(this).data("id");
				if(!id) return;
				if(e.metaKey || e.ctrlKey) {
					const url = chrome.runtime.getURL("/pages/strategy/strategy.html") + `#fleet-history-${id}`;
					chrome.tabs.create({ url, active: true });
				} else {
					KC3StrategyTabs.gotoTab("fleet", "history", id);
				}
			};
			const exportImageBuilder = function () {
				const id = $(this).data("id");
				if(!id) return;
				KC3ImageBuilder.exportSortie(id);
			};
			const exportAirSimulator = function () {
				const id = $(this).data("id");
				if(!id) return;
				KC3ImageBuilder.exportSortie(id, "kcweb", "aircalc", true);
			};
			const exportJervisOr = function () {
				const id = $(this).data("id");
				if(!id) return;
				KC3ImageBuilder.exportSortie(id, "jervis", "fleethub", true);
			};
			const parseAirRaidFunc = function(airRaid, heavyAirRaid) {
				if(!airRaid) return {airRaidLostKind: 0};
				if(airRaid.api_air_base_attack) {
					//console.debug("LB Air Raid", airRaid);
					// Whoever wanna do whatever? such as dump enemy info
					if(typeof window.dumpLandbaseAirRaid === "function")
						window.dumpLandbaseAirRaid.call(self, airRaid, heavyAirRaid);
				}
				let damageArray = Object.getSafePath(airRaid, "api_air_base_attack.api_stage3.api_fdam") || [];
				// FIXME Handle all waves from heavy air raids
				// here simple sum all damages again
				if(heavyAirRaid) {
					damageArray = [];
					heavyAirRaid.api_destruction_battle.map(wave =>
						Object.getSafePath(wave, "api_air_base_attack.api_stage3.api_fdam") || [])
						.forEach(arr => { damageArray.push(...arr); });
				}
				const baseTotalDamage = damageArray.reduce((sum, n) => sum + Math.max(0, Math.floor(n)), 0);
				const planePhase = Object.getSafePath(airRaid, "api_air_base_attack.api_stage1") || {};
				const airState = planePhase.api_disp_seiku === undefined ? 99 : planePhase.api_disp_seiku;
				let airStateText = KC3Meta.airbattle(airState)[2] || KC3Meta.airbattle(airState)[0];
				// list up all air states from every waves
				if(heavyAirRaid) {
					airStateText = "[{0}]".format(heavyAirRaid.api_destruction_battle.map(wave =>
						Object.getSafePath(wave, "api_air_base_attack.api_stage1.api_disp_seiku") || 99)
						.map(seiku => KC3Meta.airbattle(airState)[2] || "?").join(","));
				}
				const enemyPlaneLost = planePhase.api_e_count > 0 ?
					Math.qckInt("round", planePhase.api_e_lostcount / planePhase.api_e_count * 100, 1) : 0;
				const bomberPhase = Object.getSafePath(airRaid, "api_air_base_attack.api_stage3") || {};
				const defenderSquads = Object.getSafePath(airRaid, "api_air_base_attack.api_map_squadron_plane");
				const topAbSquadSlots = [0, 0, 0, 0];
				// Fill up Anti-bombing squadron slots with LBF/LBI master ID, highest AB stat as priority
				// See https://www.reddit.com/r/kancolle/comments/7ziide/discussion_newly_discovered_mechanics_of_lbas_air/
				// http://ja.kancolle.wikia.com/wiki/%E3%82%B9%E3%83%AC%E3%83%83%E3%83%89:1140#60
				if(defenderSquads){
					for(const idx in topAbSquadSlots){
						for(const base in defenderSquads){
							// Check if defender plane is non-zeroed LBF/LBI
							const basePlaneId = (defenderSquads[base][idx] || {}).api_mst_id;
							if(basePlaneId > 0 && defenderSquads[base][idx].api_count > 0
								&& KC3GearManager.interceptorsType2Ids.includes(KC3Master.slotitem(basePlaneId).api_type[2])){
								const topPlaneId = topAbSquadSlots[idx];
								// Use higher AB stat plane, `api_houm` is the Anti-bombing stat
								if(topPlaneId === 0 ||
									KC3Master.slotitem(basePlaneId).api_houm >
									KC3Master.slotitem(topPlaneId).api_houm){
									topAbSquadSlots[idx] = basePlaneId;
								}
							}
						}
					}
				}
				const topAbSquadsName = topAbSquadSlots.map(id =>
					id > 0 ? KC3Meta.gearName(KC3Master.slotitem(id).api_name) : KC3Meta.term("None")
				);
				const eships = airRaid.api_ship_ke || [];
				const airpow = KC3Calc.enemyFighterPower(eships, airRaid.api_eSlot, undefined, true);
				const airpowIntervals = KC3Calc.fighterPowerIntervals(airpow[0]);
				if(Object.notEmpty(airpow[4])) {
					// add a question mark if there is inferring exception
					airpowIntervals[0] = "{0}?".format(airpowIntervals[0]);
				}
				let lostKindId = airRaid.api_lost_kind || 0;
				if(heavyAirRaid) {
					lostKindId = ((arr) => (
						arr.includes(2) || arr.includes(1) && arr.includes(3) ? 2 :
						arr.includes(1) ? 1 :
						arr.includes(3) ? 3 :
						arr.includes(4) ? 4 : 0
					))(heavyAirRaid.api_destruction_battle.map(wave => wave.api_lost_kind));
				}
				return {
					airRaidLostKind: lostKindId,
					baseTotalDamage: baseTotalDamage,
					resourceLossAmount: Math.round(baseTotalDamage * 0.9 + 0.1),
					eships: eships,
					eFighterPowers: airpowIntervals,
					airState: airStateText,
					isTorpedoBombingFound: (bomberPhase.api_frai_flag || []).includes(1),
					isDiveBombingFound: (bomberPhase.api_fbak_flag || []).includes(1),
					shotdownPercent: enemyPlaneLost,
					topAntiBomberSquadSlots: topAbSquadSlots,
					topAntiBomberSquadNames: topAbSquadsName,
					heavyDefenseRequest: heavyAirRaid ? heavyAirRaid.api_scc : undefined,
				};
			};

			const showSortieLedger = function (sortieId, sortieBox, sortieWorld,
				fromClick = false, refreshCache = false) {
				// LBAS consumption not accurate, as they contain plane swap and sortie cost of next sortie, but sortie cost should be the same for back-to-back sorties
				// Sortie consumption not accurate in time until resupplies and repairs of all fleet members are done later
				// Akashi repair (Nosaki sparkle) not included either, belonged to its own type
				const buildConsumptionArray = arr => (arr || []).reduce((acc, o) =>
					acc.map((v, i) => acc[i] + (o.data[i] || 0)), [0, 0, 0, 0, 0, 0, 0, 0]);
				const buildLedgerMessage = consumption => {
					return consumption.map((v, i) => {
						const icon = $("<img />").attr("src",
							"/assets/img/client/" + [
								"fuel.png",
								"ammo.png",
								"steel.png",
								"bauxite.png",
								"ibuild.png",
								"bucket.png",
								"devmat.png",
								"screws.png"
							][i]).width(13).height(13)
							.css("margin", "-3px 2px 0 0");
						return i < 4 || !!v ? $("<div/>").append(icon).append(v).html() : "";
					}).join(" ");
				};

				const mapNameElm = $(".sortie_map", sortieBox);
				mapNameElm.toggleClass("queued loading");
				if (fromClick && refreshCache && mapNameElm.tooltip("instance")) {
					mapNameElm.tooltip("close");
				}
				let tooltip = "";
				const sKey = "navaloverall:sortie:" + sortieId;
				const lKey = "navaloverall:lbas:" + sortieId;

				return KC3Cache.get(sKey)
					.then(({ value: cachedSortie }) => {
						if (!refreshCache && cachedSortie !== undefined) {
							return cachedSortie;
						}
						return KC3Database.con.navaloverall
							.where("type")
							.equals("sortie" + sortieId)
							.toArray()
							.then((arr) => {
								let consumption = buildConsumptionArray(arr);
								if (!consumption.hasTruthy()) {
									consumption = null;
								}
								KC3Cache.set(sKey, consumption);
								return consumption;
							});
					})
					.then((consumption) => {
						if (!consumption) {
							return;
						}

						tooltip = buildLedgerMessage(consumption);
						if (!(KC3Meta.isEventWorld(sortieWorld) || [6, 7].includes(sortieWorld))) {
							mapNameElm
								.attr("titlealt", "{0}".format(tooltip))
								.lazyInitTooltip();
							return;
						}

						return KC3Cache.get(lKey)
							.then(({ value: cachedLb }) => {
								if (!refreshCache && cachedLb !== undefined) {
									return cachedLb;
								}
								return KC3Database.con.navaloverall
									.where("type")
									.equals("sortie" + (sortieId - 1))
									.first()
									.then((firstEntry) => {
										if (!firstEntry) {
											return null;
										}
										return KC3Database.con.navaloverall
											.where(":id")
											.aboveOrEqual(firstEntry.id)
											.until(entry => entry.type === "sortie" + (sortieId + 1))
											.and(entry => "lbas" + sortieWorld === entry.type)
											.toArray();
									})
									.then((lbArr) => {
										let lbConsumption = buildConsumptionArray(lbArr);
										if (!lbConsumption.hasTruthy()) {
											lbConsumption = null;
										}
										KC3Cache.set(lKey, lbConsumption);
										return lbConsumption;
									});
							})
							.then((lbConsumption) => {
								let lbTooltip = "";
								if (lbConsumption && lbConsumption.hasTruthy()) {
									lbTooltip = buildLedgerMessage(lbConsumption);
								}

								mapNameElm
									.attr("titlealt", (!lbTooltip ? "{0}" : KC3Meta.term("BattleHistoryFleetAndLbasCostTip")).format(tooltip, lbTooltip))
									.lazyInitTooltip();
							});
					})
					.finally(() => {
						self.ledgerTips.set(sortieId, mapNameElm.attr("titlealt") || "");
						mapNameElm.toggleClass("loading loaded");
						if (fromClick && mapNameElm.tooltip("instance")) {
							mapNameElm.tooltip("open");
						}
					});
			};
			const queueLedgerLoadingFunc = (e) => {
				const mapElm = $(e.target);
				const id = mapElm.data("id"), world = mapElm.data("world");
				const sortieBox = mapElm.parent().parent();
				const done = ["queued", "loading", "loaded"].some(c => mapElm.hasClass(c));
				const refreshCache = e.ctrlKey || e.metaKey;
				if(!id || !world || (done && !refreshCache)) return;
				mapElm.toggleClass("queued").toggleClass("loaded", false);
				self.ledgerLimiter.schedule(showSortieLedger, id, sortieBox, world, true, refreshCache);
			};

			// Show sortie records on list
			$.each(sortieList, function(id, sortie){
				let sortieBox, fleets, fleetkey, mainFleet, isCombined, rshipBox, thisNode, sinkShips;
				const mapkey = ["m", sortie.world, sortie.mapnum].join(''),
					mapInfo = self.maps[mapkey] || {};
				//console.debug("list.sortie", id, sortie);
				try {
					// Create sortie box
					sortieBox = $(".tab_"+tabCode+" .factory .sortie_box").clone().appendTo(".tab_"+tabCode+" .sortie_list");
					if(KC3Meta.isEventWorld(sortie.world)) {
						sortie.diff = sortie.diff || mapInfo.difficulty || 0;
					}
					if((sortie.diff || 0) > 0) {
						const rankMarker = ((d, w) => w >= CASUAL_IMPL_WORLD ? (d === 1 ? "1C" : d - 1) : d)(sortie.diff, sortie.world);
						$(sortieBox).addClass("sortie_ranks")
							.addClass("sortie_rank_" + rankMarker)
							.attr("data-diff", KC3Meta.term("EventHistoryRank" + rankMarker));
					}
					$(".debuff_indicator", sortieBox).toggleClass("xhidden", !(sortie.eventobj && sortie.eventobj.api_m_flag2));
					$(".sortie_id", sortieBox).text(sortie.id)
						.data("id", sortie.id).on("click", viewFleetAtManagerFunc);
					$(".sortie_dl", sortieBox).data("id", sortie.id);
					const sortieTime = sortie.time * 1000;
					$(".sortie_date", sortieBox).text(new Date(sortieTime).format("mmm d", false, self.locale));
					$(".sortie_date", sortieBox).attr("title", new Date(sortieTime).format("yyyy-mm-dd HH:MM:ss"));

					$(".sortie_map", sortieBox).text(
						(KC3Meta.isEventWorld(sortie.world) ? "E" : sortie.world) + "-" + sortie.mapnum
					).data("id", sortie.id).data("world", sortie.world).on("click", queueLedgerLoadingFunc);
					if (self.settings.loadLedger && sortie.battles.length > 0 && self.ledgerTips.has(sortie.id)) {
						// Loaded before this rebuild: reuse the tooltip, no new load
						const ledgerTip = self.ledgerTips.get(sortie.id);
						if (ledgerTip) {
							$(".sortie_map", sortieBox).attr("titlealt", ledgerTip).lazyInitTooltip();
						}
						$(".sortie_map", sortieBox).addClass("loaded");
					} else if (self.settings.loadLedger && sortie.battles.length > 0) {
						$(".sortie_map", sortieBox).toggleClass('queued');
						// schedule `showSortieLedger` as this take tons of time
						self.ledgerLimiter.schedule(showSortieLedger, sortie.id, sortieBox, sortie.world);
					}

					$(".button_tomanager", sortieBox)
						.data("id", sortie.id)
						.on("click", viewFleetAtManagerFunc);
					$(".export_img_builder", sortieBox)
						.data("id", sortie.id)
						.on("click", exportImageBuilder);
					$(".export_kcweb", sortieBox)
						.data("id", sortie.id)
						.on("click", exportAirSimulator);
					$(".export_jervis", sortieBox)
						.data("id", sortie.id)
						.on("click", exportJervisOr);
					var edges = [];
					if(sortie.nodes && !self.settings.onlyBattle) {
						$.each(sortie.nodes, function(index, node) {
							const letter = KC3Meta.nodeLetter(sortie.world, sortie.mapnum, node.id, sortieTime);
							const isBattle = node.type === "battle";
							let battleKind = KC3Node.knownNodeExtraClasses(true)
								.map(s => s.substr(3))[node.eventKind];
							if(isBattle && node.eventColorNo === 15) battleKind = "air_support_sub";
							edges.push(node.id);
							$(".sortie_edge_"+(index+1), sortieBox)
								.addClass("edge_" + node.type)
								.addClass((isBattle && battleKind) || "")
								.toggleClass("non_battle", !isBattle)
								.attr("title", node.desc || "")
								.text(letter)
								.toggleClass("long_name", String(letter).length > 2);

							if(node.airRaid || node.heavyAirRaid) {
								// Adding air raids to all nodes, including non battle ones
								const destBattle = node.heavyAirRaid ? node.heavyAirRaid.api_destruction_battle.slice(-1)[0] : node.airRaid;
								//if(node.heavyAirRaid) { console.debug(node.heavyAirRaid); }
								const airRaid = parseAirRaidFunc(destBattle, node.heavyAirRaid);
								if(airRaid.airRaidLostKind > 0) {
									$(".sortie_edge_"+(index+1), sortieBox)
										.addClass(airRaid.airRaidLostKind === 4 ? "nodamage" : "damaged");
									// Show Enemy Air Raid damage
									let oldTitle = $(".sortie_edge_"+(index+1), sortieBox).attr("title") || "";
									oldTitle += oldTitle ? "\n" : "";
									// Prepended info for super heavy air raid
									if(airRaid.heavyDefenseRequest !== undefined) {
										oldTitle += KC3Meta.term("BattleHistoryHeavyAirRaidTip")
											.format(airRaid.heavyDefenseRequest, JSON.stringify(airRaid.eships)) + "\n";
									}
									oldTitle += KC3Meta.term("BattleHistoryAirRaidTip").format(
										airRaid.baseTotalDamage,
										KC3Meta.airraiddamage(airRaid.airRaidLostKind),
										airRaid.resourceLossAmount,
										airRaid.airState,
										"{0}%".format(airRaid.shotdownPercent),
										KC3Meta.term(airRaid.isTorpedoBombingFound ? "BattleContactYes" : "BattleContactNo"),
										KC3Meta.term(airRaid.isDiveBombingFound ? "BattleContactYes" : "BattleContactNo"),
										airRaid.topAntiBomberSquadNames[0], airRaid.topAntiBomberSquadNames[1],
										airRaid.topAntiBomberSquadNames[2], airRaid.topAntiBomberSquadNames[3],
										KC3Meta.term("InferredFighterPower").format(airRaid.eFighterPowers)
									);
									$(".sortie_edge_"+(index+1), sortieBox).attr("title", oldTitle);
								}
							}

							if(index === 10) {
								$(".sortie_edges", sortieBox).addClass("more_edges");
								// show() would set display:block (CSS hides .extra_node) and lose the inline-flex centering
								$(".sortie_edges .extra_node", sortieBox).css("display", "inline-flex");
							}
						});
					}
					
					fleetkey = ["main","escort","preboss","boss"];
					fleets   = [
						sortie.fleetnum,
						(((sortie.fleetnum==1)&&(parseInt(sortie.combined))) ? 2 : 0),
						sortie.support1,
						sortie.support2
					];
					sinkShips = [[],[]];
					// Show main fleet faces
					$(".sortie_ship", sortieBox).hide();
					fleets.forEach(function(n,i){
						if(!n) {
							$(".rfleet_"+fleetkey[i], sortieBox).addClass("disabled");
							return false;
						}
						var selFleet = sortie["fleet"+n];
						if(selFleet.length === 7)
							sortieBox.toggleClass("seven_ships");
						$.each(selFleet, function(index, ship){
							// false recorded on older sorties. stop loop when encountered
							if(ship === false) { return false; }
							if(i === 0) {
								$(".sortie_ship_"+(index+1)+" img", sortieBox)
									.attr("src", KC3Meta.shipIcon(ship.mst_id))
									.attr("alt", ship.mst_id)
									.click(shipClickFunc)
									.css("visibility", "visible");
								$(".sortie_ship_"+(index+1), sortieBox)
									.addClass("hover")
									.addClass("simg-"+ship.mst_id)
									.toggleClass("seven_ships", selFleet.length === 7)
									.show();
							} else if(i === 1) {
								sortieBox.addClass("combined");
								$(".sortie_combined_ship_"+(index+1)+" img", sortieBox)
									.attr("src", KC3Meta.shipIcon(ship.mst_id))
									.attr("alt", ship.mst_id)
									.click(shipClickFunc)
									.css("visibility", "visible");
								$(".sortie_combined_ship_"+(index+1), sortieBox)
									.addClass("hover")
									.addClass("simg-"+ship.mst_id)
									.show();
								$(".sortie_ship_"+(index+1), sortieBox).show();
							}
						});
					});

					$(".rfleet_lbas", sortieBox).addClass("disabled");
					// `api_air_base_decks` not defined (or saved) for old event maps,
					// assume all available land bases can be used
					const lbMaxSortie = mapInfo.airBase
						|| (!KC3Meta.isEventWorld(sortie.world) || sortie.world >= CASUAL_IMPL_WORLD ? 0 : 99);
					// The roster and its LBAS planes are collapsed by default,
					// build them when the F toggle opens the area
					const buildRoster = () => {
						fleets.forEach(function(n,i){
							if(!n) {
								return false;
							}
							var selFleet = sortie["fleet"+n];
							$.each(selFleet, function(index, ship){
								// false recorded on older sorties. stop loop when encountered
								if(ship === false) { return false; }
								rshipBox = $(".tab_"+tabCode+" .factory .rfleet_ship").clone();
								$(".rfleet_pic img", rshipBox)
									.attr("src", KC3Meta.shipIcon(ship.mst_id))
									.addClass("hover");
								$(".rfleet_name", rshipBox).text(
									KC3Meta.shipNameById(ship.mst_id)
								).attr("title",
									KC3Meta.shipNameById(ship.mst_id)
								);
								$(".rfleet_level", rshipBox).text(
									KC3Meta.term("LevelText") + " " + ship.level
								);

								KC3SortieLogs.equipSlots(ship.equip).forEach(({ slot, gearId }) => {
									let masterGear = KC3Master.slotitem(gearId);
									$(".rfleet_equips .rfleet_equip.rfleet_equip_" + slot, rshipBox)
										.find("img")
										.attr("src", KC3Meta.itemIcon(masterGear.api_type[3]))
										.attr("title", KC3Meta.gearNameById(gearId))
										.addClass("hover").attr("alt", gearId)
										.click(gearClickFunc);
								});

								$(".rfleet_"+fleetkey[i]+" .rfleet_body", sortieBox).append( rshipBox );
							});
						});
						let lbi = 0, lbSortie = 0;
						$.each(sortie.lbas || [], function(index, landbase){
							// Skip those land bases not set to sortie or defend
							if(![1, 2].includes(landbase.action)){ return true; }
							// Each land base keeps the slot of its id (#1 = slot 1)
							lbi = landbase.rid;
							if(landbase.action === 1){
								// Skip those land bases over max sortie amount allowed
								if(lbSortie >= lbMaxSortie) { return true; }
								lbSortie += 1;
							}
							$(".rfleet_lbas"+lbi, sortieBox).removeClass("disabled");
							$(".rfleet_lbas"+lbi+" .rfleet_title .num", sortieBox)
								.text("#{0}".format(landbase.rid));
							$(".rfleet_lbas"+lbi+" .rfleet_title .action", sortieBox)
								.text(KC3Meta.term("LandBaseAction" + KC3LandBase.actionEnum(landbase.action)));
							if(landbase.action === 1){
								if(Array.isArray(landbase.edges)){
									$(".rfleet_lbas"+lbi+" .rfleet_title", sortieBox).attr("title",
										"{0} \u21db {1}".format(landbase.range, landbase.edges.map(
											id => KC3Meta.nodeLetter(sortie.world, sortie.mapnum, id, sortieTime)
										).join(", "))
									);
								} else {
									$(".rfleet_lbas"+lbi+" .rfleet_title .action", sortieBox)
										.attr("title", landbase.range);
								}
							}
							$.each(landbase.planes, function(pi, plane){
								if(!plane.mst_id){ return false; }
								var planeBox = $(".tab_"+tabCode+" .factory .rfleet_lbas_plane").clone();
								var planeMaster = KC3Master.slotitem(plane.mst_id);
								$(".rfleet_pic img", planeBox)
									.attr("src", KC3Meta.itemIcon(planeMaster.api_type[3]))
									.attr("alt", plane.mst_id)
									.click(gearClickFunc)
									.addClass("hover");
								$(".rfleet_detail .rfleet_name ", planeBox)
									.text(KC3Meta.gearName(planeMaster.api_name))
									.attr("title", KC3Meta.gearName(planeMaster.api_name));
								if(plane.state === 1){
									$(".rfleet_stars img", planeBox)
										.attr("src", "/assets/img/client/eqstar.png");
									$(".rfleet_stars span", planeBox).text(plane.stars || 0);
									if(plane.ace > -1) {
										$(".rfleet_ace img", planeBox)
											.attr("src", "/assets/img/client/achev/" + plane.ace + ".png");
									} else {
										$(".rfleet_ace img", planeBox).hide();
									}
								} else {
									$(".rfleet_stars", planeBox).css("visibility", "hidden");
									$(".rfleet_ace", planeBox).css("visibility", "hidden");
								}
								$(".rfleet_lbas"+lbi+" .rfleet_body", sortieBox).append(planeBox);
							});
						});
					};
					addPendingBuild(sortieBox, "sortie_roster", function(){
						buildRoster();
						// Remove the whole LBAS area when no planes were recorded
						if($(".rfleet_lbas_plane", sortieBox).length === 0){
							$(".sortie_lbas_panels", sortieBox).hide();
						}
					});
					
					// console.debug("sortie.battles", sortie.battles);
					var finalNodeIndex = -1;
					const nodeBuilders = [];
					// For each battle
					if(sortie.battles.length === 0){
						$(".sortie_edges", sortieBox).append(
							$('<div class="nonodes"></div>').text(KC3Meta.term("BattleHistoryNoRecordYetLabel"))
						);
						$(".sortie_edge",  sortieBox).hide();
					}else{
						$.each(sortie.battles, function(index, battle){
							var battleData, battleType;

							// Determine if day or night battle node
							// misspelling `api_dock_id` fixed since 2017-11-17, but old data still
							if(typeof battle.data.api_dock_id != "undefined"){
								battleData = battle.data;
								battleType = BATTLE_BASIC;
								if((battle.data.api_name || "").indexOf("ld_airbattle") >= 0)
									battleType += BATTLE_AERIAL;
							}else if(typeof battle.data.api_deck_id != "undefined"){
								battleData = battle.data;
								battleType = BATTLE_BASIC;
								if((battle.data.api_name || "").indexOf("ld_airbattle") >= 0)
									battleType += BATTLE_AERIAL;
								if(battle.data.api_day_flag !== undefined)
									battleType += BATTLE_NIGHT2DAY;
							}else if(typeof battle.yasen.api_deck_id != "undefined"){
								battleData = battle.yasen;
								battleType = BATTLE_NIGHT;
							}else{
								battleType = BATTLE_INVALID;
								return true;
							}

							// Show on node list
							var edgeIndex = edges.indexOf(battle.node);
							if(edgeIndex < 0) {
								edgeIndex = edges.length;
								edges.push(battle.node);
								const letter = KC3Meta.nodeLetter(sortie.world, sortie.mapnum, battle.node, sortieTime);
								$(".sortie_edge_"+(edgeIndex+1), sortieBox).addClass("edge_battle")
									.text(letter).toggleClass("long_name", String(letter).length > 2);
							}
							$(".sortie_edge_"+(edgeIndex+1), sortieBox)
								.toggleClass("boss", !!battle.boss).addClass("active");
							finalNodeIndex = edgeIndex;

							var airRaidRaw = battle.airRaid;
							if(!airRaidRaw)
								airRaidRaw = (sortie.nodes && sortie.nodes.find(node => node.id === battle.node) || {}).airRaid;
							var airRaid = parseAirRaidFunc(airRaidRaw);
							var airRaidTooltip = "";
							if(airRaid.airRaidLostKind > 0) {
								// Adding to sortie_edge for consistency with old sorties
								$(".sortie_edge_"+(edgeIndex+1), sortieBox).addClass(airRaid.airRaidLostKind === 4 ? "nodamage" : "damaged");
								// Show Enemy Air Raid damage
								airRaidTooltip = KC3Meta.term("BattleHistoryAirRaidTip").format(
									airRaid.baseTotalDamage,
									KC3Meta.airraiddamage(airRaid.airRaidLostKind),
									airRaid.resourceLossAmount,
									airRaid.airState,
									"{0}%".format(airRaid.shotdownPercent),
									KC3Meta.term(airRaid.isTorpedoBombingFound ? "BattleContactYes" : "BattleContactNo"),
									KC3Meta.term(airRaid.isDiveBombingFound ? "BattleContactYes" : "BattleContactNo"),
									airRaid.topAntiBomberSquadNames[0], airRaid.topAntiBomberSquadNames[1],
									airRaid.topAntiBomberSquadNames[2], airRaid.topAntiBomberSquadNames[3],
									KC3Meta.term("InferredFighterPower").format(airRaid.eFighterPowers)
								);
								$(".sortie_edge_"+(edgeIndex+1), sortieBox).attr("title", airRaidTooltip);
							}

							// Process Battle, simulate combinedFleet type
							// should avoid state-ful PlayerManager dependency as possible as we can
							//PlayerManager.combinedFleet = sortie.combined;
							thisNode = (new KC3Node(battle.sortie_id, battle.node, battle.time,
								sortie.world, sortie.mapnum, sortie)).defineAsBattle();
							const curKc3Node = thisNode;
							thisNode.playerCombinedType = sortie.combined;
							thisNode.fleetStates = battle.fleetStates;
							// Known issue: prediction will fail when Damecon used,
							// because Node does not see equipped damecon from old sortie history,
							// and damecon used on which node during 1 sortie was not remembered.
							// So add initial equipment on sortie started instead,
							// in order to allow Node to check if there is damecon at least for 1st time used.
							(thisNode.fleetStates || []).forEach((fleet, idx) => {
								if(!fleet.equip){
									if(idx === 0) {
										fleet.equip = sortie["fleet" + sortie.fleetnum].map(ship => ship.equip);
									} else if(sortie.combined && idx === 1){
										fleet.equip = sortie.fleet2.map(ship => ship.equip);
									}
								}
							});
							thisNode.sunken = sinkShips;
							try {
								if(typeof battle.data.api_dock_id != "undefined"){
									thisNode.engage( battleData, sortie.fleetnum );
									if(typeof battle.yasen.api_deck_id != "undefined" &&
										(self.settings.evalYasen || KC3Node.debugPrediction())){
										thisNode.night( battle.yasen );
									}
								}else if(typeof battle.data.api_deck_id != "undefined"){
									thisNode.engage( battleData, sortie.fleetnum );
									if(typeof battle.yasen.api_deck_id != "undefined" &&
										(self.settings.evalYasen || KC3Node.debugPrediction())){
										thisNode.night( battle.yasen );
									}
								}else if(typeof battle.yasen.api_deck_id != "undefined"){
									thisNode.engageNight( battleData, sortie.fleetnum );
								}
							} catch(e) {
								if(self.settings.evalShipState || self.settings.evalYasen) {
									console.error("Predicting battle ship state", e);
								} else {
									throw e;
								}
							}

							if(KC3Node.debugPrediction() && thisNode.unexpectedList && thisNode.unexpectedList.length) {
								const messages = thisNode.buildUnexpectedDamageMessage();
								if(messages) {
									console.warn(`Unexpected damage in sortie #${thisNode.sortie} ${sortie.world}-${sortie.mapnum}-${KC3Meta.nodeLetter(sortie.world, sortie.mapnum, battle.node, sortieTime)}`, thisNode.unexpectedList);
									const prevTitle = $(".sortie_edge_"+(edgeIndex+1), sortieBox).attr("title");
									$(".sortie_edge_"+(edgeIndex+1), sortieBox).attr("title",
										(prevTitle ? prevTitle + "\n" : "") + messages
									).lazyInitTooltip();
								}
							}
							if(thisNode.sortieSpecialCutins && thisNode.sortieSpecialCutins.hasTruthy()) {
								$(".sortie_edge_"+(edgeIndex+1), sortieBox).addClass("special_cutin");
							}
							if(self.settings.evalShipState){
								const predicted = thisNode.predictedFleetsNight || thisNode.predictedFleetsDay;
								if(predicted){
									const toDamageLevel = (hpRatio) => Math.ceil(hpRatio * 4);
									const rawData = thisNode.startsFromNight ? thisNode.battleNight : thisNode.battleDay;
									let lowestHP = 1;
									$.each(predicted.playerMain, function(index, ship){
										const maxHP = thisNode.maxHPs.ally[index];
										const nowHP = rawData.api_f_nowhps[index];
										const currentHP = ship.hp / maxHP;
										if(toDamageLevel(currentHP) < toDamageLevel(nowHP / maxHP))
											lowestHP = Math.min(currentHP, lowestHP);
									});
									$.each(predicted.playerEscort, function(index, ship){
										const maxHP = thisNode.maxHPs.allyEscort[index];
										const nowHP = rawData.api_f_nowhps_combined[index];
										const currentHP = ship.hp / maxHP;
										if(toDamageLevel(currentHP) < toDamageLevel(nowHP / maxHP))
											lowestHP = Math.min(currentHP, lowestHP);
									});
									if(lowestHP < 0) lowestHP = 0;
									if(lowestHP <= 0.5){
										const level = toDamageLevel(lowestHP);
										$(".sortie_edge_"+(edgeIndex+1), sortieBox)
											.append(`<div class="shipstate"><img src="/assets/img/ui/estat_boss${["destr", "heavy", "modrt"][level]}.png"></img></div>`);
									}
								}
							}
							if(self.settings.evalYasen &&
								typeof battle.yasen.api_deck_id != "undefined" &&
								!(battleType & (BATTLE_NIGHT | BATTLE_NIGHT2DAY))){
								$(".sortie_edge_"+(edgeIndex+1), sortieBox).addClass("day_to_night");
							}
							if(KC3Node.debugPrediction()){
								// Known issue 1: if `api_name` not saved into battle data for old history,
								// prediction on long distance air raid node will fail.
								// Known issue 2: saved rating in DB will be incorrect,
								// if thisNode.allyNoDamage is not correctly calculated on that sortie.
								console.debug("Node " + thisNode.letter + " result rank", battle.rating, battle.sortie_id);
								console.assert(battle.rating == (thisNode.predictedRankNight || thisNode.predictedRank), "Rank prediction mismatch", battle);

								console.debug("Node " + thisNode.letter + " result mvp", battle.mvp, battle.sortie_id);
								if(thisNode.predictedMvpCapable){
									const predictedMvps = thisNode.predictedMvpsNight || thisNode.predictedMvps || [];
									console.assert(battle.mvp[0] == predictedMvps[0], "MVP prediction mismatch", battle);
									if(battle.mvp[1]){
										console.assert(battle.mvp[1] == predictedMvps[1], "Escort MVP prediction mismatch", battle);
									}
								} else {
									console.info("MVP prediction incapable");
								}
							}
							sinkShips[0] = sinkShips[0].concat(battle.shizunde[0]);
							sinkShips[1] = sinkShips[1].concat(battle.shizunde[1]);

							// The node details are collapsed by default,
							// build the box when the N toggle opens the area
							nodeBuilders.push(() => {
								const nodeBox = $(".tab_" + tabCode + " .factory .sortie_nodeinfo").clone();
								const curNodeBox = nodeBox;

								$(".node_id", nodeBox).text( KC3Meta.nodeLetter( sortie.world, sortie.mapnum, battle.node, sortieTime ) );
								if(airRaid.airRaidLostKind > 0) {
									// Adding to sortie_edge for consistency with old sorties
									$(".node_id", nodeBox).addClass(airRaid.airRaidLostKind === 4 ? "nodamage" : "damaged");
									$(".node_id", nodeBox).attr("title", airRaidTooltip);
								} else {
									$(".node_id", nodeBox).removeClass("nodamage damaged");
								}

								// Result Icons
								$(".node_formation img", nodeBox).attr("src", KC3Meta.formationIcon(battleData.api_formation[0]) );
								$(".node_formation", nodeBox).attr("title", KC3Meta.formationText(battleData.api_formation[0]) );
								$(".node_rating img", nodeBox).attr("src", "../../assets/img/client/ratings/"+battle.rating+".png");

								// Kanmusu Drop
								if(battle.drop > 0){
									$(".node_drop img", nodeBox).attr("src", KC3Meta.shipIcon( battle.drop ) )
										.attr("title", KC3Meta.shipName(battle.drop))
										.attr("alt", battle.drop)
										.click(shipClickFunc);
									$(".node_drop", nodeBox).addClass("hover");
								}else{
									$(".node_drop img", nodeBox).attr("src", ConfigManager.info_troll ?
										"../../assets/img/ui/jervaited.png" :
										"../../assets/img/ui/shipdrop-x.png");
								}
								// Useitem Drop
								if(battle.useitem > 0){
									$(".node_drop img", nodeBox)
										.attr("src", KC3Meta.useitemIcon(battle.useitem))
										.on("error", function(){$(this).off("error").attr("src", "/assets/img/ui/map_drop.png");})
										.attr("title", [$(".node_drop img", nodeBox).attr("title"),
											KC3Meta.useItemName(battle.useitem)].compact().join(" + "));
								}

								if(curKc3Node.sortieSpecialCutins && curKc3Node.sortieSpecialCutins.hasTruthy()) {
									$(".node_id", nodeBox).addClass("special_cutin");
								}
								if(self.settings.evalYasen &&
									typeof battle.yasen.api_deck_id != "undefined" &&
									!(battleType & (BATTLE_NIGHT | BATTLE_NIGHT2DAY))){
									$(".node_id", nodeBox).addClass("day_to_night");
								}

								// Enemies
								$(".node_eformation img", nodeBox).attr("src", KC3Meta.formationIcon(curKc3Node.eformation) );
								$(".node_eformation", nodeBox).attr("title", KC3Meta.formationText(curKc3Node.eformation) );
								$.each(curKc3Node.eships.slice(0, 12), function(index, eship){
									if(eship > 0){
										const mainEscort = index >= 6 ? "escort" : "main";
										const eshipSelector = `.node_eship.${mainEscort}.node_eship_${index + 1}`;
										$(eshipSelector + " img", curNodeBox)
											.attr("src", KC3Meta.abyssIcon(eship))
											.attr("alt", eship)
											.click(shipClickFunc);
										$(eshipSelector, curNodeBox)
											.removeClass(KC3Meta.abyssShipBorderClass())
											.addClass(KC3Meta.abyssShipBorderClass(eship))
											.show()
											.addClass("hover")
											.attr("titlealt", "")
											.data("tooltipBuild", () => curKc3Node.buildEnemyStatsMessage(index))
											.lazyInitTooltip({ content: $.lazyTooltipContent });
										if(curKc3Node.debuffed && index === 0){
											//console.debug("Boss node " + curKc3Node.letter + " was debuffed", battle.sortie_id, curKc3Node);
											$(eshipSelector, curNodeBox).addClass("debuffed");
										}
									}
								});

								// Support Exped/LBAS triggered
								if(curKc3Node.supportFlag || curKc3Node.lbasFlag || curKc3Node.nightSupportFlag){
									$(".node_support img", nodeBox).attr("src", "../../assets/img/ui/support.png");
									if(
										(curKc3Node.supportFlag && battleData.api_support_info) ||
										(curKc3Node.nightSupportFlag && battleData.api_n_support_info)
									) {
										const supportInfo = battleData.api_support_info || battleData.api_n_support_info;
										const fleetId = (supportInfo.api_support_airatack||{}).api_deck_id
											|| (supportInfo.api_support_hourai||{}).api_deck_id || "?";
										$(".node_support .exped", nodeBox).text(fleetId);
										$(".node_support .exped", nodeBox).show();
									}
									$(".node_support .lbas", nodeBox).toggle(curKc3Node.lbasFlag);
									$(".node_support", curNodeBox)
										.attr("titlealt", "")
										.data("tooltipBuild", () => curKc3Node.buildSupportAttackMessage(curKc3Node, true))
										.lazyInitTooltip({ content: $.lazyTooltipContent });
								}else{
									$(".node_support img", nodeBox).attr("src", "../../assets/img/ui/support-x.png");
								}

								// Day Friendly Fleet aerial support triggered, or
								// Night battle Friendly Fleet support triggered
								if(battle.data.api_friendly_info || battle.yasen.api_friendly_info){
									$(".node_result", nodeBox).addClass("icon5");
									$(".node_friend img", nodeBox).attr("src", "../../assets/img/ui/friendly.png");
									$(".node_friend", nodeBox)
										.attr("titlealt", "")
										.data("tooltipBuild", () => {
											const messages = [];
											if(battle.data.api_friendly_kouku)
												messages.push(curKc3Node.buildFriendlyBattleMessage(battle.data, sortieTime, "kouku"));
											if(battle.yasen.api_friendly_battle)
												messages.push(curKc3Node.buildFriendlyBattleMessage(battle.yasen, sortieTime, "battle"));
											return messages.join("\n");
										})
										.lazyInitTooltip({ content: $.lazyTooltipContent });
								}else{
									$(".node_result", nodeBox).removeClass("icon5");
									$(".node_friend", nodeBox).hide();
								}

								// Smoke Screen indicator, daytime only for now
								if(curKc3Node.smokeType > 0){
									$(".node_smoke", nodeBox).show()
										.text(curKc3Node.smokeType)
										.attr("title", KC3Meta.term("BattleSmokeScreen").format(curKc3Node.smokeType));
								} else {
									$(".node_smoke", nodeBox).hide();
								}

								// Barrage Balloon indicator, daytime only for now
								if(!!battle.data.api_balloon_cell){
									const fleetStates = battle.fleetStates || [];
									// count equipped gears from node battle data, even sunk or retreated
									const friendBalloons = KC3Calc.countEnemyFleetBalloonShips((fleetStates[0] || {}).equip, (fleetStates[1] || {}).equip);
									const enemyBalloons = KC3Calc.countEnemyFleetBalloonShips(battle.data.api_eSlot, battle.data.api_eSlot_combined);
									const isDeployed = friendBalloons + enemyBalloons > 0;
									$(".node_balloon", nodeBox).show().attr("title", [
										KC3Meta.term("BattleBalloonNode"),
										(isDeployed ? "{0} vs {1}".format(friendBalloons, enemyBalloons) :"")
									].join("\n")).toggleClass("deployed", isDeployed);
								} else {
									$(".node_balloon", nodeBox).hide();
								}

								// Conditions
								$(".node_engage", nodeBox).text( curKc3Node.engagement[2] );
								$(".node_engage", nodeBox).addClass( curKc3Node.engagement[1] );
								$(".node_contact", nodeBox).text(curKc3Node.fcontact +" vs "+curKc3Node.econtact);

								// Day Battle only or Night to Day Battle data
								if((battleType & BATTLE_NIGHT) === 0){
									// No detection, aerial and LBAS combat if Night2Day battle not go into day
									// No detection for long range radar ambush node too, show wave mark instead
									if(curKc3Node.detection[0]){
										$(".node_detect", nodeBox).text( curKc3Node.detection[0] )
											.addClass( curKc3Node.detection[1] )
											.attr("title", curKc3Node.isLongRangeRaid ?
												KC3Meta.term("BattleKindLongRangeRaid") :
												"{0} vs {1}".format(curKc3Node.detection[0], curKc3Node.edetection[0])
											);
									}

									$(".node_airbattle", nodeBox).text( curKc3Node.airbattle[0] );
									$(".node_airbattle", nodeBox).addClass( curKc3Node.airbattle[1] );
									$(".node_airbattle", curNodeBox)
										.attr("titlealt", "")
										.data("tooltipBuild", () => curKc3Node.buildAirPowerMessage())
										.lazyInitTooltip({ content: $.lazyTooltipContent });

									["Fighters","Bombers"].forEach(function(planeType){
										["player","abyssal"].forEach(function(side,jndex){
											var nodeName = ".node_"+(planeType[0])+(side[0]=='p' ? 'F' : 'A');
											// Plane total counts
											$(nodeName+"T",nodeBox).text(curKc3Node["plane"+planeType][side][0]);
											// Plane losses
											if(curKc3Node["plane"+planeType][side][1] > 0)
												$(nodeName+"L",nodeBox).text("-"+curKc3Node["plane"+planeType][side][1]);
										});
									});
									$("span.node_BAL",nodeBox).toggleClass("aaci_loss", !!curKc3Node.antiAirFire && curKc3Node.antiAirFire.length > 0);
									$(".node_planes", nodeBox)
										.attr("titlealt", "")
										.data("tooltipBuild", () => curKc3Node.buildAirBattleLossMessage())
										.lazyInitTooltip({ content: $.lazyTooltipContent });
								}
								//console.debug(`${thisNode.sortie} ${thisNode.letter}`, thisNode);

								// Node EXP
								[["base","nodal"],["hq","hq"]].forEach(function(x){
									if(!!battle[x[0]+"EXP"]) {
										$(".node_exp."+x[1]+" span.value",nodeBox).text(battle[x[0]+"EXP"]);
									} else {
										$(".node_exp."+x[1],nodeBox).css("visibility",'hidden');
									}
								});

								// Add box to UI
								$(".sortie_nodes_inner", sortieBox).append( nodeBox );
							});

							// Filter and do whatever, such as dump API data with friend fleet
							if(typeof window.dumpBattleNode === "function")
								window.dumpBattleNode.call(self, battle, thisNode, sortie);
						});
						// The node details are collapsed by default,
						// build them when the N toggle opens the area
						addPendingBuild(sortieBox, "sortie_nodes", () => {
							nodeBuilders.forEach(buildNode => buildNode());
						});
					}

					// Hide unused node slots, keep only the recorded path
					$(".sortie_edges .sortie_edge", sortieBox).each(function(index){
						if(index >= edges.length){
							$(this).hide();
						}
					});

					// Use as many node columns as the row fits; 7 is the fallback minimum
					const edgesEl = $(".sortie_edges", sortieBox);
					const edgeEl = edgesEl[0];
					if(edgeEl){
						const styles = window.getComputedStyle(edgeEl);
						const nodeSize = parseFloat(styles.getPropertyValue("--event-node-size")) || 26;
						const nodeGap = parseFloat(styles.getPropertyValue("--event-node-gap")) || 2;
						const nodeCount = edges.length;
						const layoutEdges = function(avail){
							const fits = avail > 0 ? Math.floor((avail + nodeGap) / (nodeSize + nodeGap)) : nodeMaxCols(sortieBox);
							edgesEl.toggleClass("two_lines", nodeCount > fits);
						};
						layoutEdges(edgesEl.width());
						// The tab renders while #contentHtml is still hidden (width 0), so measure again once it is shown
						if(!edgesEl.width() && window.ResizeObserver){
							const observer = new window.ResizeObserver(function(entries){
								const width = entries[0].contentRect.width;
								if(width > 0){
									observer.disconnect();
									layoutEdges(width);
								}
							});
							observer.observe(edgeEl);
						}
					}

					var mstat = mapInfo.stat,
						sstat = $(".sortie_stat", sortieBox),
						kstat = ["now","max"];
					if(mstat && sstat.length) {
						var
							isHClear = mstat.onClear == sortie.id,
							isCtBomb = mstat.onError.indexOf(sortie.id) >= 0,
							stateKey = Object.keys(SORTIE_STRING).filter(function(statKey){
								return (mstat.onBoss[statKey] || []).indexOf(sortie.id) >= 0;
							}).shift();
						try {
							if(mstat.onBoss.hpdat[sortie.id]){
								mstat.onBoss.hpdat[sortie.id].forEach(function(v,i){
									$([".boss.",kstat[i],"hp"].join(''),sstat).text(v);
									// recorded info from idb instead of localStorage
									if (sortie.eventmap) {
										const prehp = sortie.eventmap.api_now_maphp || 0;
										const tothp = sortie.eventmap.api_max_maphp || 0;
										if (sortie.eventmap.api_gauge_type === 3 && sortie.eventmap.api_sub_value) {
											const delta = sortie.eventmap.api_sub_value;
											$(".subhp", sstat).text(`TP -${delta}`)
												.attr("title", `${prehp - delta} (/${tothp}) = ${prehp} - ${delta}`);
										} else if (sortie.eventmap.api_dmg_maphp) {
											const delta = sortie.eventmap.api_dmg_maphp;
											const bosshp = sortie.eventmap.api_bosshp;
											$(".subhp", sstat).text(`-${delta}`)
												.attr("title", `${prehp - delta} (/${tothp}) = ${prehp} - ${delta} (/${Object.nullishTo(bosshp, '?')})`);
										}
									}
								});
							}
							$(".sortie_end_clear",sstat)
								.attr('title', 'Clear')
								.css('visibility',isHClear ? 'visible' : '');
							$(".sortie_end_error",sstat)
								.attr('title', 'Catbomb')
								.css('visibility',isCtBomb ? 'visible' : '');
							$(".sortie_end_final",sstat)
								.attr('title',SORTIE_STRING[stateKey || 'faild'])
								.attr("src",
									["../../../../assets/img/ui/estat_boss",stateKey || 'fresh',".png"].join('')
								)
								.css('opacity',1 / (1 + !stateKey));
							if(finalNodeIndex > -1 && stateKey && stateKey !== "faild"){
								$(".sortie_edge_"+(finalNodeIndex+1), sortieBox).addClass("boss");
							}
						} catch (e) {
							throw e;
						}
					}
				}catch(e){ console.error("Sortie battle rendering exception", e); }
			});

			requestAnimationFrame(() => {
				// Batch toggles keep their state across page changes,
				// build the areas they keep open for the new boxes.
				$(".tab_"+tabCode+" .sortie_batch_toggles .sortie_toggle.active:not(.sortie_toggle_in)")
					.each(function(){
						const targetName = $(this).data("target");
						$(".tab_"+tabCode+" .sortie_list .sortie_box").each(function(){
							buildPendingTarget($(this), targetName);
						});
					});
				// Restore the expanded state for boxes kept open by batch toggles
				$(".tab_"+tabCode+" .sortie_list .sortie_box").each(function(){
					const box = $(this);
					const anyActive = box.find(".sortie_info .sortie_toggles .sortie_toggle.active:not(.sortie_toggle_in)").length > 0;
					box.toggleClass("expanded", anyActive);
					syncItemExpanded(box);
				});
				$(".tab_" + tabCode + " .sortie_list").createChildrenTooltips();
			});

		};
		
		function updateScrollItem(scrollVars, worldMap, itemWidth) {
			var le = 0,
				cr = scrollVars[worldMap + "_off"],
				re = scrollVars[worldMap + "_max"];
			if(cr === undefined || cr <= le)
				$(".tab_"+tabCode+" ."+worldMap+"_shift.left").addClass("disabled");
			else
				$(".tab_"+tabCode+" ."+worldMap+"_shift.left").removeClass("disabled");
			
			if(cr === undefined || cr >= re)
				$(".tab_"+tabCode+" ."+worldMap+"_shift.right").addClass("disabled");
			else
				$(".tab_"+tabCode+" ."+worldMap+"_shift.right").removeClass("disabled");
			
			$(".tab_"+tabCode+" ."+worldMap+"_list").css("margin-left",(cr * -itemWidth) + "px");
		}
		
		function updateMapHpInfo(self, sortieData) {
			const mapId = ["m", sortieData.world, sortieData.mapnum].join("");
			const mapData = self.maps[mapId] || {};
			if(sortieData.mapinfo){
				const maxKills = sortieData.mapinfo.api_required_defeat_count || mapData.killsRequired || KC3Meta.gauge(mapId.substr(1), mapData.gaugeNum);
				// keep defeat_count undefined after map cleared to hide replayer gauge
				if(!sortieData.mapinfo.api_cleared || sortieData.mapinfo.api_required_defeat_count){
					sortieData.defeat_count = sortieData.mapinfo.api_defeat_count || 0;
					sortieData.required_defeat_count = maxKills;
					// pass to replayer for the 2nd/3rd gauge of world 7
					sortieData.gauge_num = sortieData.mapinfo.api_gauge_num || 1;
					// tp gauge type of map 5-6
					sortieData.gauge_type = sortieData.mapinfo.api_gauge_type || 1;
				}
				console.debug("Map {0} boss gauge {3}: {1}/{2} kills".format(mapId,
					sortieData.defeat_count || (sortieData.mapinfo.api_cleared ? "post-cleared" : "?"),
					maxKills, sortieData.gauge_num || 1
				));
			} else if(sortieData.eventmap && sortieData.eventmap.api_gauge_type !== undefined) {
				sortieData.now_maphp = sortieData.eventmap.api_now_maphp;
				sortieData.max_maphp = sortieData.eventmap.api_max_maphp;
				console.debug("Map {0} boss gauge {3}: HP {1}/{2}"
					.format(mapId, sortieData.now_maphp, sortieData.max_maphp,
						sortieData.eventmap.api_gauge_type)
				);
			} else if(mapData.stat && mapData.stat.onBoss && mapData.stat.onBoss.hpdat){
				let hpObj = mapData.stat.onBoss.hpdat;
				let bossHpArr = hpObj[sortieData.id];
				if(Array.isArray(bossHpArr)){
					// Get boss HP on previous sortie
					let hpKeyArr = Object.keys(hpObj);
					let sortieKeyIdx = hpKeyArr.indexOf(String(sortieData.id));
					if(sortieKeyIdx > 0){
						let prevBossHpArr = hpObj[hpKeyArr[sortieKeyIdx - 1]];
						// Do not use previous HP if max changed
						if(bossHpArr[1] !== prevBossHpArr[1]){
							bossHpArr = [bossHpArr[1], bossHpArr[1]];
						} else {
							bossHpArr = prevBossHpArr;
						}
					}
				}
				if(Array.isArray(bossHpArr)){
					sortieData.now_maphp = bossHpArr[0];
					sortieData.max_maphp = bossHpArr[1];
					console.debug("Map {0} boss gauge: HP {1}/{2}"
						.format(mapId, bossHpArr[0], bossHpArr[1])
					);
				}
			}
		}
		
		/* EXPORT REPLAY IMAGE
		-------------------------------*/
		this.exportBattleImg = function(sortieId, e){
			if(this.exportingReplay) return false;
			this.exportingReplay = true;
			
			var self = this;
			
			$("body").css("opacity", "0.5");
			
			if(this.stegcover64===""){
				this.stegcover64 = $.ajax({
					async: false,
					url: "../../../../assets/img/stegcover.b64"
				}).responseText;
			}
			
			var withDataCover64 = this.stegcover64;
			
			var domImg = new Image();
			domImg.onload = function(){
				
				KC3Database.get_sortie_data(sortieId, function(sortieData) {
					if(sortieData.battles.length === 0) {
						self.exportingReplay = false;
						$("body").css("opacity", "1");
						return false;
					}
					
					updateMapHpInfo(self, sortieData);
					
					// RMB clicked
					if(e.which === 3) {
						if(e.altKey) {
							window.open("https://kc3kai.github.io/kancolle-replay/battleText.html#"
								+ JSON.stringify(sortieData), "_blank");
						} else {
							window.open("https://kc3kai.github.io/kancolle-replay/battleplayer.html#"
								+ encodeURIComponent(JSON.stringify(sortieData)), "_blank");
						}
						self.exportingReplay = false;
						$("body").css("opacity", "1");
						return true;
					} else if(e.altKey) {
						self.copyToClipboard(JSON.stringify(sortieData), () => {
							alert(KC3Meta.term("BattleReplayToClipboard"));
						});
						self.exportingReplay = false;
						$("body").css("opacity", "1");
						return true;
					} else if(e.ctrlKey || e.metaKey) {
						KCRDBSubmission.postData("replays", { data: sortieData },
							(xhr) => {
								self.exportingReplay = false;
								$("body").css("opacity", "1");
							},
							(data) => {
								console.debug("KCRDB returned data", data);
								const url = "https://kc3kai.github.io/kancolle-replay/?r=" + data.id;
								self.copyToClipboard(url, () => {
									alert(KC3Meta.term("BattleReplayToClipboard"));
								});
							},
							(xhr, statusText, httpError) => {
								let msg = httpError || [statusText, xhr.status].compact().join(" ") || "Error";
								const json = xhr.responseJSON;
								if(json) {
									msg = [[json.statusCode, json.error].join(" ")];
									if(Array.isArray(json.message)) msg = msg.concat(json.message); else msg.push(json.message);
									msg = msg.join("\n");
								}
								console.debug(["HTTP", statusText, xhr.status].join(" "), json);
								alert(msg);
							}
						);
						return true;
					}
					
					console.debug("Downloading reply", sortieId, ", data:", sortieData);
					// Clear properties duplicated or may not used by replayer for now
					delete sortieData.nodes;
					$.each(sortieData.battles, function(_, battle) {
						delete battle.hq;
						delete battle.enemyId;
						delete battle.airRaid;
						delete battle.shizunde;
					});
					
					var jsonData = JSON.stringify(sortieData);
					var scale = Math.ceil(Math.sqrt(jsonData.length / 30000));
					console.debug("Image scale", scale, "based on data size:", jsonData.length);
					
					var rcanvas = document.createElement("canvas");
					rcanvas.width = 400 * scale;
					rcanvas.height = 400 * scale;
					var rcontext = rcanvas.getContext("2d");
					rcontext.drawImage(domImg, 0, 0, 400, 400, 0, 0, 400 * scale, 400 * scale);

					rcontext.font = (26 * scale) + "pt Calibri";
					rcontext.fillStyle = '#ffffff';
					rcontext.fillText(sortieData.world+"-"+sortieData.mapnum, 20 * scale, 215 * scale);
					
					rcontext.font = (20 * scale) + "pt Calibri";
					rcontext.fillStyle = '#ffffff';
					rcontext.fillText(PlayerManager.hq.name, 100 * scale, 210 * scale);
					
					var fleetUsed = sortieData["fleet"+sortieData.fleetnum];
					if(sortieData.combined && sortieData.fleetnum == 1) {
						$.each(fleetUsed, function(shipIndex, ShipData) {
							var shipIconImage = $(".simg-"+ShipData.mst_id+" img")[0];
							rcontext.save();
							rcontext.beginPath();
							rcontext.arc((43 + (60 * shipIndex)) * scale, (25 + 227) * scale,25*scale,0,2*Math.PI);
							rcontext.closePath();
							rcontext.clip();
							rcontext.drawImage(shipIconImage, (shipIconImage.naturalWidth*0.17), 0, (shipIconImage.naturalWidth*0.67), shipIconImage.naturalHeight,
								(18 + (60 * shipIndex)) * scale, 227 * scale, 50 * scale, 50 * scale);
							rcontext.restore();
						});
						$.each(sortieData.fleet2, function(shipIndex, ShipData) {
							var shipIconImage = $(".simg-"+ShipData.mst_id+" img")[0];
							rcontext.save();
							rcontext.beginPath();
							rcontext.arc((63 + (60 * shipIndex)) * scale, (18 + 253) * scale,17*scale,0,2*Math.PI);
							rcontext.closePath();
							rcontext.clip();
							rcontext.drawImage(shipIconImage, (shipIconImage.naturalWidth*0.17), 0, (shipIconImage.naturalWidth*0.67), shipIconImage.naturalHeight,
								(45 + (60 * shipIndex)) * scale, 253 * scale, 35 * scale, 35 * scale);
							rcontext.restore();
						});
					} else {
						var shipImageSize = Math.min(55, 300 / fleetUsed.length);
						$.each(fleetUsed, function(shipIndex, ShipData) {
							var shipIconImage = $(".simg-"+ShipData.mst_id+" img")[0];
							rcontext.save();
							rcontext.beginPath();
							rcontext.arc(
								(shipImageSize + ((shipImageSize+10) * shipIndex)) * scale,
								(225 + (65-shipImageSize)/2 + (shipImageSize/2)) * scale,
								(shipImageSize/2) * scale,0,2*Math.PI
							);
							rcontext.closePath();
							rcontext.clip();
							rcontext.drawImage(
								shipIconImage, (shipIconImage.naturalWidth*0.17), 0, (shipIconImage.naturalWidth*0.67), shipIconImage.naturalHeight,
								((shipImageSize/2) + ((shipImageSize+10) * shipIndex)) * scale,
								(225 + (65-shipImageSize)/2) * scale, shipImageSize * scale, shipImageSize * scale
							);
							rcontext.restore();
						});
					}
					
					withDataCover64 = rcanvas.toDataURL("image/png");
					
					steg.encode(jsonData, withDataCover64, {
						success: function(newImg) {
							KC3ImageExport.writeToCanvas(newImg,
								{ width: 400 * scale, height: 400 * scale },
								function(error, canvas) {
								if (error) {
									self.endExport(error);
									return;
								}
								new KC3ImageExport(canvas, {
									filename: PlayerManager.hq.name + '_' + sortieId,
									format: 'png',
									subDir: 'replay',
									hideDownload: false,
								}).export(self.endExport.bind(self));
							});
						},
						error: function(e) {
							self.endExport(e);
							return false;
						}
					});
					
				}, function(e) {
					self.endExport(e);
					return false;
				});
				
			};
			domImg.src = this.stegcover64;
			
		};
		
		this.endExport = function(error, result) {
			if (error) {
				console.error("Generating replay data failed", error);
				alert(KC3Meta.term("BattleReplayGenReplayFailed"));
			} else if (result && result.filename) {
				// Show a response if hideDownload shelf bar is true
				//alert("Saved to {0}".format(result.filename));
			}
			this.exportingReplay = false;
			$("body").css("opacity", "1");
		};
		
		this.copyToClipboard = function(stringData, successCallback) {
			const copyHandler = function(e) {
				e.preventDefault();
				if(e.clipboardData) {
					e.clipboardData.setData("text/plain", stringData);
					if(typeof successCallback === "function") {
						successCallback.call(this, e);
					}
				} else {
					console.warn("Browser does not support Clipboard event");
				}
				return true;
			};
			document.addEventListener("copy", copyHandler);
			document.execCommand("copy");
			document.removeEventListener("copy", copyHandler);
		};
		
	};

	// The expanded areas of a sortie box are built on first expand,
	// their content is not needed while the area is collapsed.
	const addPendingBuild = function(sortieBox, targetName, build) {
		const builds = sortieBox.data("pendingBuilds") || {};
		builds[targetName] = build;
		sortieBox.data("pendingBuilds", builds);
	};

	const buildPendingTarget = function(sortieBox, targetName) {
		const builds = sortieBox.data("pendingBuilds");
		if(!builds || !builds[targetName]) {
			return;
		}
		const build = builds[targetName];
		delete builds[targetName];
		try {
			build();
		} catch(e) {
			console.error("Sortie content rendering exception", e);
		}
		sortieBox.createChildrenTooltips();
	};

	// Pack saved equipment ids into compact icon slots, ex slot included.
	KC3SortieLogs.equipSlots = function(equipIds) {
		return equipIds.reduce((slots, gearId) => {
			if (gearId > 0) {
				slots.push({ slot: slots.length + 1, gearId });
			}
			return slots;
		}, []);
	};

})();
