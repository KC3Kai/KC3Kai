(function(){
	"use strict";

	KC3StrategyTabs.ships = new KC3StrategyTab("ships");

	KC3StrategyTabs.ships.definition = {
		tabSelf: KC3StrategyTabs.ships,

		isLoading: false,
		shipCache:[],
		// Formatted settings to be stored into localStorage
		settings: {},
		// Default properties of sorters and views
		defaultSettings: {
			// default sorting method to Level
			currentSorters: [{name:"lv", reverse:false}],
			// default options of view
			equipMode: 0,
			multiKey: false,
			pageNo: false,
			scrollList: false,
			heartLockMode: 0,
			className: false,
			showTooltip: false,
			// a special filter for quick search by show name
			showNameFilter: "",
			// a special filter for quick limit ships by level range
			shipLevelFilter: ["", ""],
			// default values of filters are defined at `prepareFilters`
		},
		// All pre-defined filters instances
		newFilterRep: {},
		/**
		 * Layout of the filter cards. One entry per card, each with one or more
		 * columns of filter ids. Edit this table to move or reorder filters or
		 * cards, no HTML change is needed. The Ship Type card is separate and
		 * always stays last.
		 * @type {Array<{group: string, columns: Array<Array<string>>}>}
		 */
		filterLayout: [
			{
				group: "status",
				columns: [
					[
						"heartlock",
						"marriage",
						"sparkle",
						"fleet",
						"range",
						"speed",
					],
					[
						"remodel",
						"modernization",
						"hp_mod",
						"asw_mod",
						"hp_4n",
						"opatk",
					],
				],
			},
			{
				group: "equipment",
				columns: [
					[
						"equip",
						"daihatsu",
						"spgear",
						"exslot",
						"exspgear",
					],
				],
			},
			{
				group: "display",
				columns: [
					[
						"pages",
						"scroll",
						"lock",
						"class",
						"tooltip",
						"dupe",
					],
				],
			},
		],
		// All pre-defined sorters instances
		sorters: {},
		sorterDescCtrl: null,
		viewElements: {},
		tooltipLimiter: undefined,

		/* INIT
		Prepares static data needed
		---------------------------------*/
		init :function(){
			$.extend(true, this, this.defaultSettings);
			this.prepareSorters();
		},

		/* RELOAD
		Prepares latest ships data
		---------------------------------*/
		reload :function(){
			PlayerManager.loadFleets();
			PlayerManager.loadConsumables();
			KC3ShipManager.load();
			KC3GearManager.load();
			// Prepare necessary info from master data
			this.exslotGearsByType = {
				secGun: KC3Master.equip_exslot_ship(0, "type2", [4]),
				radar: KC3Master.equip_exslot_ship(0, "type3", [11]),
				depthCharge: KC3Master.equip_exslot_ship(0, "type2", [15]),
				landingCraft: KC3Master.equip_exslot_ship(0, "type2", [24, 46]),
			};
			// Cache pre-processed ship info
			this.shipCache = [];
			for(const key in KC3ShipManager.list){
				const shipData = KC3ShipManager.list[key];
				// Exclude ship(s) that not exist in master to avoid render error
				if(!KC3Master.ship(shipData.masterId)) {
					continue;
				}
				const preparedData = this.prepareShipData(shipData);
				this.shipCache.push(preparedData);
			}
		},

		/* LEAVE
		---------------------------------*/
		leave: function () {
			KC3QueueManager.cancelTooltips(this.tooltipLimiter);
			this.tooltipLimiter = undefined;
		},

		/* EXECUTE
		Places data onto the interface
		---------------------------------*/
		execute :function(){
			const self = this;

			// Binding click event starts
			$(".filters_label").on("click", function(){
				$(".filters .filters_main").slideToggle(300, function(){
					$(".filters_label .fold_button").toggleClass("glyph_minus", $(this).is(":visible"));
					$(".filters_label .fold_button").toggleClass("glyph_plus", !$(this).is(":visible"));
					if(self.scrollList){
						self.toggleTableScrollbar(true);
					}
				});
			});
			$(".fleet_stats_label").on("click", function(){
				$(".filters .fleet_stats").slideToggle(300, function(){
					$(".fleet_stats_label .fold_button").toggleClass("glyph_minus", $(this).is(":visible"));
					$(".fleet_stats_label .fold_button").toggleClass("glyph_plus", !$(this).is(":visible"));
					if(self.scrollList){
						self.toggleTableScrollbar(true);
					}
				});
			});
			$(".pages_yes").on("click", function(){
				if(!self.pageNo){
					self.pageNo = true;
					self.saveSettings();
				}
				self.refreshInputFilter();
			});
			$(".pages_no").on("click", function(){
				if(self.pageNo){
					self.pageNo = false;
					self.saveSettings();
				}
				self.refreshInputFilter();
			});
			$(".scroll_fix").on("click", function(){
				self.toggleTableScrollbar(true);
				if(!self.scrollList){
					self.scrollList = true;
					self.saveSettings();
				}
			});
			$(".scroll_none").on("click", function(){
				self.toggleTableScrollbar(false);
				if(self.scrollList){
					self.scrollList = false;
					self.saveSettings();
				}
				KC3StrategyTabs.reloadTab(undefined, false);
			});
			$(".lock_none").on("click", function(){
				$(".ship_list .ship_lock").hide();
				if(!!self.heartLockMode){
					self.heartLockMode = 0;
					self.saveSettings();
				}
			});
			$(".lock_yes").on("click", function(){
				if(self.heartLockMode !== 1){
					self.heartLockMode = 1;
					self.saveSettings();
				}
				KC3StrategyTabs.reloadTab(undefined, false);
			});
			$(".lock_no").on("click", function(){
				if(self.heartLockMode !== 2){
					self.heartLockMode = 2;
					self.saveSettings();
				}
				KC3StrategyTabs.reloadTab(undefined, false);
			});
			$(".class_yes").on("click", function(){
				if(!self.className){
					self.className = true;
					self.saveSettings();
				}
				KC3StrategyTabs.reloadTab(undefined, false);
			});
			$(".class_no").on("click", function(){
				if(self.className){
					self.className = false;
					self.saveSettings();
				}
				KC3StrategyTabs.reloadTab(undefined, false);
			});
			$(".tooltip_yes").on("click", function(){
				if(!self.showTooltip){
					self.showTooltip = true;
					self.saveSettings();
				}
				KC3StrategyTabs.reloadTab(undefined, false);
			});
			$(".tooltip_no").on("click", function(){
				if(self.showTooltip){
					self.showTooltip = false;
					self.saveSettings();
				}
				KC3StrategyTabs.reloadTab(undefined, false);
			});
			// instead of kanmusu list, guided to showcase page for exporting to aircalc
			$(".ship_export .export_to_kcweb").on("click", function() {
				KC3StrategyTabs.gotoTab("showcase");
			});
			// kancolle-calc.net has been discontinued since May 2026
			$(".ship_export .export_to_kanmusu_list").on("click", function() {
				// Export currently visible ships
				var selectedShips = self.shipCache.filter(function(x) {
					return self.executeFilters(x);
				});
				selectedShips.sort( function(a, b) {
					return RemodelDb.originOf(a.bid) - RemodelDb.originOf(b.bid) 
						|| b.ship.level - a.ship.level; 
				});

				var previousId = 0;
				var importString = ".2";
				// Format .2|shipId:shipLevel|shipId2:shipLevel2.remodel,shipLevel3|...
				for(var i = 0; i < selectedShips.length; i++) {
					var ship = selectedShips[i];
					var shipId = ship.bid;
					if(RemodelDb.originOf(shipId) === previousId)
						// Dupes are separated with ,
						importString += ",";
					else // While first ones are separated by |shipId
						importString += "|" + RemodelDb.originOf(shipId) + ":";
					importString += ship.ship.level;
					if(RemodelDb.remodelInfo(shipId) && ship.ship.level >= RemodelDb.remodelInfo(shipId).level) {
						var group = RemodelDb.remodelGroup(shipId);
						var remodelNumber = group.indexOf(shipId) + 1;
						if(remodelNumber < group.length) // Not necessary for last cyclic remodels
							importString += "." + remodelNumber;
					}
					previousId = RemodelDb.originOf(shipId);
				}

				// Customized base64 encoding: http://kancolle-calc.net/data/share.js
				var CODE = [ '0000', '0001', '0010', '0011', '0100', '0101', '0110', '0111',
					'1000', '1001', '1010', '1011', '1100', '1101' ];
				var BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-';

				var buff = '';
				var outputString = '';
				for (var j = 0; j < importString.length; j++) {
					var c = importString.charAt(j);
					var pos;
					if (c == ',') {
						pos = 10;
					} else if (c == '|') {
						pos = 11;
					} else if (c == '.') {
						pos = 12;
					} else if (c == ':') {
						pos = 13;
					} else {
						pos = parseInt(c);
					}
					buff += CODE[pos];
					if (buff.length >= 6) {
						var seg = buff.slice(0, 6);
						outputString += BASE64.charAt(parseInt(seg, 2));
						buff = buff.slice(6);
					}
				}
				if (buff.length > 0) {
					while (buff.length < 6) {
						buff += '1';
					}
					outputString += BASE64.charAt(parseInt(buff, 2));
				}
				
				window.open("http://kancolle-calc.net/kanmusu_list.html?data=" + outputString);
			});
			$(".ship_export .export_to_kancepts").on("click", function() {
				window.open("https://javran.github.io/kancepts/?sl=" + 
					self.shipCache.filter(x => x.locked).map(function(x) {
						return (x.ship.level > 99 ? "r" : "") + x.bid;
					}).join(","));
			});
			$(".control_buttons .reset_default").on("click", function(){
				delete self.currentSorters;
				$.extend(true, self, self.defaultSettings);
				delete localStorage.srShiplist;
				KC3StrategyTabs.reloadTab(undefined, true);
			});
			$(".filters .filter_group_reset").on("click", function(e){
				e.stopPropagation();
				self.resetFilterGroup($(this).closest(".filter_card").data("group"));
			});
			// Keep the selected look in sync for the plain display toggles
			$(".filter_card[data-group='display'] .filter_row:not([data-filter='dupe'])")
				.on("click", ".hover", function(){
					$(this).siblings(".hover").removeClass("on");
					$(this).addClass("on");
				});
			$(".control_buttons .show_hidden_columns").on("click", function(){
				$(".page_padding").toggleClass("more_columns");
				const hiddenColumns = $(".factory .ship_item .ship_field.hidden"),
					totalWidth = (hiddenColumns.width() + 1) * hiddenColumns.length;
				self.setStyleVar("--hiddenColumnsWidth", totalWidth + "px");
			});
			// Auto show hidden columns if page width wide enough
			if($("#wrapper").width() >= 1200) {
				$(".control_buttons .show_hidden_columns").trigger("click");
			}
			// Binding click event ends

			// Update ship stats header icon set
			$(".tab_ships .ship_header .ship_stat:not(.not_stat) img").each((_, img) => {
				$(img).attr("src", KC3Meta.statIcon($(img).parent().data("type")));
			});
			$(".ship_tooltip .stat_icon img").each((_, img) => {
				$(img).attr("src", KC3Meta.statIcon($(img).parent().data("stat")));
			});
			
			// Add gear name/type tooltip for shorten filter names
			$(".massSelect [type2id]").each((_, elm) => {
				$(elm).attr("title", KC3Meta.gearTypeName(2, $(elm).attr("type2id")));
			});
			$(".massSelect [type3id]").each((_, elm) => {
				$(elm).attr("title", KC3Meta.gearTypeName(3, $(elm).attr("type3id")));
			});
			$(".massSelect [gearid]").each((_, elm) => {
				const ids = $(elm).attr("gearid");
				$(elm).attr("title", ids.substr(0, 1) === "{" ?
					(this.exslotGearsByType[ids.slice(1, -1)] || []).map(id => KC3Meta.gearNameById(id)).join(", ") :
					ids.substr(0, 1) === "[" ?
					JSON.parse(ids).map(id => KC3Meta.gearNameById(id)).join(", ") :
					KC3Meta.gearNameById(parseInt(ids)) + (ids.substr(-1) === "." ? "..." : "")
				);
			});

			// Add filter elements of ship types before `prepareFilters` executed
			$.each(KC3Meta.sortedStypes(), (idx, stype) => {
				// stype 12, 15 not used by shipgirl, marked as order 999
				// stype 1 is used from 2017-05-02
				if(stype.id && stype.order < 999){
					const cElm = $(".tab_ships .factory .ship_filter_type").clone()
						.appendTo(".tab_ships .filters .ship_types");
					cElm.data("id", stype.id);
					$(".filter_name", cElm).text(stype.name);
				}
			});

			// Cap at 11 columns on wide screens; narrower screens use every column that fits.
			const $typeGrid = $(".tab_ships .filters .ship_types");
			const typeCount = $typeGrid.children().length;
			if (typeCount) {
				const typeCols = Math.min(typeCount, 11);
				$typeGrid.css("max-width",
					(typeCols * 80 + (typeCols - 1) * 4) + "px");
			}

			// Update multi sorter elements
			const multiKeyCtrl = $( ".advanced_sorter .adv_sorter" );
			const updateSorterControl = function() {
				$(".filter_check", multiKeyCtrl).toggle( self.multiKey );
				self.sorterDescCtrl.toggle(self.multiKey);
			};
			multiKeyCtrl.on("click", function() {
				self.multiKey = ! self.multiKey;

				updateSorterControl();

				if (! self.multiKey) {
					const needUpdate = self.cutCurrentSorter();
					if (needUpdate)
						self.refreshTable();
				}
			});

			this.loadSettings();
			this.sorterDescCtrl = $(".advanced_sorter .sorter_desc");
			this.updateSorterDescription();
			updateSorterControl();
			this.buildFilterGroups();
			this.prepareFilters();
			this.shipList = $(".tab_ships .ship_list");
			this.showFilters();

			// Ship show name quick filter
			$(".show_name_filter .name_criteria").on("keyup", () => {
				this.refreshInputFilter();
			}).on("focus", () => {
				$(".show_name_filter .name_criteria").select();
			}).val(this.showNameFilter);

			// Ship level range quick filter
			const lvStartInput = $(".ship_level_filter .level_start_input");
			const lvEndInput = $(".ship_level_filter .level_end_input");
			const validateLevelString = (str) => {
				const v = Number(str);
				return str === "" || (
					!isNaN(v) && Number.isInteger(v) && v > 0 && v <= KC3Ship.getMaxLevel()
				);
			};
			lvStartInput.on("keyup", () => {
				const isValid = validateLevelString(lvStartInput.val());
				lvStartInput.toggleClass("error", !isValid);
				if(isValid) this.refreshInputFilter();
			}).on("focus", () => {
				lvStartInput.select();
			}).val(this.shipLevelFilter[0]);
			lvEndInput.on("keyup", () => {
				const isValid = validateLevelString(lvEndInput.val());
				lvEndInput.toggleClass("error", !isValid);
				if(isValid) this.refreshInputFilter();
			}).on("focus", () => {
				lvEndInput.select();
			}).val(this.shipLevelFilter[1]);
		},

		refreshInputFilter: function() {
			const self = this;
			let hiddenShips = 0;

			const newNameCriteria = $(".show_name_filter .name_criteria").val();
			const levelStartCriteria = $(".ship_level_filter .level_start_input").val();
			const levelEndCriteria = $(".ship_level_filter .level_end_input").val();
			if (newNameCriteria.length || levelStartCriteria.length || levelEndCriteria.length) {
				let nameToSearch = newNameCriteria,
					isValidRegex = false;
				if (newNameCriteria.length) {
					try {
						nameToSearch = new RegExp(newNameCriteria, 'iu');
						isValidRegex = true;
					} catch (e) {
						// Ignore regexp syntax error, will fall-back to substring matching
						isValidRegex = false;
					}
					$(".show_name_filter .name_criteria").toggleClass("error", !isValidRegex);
				}
				$(".ship_list .ship_item").each(function() {
					const shipNameElm = $(".ship_name", this);
					// also search for JP name and kana yomi and romaji (useful for JP users)
					const shipName = (self.className ?
							shipNameElm.data("full-name") :
							shipNameElm.data("ship-name")),
						shipNameJp = (shipNameElm.data("jpname") || ""),
						shipNameKana = (shipNameElm.data("jpname-kana") || ""),
						shipNameRomaji = (shipNameElm.data("jpname-romaji") || "");
					const shipLevel = Number($(".ship_lv", this).data("level"));
					const isHiddenByName = newNameCriteria.length &&
						![shipName, shipNameJp, shipNameKana, shipNameRomaji]
							.some(v => isValidRegex ? nameToSearch.test(v) : v.includes(nameToSearch));
					// function `inside` will treat invalid number (like "") as -/+Infinity,
					// and it will auto swap min and max values if min > max
					const isHiddenByLevel = !shipLevel.inside(levelStartCriteria, levelEndCriteria);
					const isToHide = isHiddenByName || isHiddenByLevel;
					hiddenShips += isToHide & 1;
					$(this).toggleClass("hidden_by_name", isToHide);
				});
			} else {
				$(".ship_list .ship_item").removeClass("hidden_by_name");
				$(".show_name_filter .name_criteria").removeClass("error");
			}

			$(".ingame_page").remove();

			let visibleShips = 0;
			let [sumLevel, sumExp] = [0, 0];

			$(".ship_list .ship_item").each(function () {
				if (!$(this).hasClass("hidden_by_name")) {
					$(this).removeClass("odd even").addClass(visibleShips % 2 ? "even" : "odd");
					if (visibleShips % 10 === 0) {
						$("<div>")
							.addClass("ingame_page")
							.html(KC3Meta.term("ShipListPageNoPattern").format(Math.ceil((visibleShips + 1) / 10)))
							.insertBefore(this)
							.toggle(self.pageNo);
					}
					visibleShips++;

					// Calculate statistic
					const id = Number($('.ship_id', $(this)).text());
					const ship = KC3ShipManager.get(id);
					if (ship.rosterId) {
						sumLevel += ship.level;
						sumExp += ship.exp[0];
					}
				}
			});

			// Update statistic
			const localeOptions = {
				minimumFractionDigits: 1,
				maximumFractionDigits: 1
			};
			const getSumDisplay = n => n.toLocaleString();
			const getAvarageDisplay = n => visibleShips ? (n / visibleShips).toLocaleString(undefined, localeOptions) : 0;
			// $(".fleet_stats_label .sum_ships").text(visibleShips);
			$(".fleet_stats .sum_level").text(getSumDisplay(sumLevel));
			$(".fleet_stats .average_level").text(getAvarageDisplay(sumLevel));
			$(".fleet_stats .sum_exp").text(getSumDisplay(sumExp));
			$(".fleet_stats .average_exp").text(getAvarageDisplay(sumExp));

			// update listed ship counter
			// have to take filtered list by data into account since hidden rows are still in list
			const filteredBefore = $(".ship_count .count_value .listed").data("filtered") || 0;
			$(".ship_count .count_value .listed").text(filteredBefore - hiddenShips);

			// save criteria values to settings
			let toUpdateSettings = false;
			if (this.showNameFilter !== newNameCriteria) {
				this.showNameFilter = newNameCriteria;
				toUpdateSettings = true;
			}
			if (this.shipLevelFilter[0] !== levelStartCriteria) {
				this.shipLevelFilter[0] = levelStartCriteria;
				toUpdateSettings = true;
			}
			if (this.shipLevelFilter[1] !== levelEndCriteria) {
				this.shipLevelFilter[1] = levelEndCriteria;
				toUpdateSettings = true;
			}
			if (toUpdateSettings) {
				this.saveSettings();
			}
			return hiddenShips;
		},
		
		getLastCurrentSorter: function() {
			return this.currentSorters[this.currentSorters.length-1];
		},

		reverseLastCurrentSorter: function() {
			const sorter = this.getLastCurrentSorter();
			sorter.reverse = ! sorter.reverse;
			this.updateSorterDescription();
		},

		// try pushing a new sorter to existing list
		// if the sorter already exists, the its "reverse"
		// value will be flipped.
		pushToCurrentSorters: function(name) {
			let found = false;
			for (let i = 0; !found && i < this.currentSorters.length; ++i) {
				const sorterInfo = this.currentSorters[i];
				if (name === sorterInfo.name) {
					found = true;
					sorterInfo.reverse = ! sorterInfo.reverse;
				}
			}

			if (!found) {
				this.currentSorters.push({
					name: name,
					reverse: false
				});
			}

			this.updateSorterDescription();
		},

		// remove all sorters except the first one
		// returning true means visible ship list needs to be updated.
		cutCurrentSorter: function() {
			if (this.currentSorters.length > 1) {
				this.currentSorters = [ this.currentSorters[0] ];
				this.updateSorterDescription();
				return true;
			}
			return false;
		},

		setCurrentSorter: function(name) {
			const sorter = this.sorters[name];
			console.assert(sorter, "sorter should have been registered");
			this.currentSorters = [ {name: sorter.name, reverse:false} ];
			this.updateSorterDescription();
		},

		updateSorterDescription: function() {
			const self = this;
			const desc = this.currentSorters
				.map(function(sorterInfo) {
					const sorter = self.sorters[sorterInfo.name];
					return sorterInfo.reverse
						? sorter.desc + KC3Meta.term("ShipListSortDescend")
						: sorter.desc + KC3Meta.term("ShipListSortAscend");
				})
				.join(" > ");

			this.sorterDescCtrl.text( desc );
		},

		// create comparator based on current list sorters
		makeComparator: function() {
			function reversed(comparator) {
				return function(l, r) {
					return -comparator(l, r);
				};
			}
			function compose(prevComparator, nextComparator) {
				return function(l, r) {
					return prevComparator(l, r) || nextComparator(l, r);
				};
			}
			const mergedSorters = this.currentSorters.slice(0);
			// Append sortno as default sorter to keep order stable if not used yet
			if(this.currentSorters.every(si => si.name !== "sortno")){
				const lastSorterReverse = this.getLastCurrentSorter().reverse;
				mergedSorters.push({
					name: "sortno",
					reverse: lastSorterReverse
				});
			}
			// To simulate phase 1 in-game behavior: if 1st sorter is stype,
			// reverse sortno and add descending level if necessary.
			// (no longer reverse for phase 2 `api_sort_id`)
			// For phase 2, also add descending level if 1st sorter is sortno
			if(["type", "sortno"].includes(this.currentSorters[0].name)){
				if(this.currentSorters.every(si => si.name !== "lv")){
					mergedSorters.push({
						name: "lv",
						reverse: false
					});
				}
			}
			// For duplicated ships, final sorter if roster ID not used
			if(this.currentSorters.every(si => si.name !== "id")){
				mergedSorters.push({
					name: "id",
					reverse: false
				});
			}
			return mergedSorters
				.map( sorterInfo => {
					const sorter = this.sorters[sorterInfo.name];
					return sorterInfo.reverse
						? reversed(sorter.comparator)
						: sorter.comparator;
				})
				.reduce( compose );
		},

		// prepares necessary info.
		// also stores those that doesn't need to be recomputed overtime.
		prepareShipData: function(ship) {
			const ThisShip = ship;
			const MasterShip = ThisShip.master();
			const marriageConserve = (cost) => (
				ThisShip.level >= 100 && cost > 1 ? Math.floor(cost * 0.85) : cost
			);
			const cached = {
				id: ThisShip.rosterId,
				bid : ThisShip.masterId,
				stype: MasterShip.api_stype,
				isCve: ThisShip.isEscortLightCarrier(),
				ctype: MasterShip.api_ctype,
				sortno: MasterShip.api_sort_id,
				name: ThisShip.name(),
				jpName: MasterShip.api_name,
				jpNameKana: MasterShip.api_yomi,
				jpNameRomaji: wanakana.toRomaji(MasterShip.api_yomi),
				className: KC3Meta.ctypeName(MasterShip.api_ctype),
				fullName: KC3Meta.term("ShipListFullNamePattern")
					.format(KC3Meta.ctypeName(MasterShip.api_ctype), ThisShip.name()),
				level: ThisShip.level,
				levelClass: ThisShip.levelClass(),
				isMarried: ThisShip.level >= 100,
				morale: ThisShip.morale,
				equip: ThisShip.items,
				locked: ThisShip.lock,
				ribbon: ThisShip.ribbonType(),
				spEffects: ThisShip.statsSp(),

				hp: [ThisShip.hp[1], ThisShip.maxHp(true), MasterShip.api_taik[0] , ThisShip.maxHp(false) ],
				fp: [MasterShip.api_houg[1], MasterShip.api_houg[0] + ThisShip.mod[0], ThisShip.fp[0] ],
				tp: [MasterShip.api_raig[1], MasterShip.api_raig[0] + ThisShip.mod[1], ThisShip.tp[0] ],
				yasen: [
					MasterShip.api_houg[1] + MasterShip.api_raig[1],
					MasterShip.api_houg[0] + ThisShip.mod[0] + MasterShip.api_raig[0] + ThisShip.mod[1],
					ThisShip.fp[0] + ThisShip.tp[0]
				],
				aa: [MasterShip.api_tyku[1], MasterShip.api_tyku[0]+ThisShip.mod[2], ThisShip.aa[0] ],
				ar: [MasterShip.api_souk[1], MasterShip.api_souk[0]+ThisShip.mod[3], ThisShip.ar[0] ],
				as: [ThisShip.nakedAsw(), ThisShip.maxAswMod(), ThisShip.nakedAsw() - ThisShip.mod[6], ThisShip.as[0] ],
				ev: [this.getDerivedStatNaked("houk", ThisShip.ev[0], ThisShip), ThisShip.ev[0] ],
				ls: [this.getDerivedStatNaked("saku", ThisShip.ls[0], ThisShip), ThisShip.ls[0] ],
				lk: [ThisShip.lk[0], ThisShip.lk[1], MasterShip.api_luck[0]],
				fuel: [MasterShip.api_fuel_max, ThisShip.fuel, marriageConserve(MasterShip.api_fuel_max - ThisShip.fuel)],
				ammo: [MasterShip.api_bull_max, ThisShip.ammo, marriageConserve(MasterShip.api_bull_max - ThisShip.ammo)],
				cost: marriageConserve(MasterShip.api_fuel_max) + marriageConserve(MasterShip.api_bull_max),
				sp: ThisShip.speed,
				isp: MasterShip.api_soku,
				range: ThisShip.range,
				irange: MasterShip.api_leng,
				slots: ThisShip.slots,
				maxSlots: ThisShip.slotsMax || MasterShip.api_maxeq,
				mstSlots: MasterShip.api_maxeq,
				exSlot: ThisShip.ex_item,
				slotNum: ThisShip.slotnum,
				carry: ThisShip.carrySlots(),
				fleet: ThisShip.onFleet(),
				ship: ThisShip,
				master: MasterShip,
				// Check whether remodel is max
				remodel: RemodelDb.isFinalForm(ship.masterId),
				canOTorp: ThisShip.canDoOpeningTorpedo(),
				canOAsw: ThisShip.canDoOASW(),
				canEquipDaihatsu: ThisShip.canEquipDaihatsu(),
				canEquipTank: ThisShip.canEquipTank(),
				canEquipFCF: ThisShip.canEquipFCF(),
				canEquipSPF: ThisShip.canEquip(45),
				canEquipSPB: ThisShip.canEquip(11),
				canEquipLFB: ThisShip.canEquip(41),
				canEquipBulge: ThisShip.canEquip(27, 268) || ThisShip.canEquip(28),
				canEquipMinisub: ThisShip.canEquip(22),
				canExslotEquipSecGun: ThisShip.exslotCanEquip(this.exslotGearsByType.secGun),
				canExslotEquipRadar: ThisShip.exslotCanEquip(this.exslotGearsByType.radar),
				canExslotEquipDcharge: ThisShip.exslotCanEquip(this.exslotGearsByType.depthCharge),
				canExslotEquipLanding: ThisShip.exslotCanEquip(this.exslotGearsByType.landingCraft),
				// Some minor pieces of ex-slot capable items:
				canExslotEquipEtsFcf: ThisShip.exslotCanEquip([413]),
				canExslotEquipBoiler: ThisShip.exslotCanEquip([34, 87]),
				//canExslotEquipSubTower: ThisShip.exslotCanEquip([519]),
				// To reduce some calcs for speed since these are equippable for specific ship types
				/*
				canExslotEquipT3Shell: ThisShip.exslotCanEquip([35, 317, 483]),
				canExslotEquipSubStern: ThisShip.exslotCanEquip([442, 443]),
				canExslotEquipSubRadar: ThisShip.exslotCanEquip([210, 211, 384, 458]),
				canExslotEquipSdp: ThisShip.exslotCanEquip([477, 478]),
				*/
				canExslotEquipSpec: KC3Master.equip_exslot_ship(ThisShip.masterId)
					// Ignore exslot equippable specified by general equip types or ship types
					.filter(id => KC3Master.equip_on(id).exslotIncludes.includes(ThisShip.masterId)).length > 0,
			};
			const ThisShipData = cached;
			// Check whether modernization is max
			if( ThisShipData.fp[0] == ThisShipData.fp[1]
				&& ThisShipData.tp[0] == ThisShipData.tp[1]
				&& ThisShipData.aa[0] == ThisShipData.aa[1]
				&& ThisShipData.ar[0] == ThisShipData.ar[1]
			  )
				ThisShipData.statmax = 1;
			else
				ThisShipData.statmax = 0;
			// Check whether exists special modernization of hp/luck/asw, or expanded hangar
			if( ThisShip.slotsMax
				|| ThisShipData.hp[0] > ThisShipData.hp[3]
				|| ThisShipData.lk[0] > ThisShipData.lk[2]
				|| ThisShipData.as[0] > ThisShipData.as[2]
			  )
				ThisShipData.statspmod = 1;
			else
				ThisShipData.statspmod = 0;
			return cached;
		},

		// default UI actions for options that are mutually exclusive
		// NOTE: this function is supposed to be a shared callback function
		// and should not be called directly.
		_mutualExclusiveOnToggle: function(selectedInd,optionRep,initializing) {
			// mutual exclusive options use just value indices
			// as the option value
			const oldVal = optionRep.curValue;
			if (oldVal === selectedInd)
				return;
			// first update value
			optionRep.curValue = selectedInd;
			// then update UI accordingly
			$.each(optionRep.options, function(thisInd, optionObj) {
				optionObj.view.toggleClass('on', thisInd === selectedInd);
			});
			// only trigger update when it's not the first time
			// first time we just need to give it a initial value (default value)
			// and then update UI.
			if (!initializing)
				this.refreshTable();
		},

		// findView given filter's name and this option
		// NOTE: this function is supposed to be a shared callback function
		// and should not be called directly.
		_commonFindView: function(filterName, option) {
			return $(".tab_ships .filters .massSelect"
					 +" ." + filterName
					 + "_" + option);
		},

		/*
		   defineShipFilter defines a filter that has UI controls.
		   see comments on each arguments for detail.
		 */
		defineShipFilter: function(
			// a string name for this filter
			filterName,
			// ship filters can hold a piece of value
			// which represents its state.
			// (e.g. true / false for keeping track of whether
			//  this filter is enabled or disable)
			defValue,
			// an array of arbitrary values, each of the option should
			// correspond to a toggle / control on UI
			options,
			// a callback function testShip(curVal,ship)
			// that does the actual filtering:
			// returning a falsy value means
			// the ship should be filtered out from the list.
			// curVal is the current state of the filter.
			testShip,
			// findView(filterName,option) should return
			// a jQuery object that represents the UI control specified by
			// "filterName" and "option", where "option" is one value from "options"
			// note that the length of the jquery object has to be exactly one,
			// otherwise you'll see assertion failures in the console.
			findView,
			// onToggle(newVal,optionRep,initializing) that triggers either when initializing
			// or when user has changed something on UI.
			// optionRep is the runtime representation of this filter:
			// * optionRep.curValue represents the current value
			//   held by this filter, when initializing, this value is set to "null".
			// * optionRep.options is the runtime representation of
			//   all options you have passed to this function.
			//   for all valid options indices ind
			//   * optionRep.options[ind].name is set to options[ind]
			//   * optionRep.options[ind].view is set to the jQuery object returned
			//     by your "findView".
			// * initializing: newly added to help indicate whether we are initializing
			// your onToggle is responsible for 2 things:
			// * when initalizing a filter, "optionRep.curValue" is set to "null",
			//   in this case "newVal" is "defValue" you passed to this function,
			//   you should do something like "optionRep.curValue = newVal"
			//   to complete initializing filter state. and update UI accordingly
			//   (but avoid refreshing ship list, since we are just initalizing)
			// * when user does something on UI, your onToggle function will be triggered.
			//   in this case "newVal" is set to an index of "options" to indicate
			//   which option triggers this function. in this case you are responsible
			//   for updating "optionRep.curValue" accordingly, updating UI to reflect the change
			//   and finally refresh ship list to execute all filters.
			onToggle) {
			const self = this;
			// as most filters are groups of mutually exclusive controls
			// it makes sense setting them as defaults
			if (! findView)
				findView = this._commonFindView;
			if (! onToggle)
				onToggle = this._mutualExclusiveOnToggle;

			const newOptions = [];
			$.each(options, function(ind, optionName) {
				const thisOption = {};
				const view = findView(filterName,optionName);
				thisOption.name = optionName;
				thisOption.view = view;
				thisOption.view.on('click', function(e) {
					const curRep = self.newFilterRep[filterName];
					const selectedInd = ind;
					curRep.onToggle.call(self,selectedInd,curRep,false,e);
				});
				console.assert(
					thisOption.view.length === 1,
					"expecting exactly one result of findView on "
						+ filterName  + "," + optionName,
					"but " + thisOption.view.length + " found");
				newOptions.push( thisOption );
			});

			const optionRep = {
				curValue: null,
				options: newOptions,
				onToggle: onToggle,
				testShip: function (ship) {
					return testShip(optionRep.curValue,ship);
				}
			};

			this.newFilterRep[filterName] = optionRep;
			optionRep.onToggle.call(self,defValue,optionRep,true);
		},

		/* Build the filter cards from filterLayout.
		Each card has one or more columns, built from the config. */
		buildFilterGroups: function() {
			const $mass = $(".tab_ships .filters .massSelect");
			const $rows = $mass.find(".filter_row");
			$rows.each(function() {
				$(this).data("group", $(this).closest(".filter_card").data("group"));
			});
			// detach keeps the click handlers bound to the options
			$rows.detach();
			this.filterLayout.forEach(group => {
				const $card = $mass.find(".filter_card[data-group='" + group.group + "']");
				const $columns = $card.find(".filter_columns").empty();
				group.columns.forEach(column => {
					const $col = $("<div/>").addClass("filter_column").appendTo($columns);
					column.forEach(filterName => {
						$col.append($rows.filter("[data-filter='" + filterName + "']"));
					});
				});
			});
			// Append any row missing from the layout to its original card,
			// so a wrong id never hides a filter.
			$rows.each(function() {
				const $row = $(this);
				if (!$row.parent().is(".filter_column")) {
					$mass.find(".filter_card[data-group='" + $row.data("group") + "'] .filter_columns")
						.append($row);
				}
			});
			// Apply the card order from the layout; Ship Type stays last.
			this.filterLayout.forEach(group => {
				$mass.append($mass.find(".filter_card[data-group='" + group.group + "']"));
			});
			$mass.append($mass.find(".filter_card.typecard"));
		},

		/* Reset every filter of one card to its default value. */
		resetFilterGroup: function(groupName) {
			const group = this.filterLayout.find(g => g.group === groupName);
			if (!group) return;
			[].concat.apply([], group.columns).forEach(filterName => {
				const rep = this.newFilterRep[filterName];
				if (rep) {
					// every filter of the groups defaults to its first option
					rep.curValue = 0;
					return;
				}
				switch (filterName) {
					case "equip":
						this.equipMode = this.defaultSettings.equipMode;
						break;
					case "pages":
						this.pageNo = this.defaultSettings.pageNo;
						break;
					case "scroll":
						this.scrollList = this.defaultSettings.scrollList;
						break;
					case "lock":
						this.heartLockMode = this.defaultSettings.heartLockMode;
						break;
					case "class":
						this.className = this.defaultSettings.className;
						break;
					case "tooltip":
						this.showTooltip = this.defaultSettings.showTooltip;
						break;
				}
			});
			this.saveSettings();
			KC3StrategyTabs.reloadTab(undefined, false);
		},

		/* Mark the selected option of the plain display toggles. */
		refreshDisplayChoices: function() {
			const $filters = $(".tab_ships .filters");
			$filters.find(".pages_yes").toggleClass("on", !!this.pageNo);
			$filters.find(".pages_no").toggleClass("on", !this.pageNo);
			$filters.find(".scroll_fix").toggleClass("on", !!this.scrollList);
			$filters.find(".scroll_none").toggleClass("on", !this.scrollList);
			$filters.find(".lock_none").toggleClass("on", this.heartLockMode === 0);
			$filters.find(".lock_yes").toggleClass("on", this.heartLockMode === 1);
			$filters.find(".lock_no").toggleClass("on", this.heartLockMode === 2);
			$filters.find(".class_yes").toggleClass("on", !!this.className);
			$filters.find(".class_no").toggleClass("on", !this.className);
			$filters.find(".tooltip_yes").toggleClass("on", !!this.showTooltip);
			$filters.find(".tooltip_no").toggleClass("on", !this.showTooltip);
		},

		prepareFilters: function() {
			const self = this;
			const savedFilterValues = this.settings.filters || {};
			self.defineShipFilter(
				"marriage",
				savedFilterValues.marriage || 0,
				[ "in","on","ex" ],
				function(curVal, ship) {
					return (curVal === 0)
						|| (curVal === 1 && ship.isMarried)
						|| (curVal === 2 && !ship.isMarried);
				});

			self.defineShipFilter(
				"remodel",
				savedFilterValues.remodel || 0,
				["all","max","nomax"],
				function(curVal, ship) {
					return (curVal === 0)
						|| (curVal === 1 && ship.remodel)
						|| (curVal === 2 && !ship.remodel);
				});

			self.defineShipFilter(
				"modernization",
				savedFilterValues.modernization || 0,
				["all","max","nomax", "extra"],
				function(curVal, ship) {
					return (curVal === 0)
						|| (curVal === 1 && ship.statmax)
						|| (curVal === 2 && !ship.statmax)
						|| (curVal === 3 && ship.statspmod);
				});

			self.defineShipFilter(
				"heartlock",
				savedFilterValues.heartlock || 0,
				["all","yes","no"],
				function(curVal, ship) {
					return (curVal === 0)
						|| (curVal === 1 && ship.locked === 1)
						|| (curVal === 2 && ship.locked === 0);
				});

			self.defineShipFilter(
				"speed",
				savedFilterValues.speed || 0,
				["all","slow","fast","faster","fastest"],
				function(curVal,ship) {
					const spd = [ship.isp, ship.sp][self.equipMode];
					return (curVal === 0)
						|| (curVal === 1 && spd > 0   && spd < 10)
						|| (curVal === 2 && spd >= 10 && spd < 15)
						|| (curVal === 3 && spd >= 15 && spd < 20)
						|| (curVal === 4 && spd >= 20);
				});

			self.defineShipFilter(
				"fleet",
				savedFilterValues.fleet || 0,
				["all", "yes","no"],
				function(curVal,ship) {
					return (curVal === 0)
						|| (curVal === 1 && ship.fleet)
						|| (curVal === 2 && !ship.fleet);
				});

			self.defineShipFilter(
				"hp_4n",
				savedFilterValues.hp_4n || 0,
				["all", "n0", "n1", "n2", "n3"],
				function(curVal, ship) {
					// max HP class, the same value used by overkillTaihaRate
					return (curVal === 0)
						|| ((ship.hp[0] % 4) === (curVal - 1));
				});

			self.defineShipFilter(
				"hp_mod",
				savedFilterValues.hp_mod || 0,
				["all", "yes", "no", "max"],
				function(curVal, ship) {
					// extra max HP from HP modernization, marriage bonus excluded
					const mod = ship.hp[0] - ship.hp[3];
					return (curVal === 0)
						|| (curVal === 1 && mod > 0)
						|| (curVal === 2 && mod === 0)
						|| (curVal === 3 && mod >= KC3Ship.getMaxHpModernize());
				});

			self.defineShipFilter(
				"asw_mod",
				savedFilterValues.asw_mod || 0,
				["all", "yes", "no", "max"],
				function(curVal, ship) {
					// extra ASW from ASW modernization
					const mod = ship.as[0] - ship.as[2];
					return (curVal === 0)
						|| (curVal === 1 && mod > 0)
						|| (curVal === 2 && mod === 0)
						|| (curVal === 3 && mod >= KC3Ship.getMaxAswModernize());
				});

			self.defineShipFilter(
				"sparkle",
				savedFilterValues.sparkle || 0,
				["all", "yes","no"],
				function(curVal, ship) {
					return (curVal === 0)
						|| (curVal === 1 && ship.morale >= 50)
						|| (curVal === 2 && ship.morale < 50);
				});

			self.defineShipFilter(
				"opatk",
				savedFilterValues.opatk || 0,
				["all", "yes1","yes2", "both"],
				function(curVal, ship) {
					return (curVal === 0)
						|| (curVal === 1 && ship.canOAsw)
						|| (curVal === 2 && ship.canOTorp)
						|| (curVal === 3 && ship.canOAsw && ship.canOTorp);
				});

			self.defineShipFilter(
				"daihatsu",
				savedFilterValues.daihatsu || 0,
				["all", "dlc", "dlconly", "tank", "tankonly", "both", "either", "neither"],
				function(curVal, ship) {
					return (curVal === 0)
						|| (curVal === 1 &&  ship.canEquipDaihatsu)
						|| (curVal === 2 &&  ship.canEquipDaihatsu && !ship.canEquipTank)
						|| (curVal === 3 &&                            ship.canEquipTank)
						|| (curVal === 4 && !ship.canEquipDaihatsu &&  ship.canEquipTank)
						|| (curVal === 5 &&  ship.canEquipDaihatsu &&  ship.canEquipTank)
						|| (curVal === 6 &&  (ship.canEquipDaihatsu || ship.canEquipTank))
						|| (curVal === 7 && !(ship.canEquipDaihatsu || ship.canEquipTank));
				});

			self.defineShipFilter(
				"spgear",
				savedFilterValues.spgear || 0,
				["all", "fcf", "spf", "spb", "lfb", "bulge", "minisub"],
				function(curVal, ship) {
					return (curVal === 0)
						|| (curVal === 1 && ship.canEquipFCF)
						|| (curVal === 2 && ship.canEquipSPF)
						|| (curVal === 3 && ship.canEquipSPB)
						|| (curVal === 4 && ship.canEquipLFB)
						|| (curVal === 5 && ship.canEquipBulge)
						|| (curVal === 6 && ship.canEquipMinisub);
				});

			self.defineShipFilter(
				"exspgear",
				savedFilterValues.exspgear || 0,
				["all", "secgun", "radar", "dcharge", "landing", "etsfcf", "boiler", "exids"],
				function(curVal, ship) {
					return (curVal === 0)
						|| (curVal === 1 && ship.canExslotEquipSecGun)
						|| (curVal === 2 && ship.canExslotEquipRadar)
						|| (curVal === 3 && ship.canExslotEquipDcharge)
						|| (curVal === 4 && ship.canExslotEquipLanding)
						|| (curVal === 5 && ship.canExslotEquipEtsFcf)
						|| (curVal === 6 && ship.canExslotEquipBoiler)
						|| (curVal === 7 && ship.canExslotEquipSpec);
				});

			self.defineShipFilter(
				"exslot",
				savedFilterValues.exslot || 0,
				["all", "yes","no"],
				function(curVal, ship) {
					return (curVal === 0)
						|| (curVal === 1 && (ship.exSlot > 0 || ship.exSlot === -1))
						|| (curVal === 2 && ship.exSlot === 0);
				});

			self.defineShipFilter(
				"dupe",
				savedFilterValues.dupe || 0,
				["all", "yes","no"],
				function(curVal, ship) {
					if(curVal === 0) return true;
					const dupeShips = self.shipCache.filter(s =>
						(RemodelDb.originOf(ship.bid) === RemodelDb.originOf(s.bid)
							&& s.id !== ship.id)
					);
					return (curVal === 1 && dupeShips.length > 0)
							|| (curVal === 2 && dupeShips.length === 0);
				});

			self.defineShipFilter(
				"range",
				savedFilterValues.range || 0,
				["all","short","medium","long","verylong"],
				function(curVal, ship) {
					return (curVal === 0)
						|| (curVal === [ship.irange, ship.range][self.equipMode]);
				});

			const stypes = Object.keys(KC3Meta.allStypes())
				.map(id => parseInt(id, 10))
				.filter(id => [12, 15].indexOf(id) < 0)
				.sort((a, b) => a - b);
			console.assert(stypes[0] === 0, "stype array should start with element 0");
			// remove initial "0", which is invalid
			stypes.shift();
			const stypeDefValue = [];
			$.each(stypes, function(ignore, stype) {
				stypeDefValue[stype] = true;
			});

			self.defineShipFilter(
				"stype",
				savedFilterValues.stype || stypeDefValue,
				// valid ship types and additionally 3 controls
				stypes.concat(["all","none","invert"]),
				// testShip
				function(curVal, ship) {
					return curVal[ship.stype];
				},
				// find view
				function (filterName, option) {
					if (typeof option === "number") {
						// this is a ship type toggle
						return $(".tab_ships .filters .ship_types .ship_filter_type")
							.filter( function() { return $(this).data("id") == option; } );
					} else {
						// one of: all / none / invert
						return $(".tab_ships .filters .massSelect ." + option);
					}
				},
				// onToggle
				function(selectedInd, optionRep, initializing, event) {
					if (initializing) {
						// the variable name is a bit misleading..
						// but at this point we should set the initial value
						optionRep.curValue = selectedInd;
					} else {
						const selected = optionRep.options[selectedInd];
						if (typeof selected.name === 'number') {
							if(event && event.altKey){
								// only select this ship type if Alt key held
								$.each(stypes, function(ignore, stype) {
									optionRep.curValue[stype] = false;
								});
								optionRep.curValue[selected.name] = true;
							} else {
								// this is a ship type toggle
								optionRep.curValue[selected.name] = !optionRep.curValue[selected.name];
							}
						} else {
							$.each(stypes, function(ignore, stype) {
								optionRep.curValue[stype] =
									(selected.name === "all")
									? true
									: (selected.name === "none")
									? false
									: ! optionRep.curValue[stype];
							});
						}
					}
					// update UI
					$.each(optionRep.options, function(ignored, x) {
						if (typeof x.name === "number") {
							$( ".filter_check", x.view ).toggle( optionRep.curValue[x.name] );
						}
					});
					if (!initializing)
						self.refreshTable();
				}
			);
		},

		// execute all registered filters on a ship
		executeFilters: function(ship) {
			for(const key in this.newFilterRep) {
				const filter = this.newFilterRep[key].testShip;
				if (!filter(ship)) return false;
			}
			return true;
		},

		saveSettings: function() {
			const shrinkedSettings = {
				sorters: this.currentSorters,
				filters: {},
				views: {}
			};
			for(const key in this.newFilterRep) {
				shrinkedSettings.filters[key] = this.newFilterRep[key].curValue;
			}
			shrinkedSettings.filters.showname = this.showNameFilter;
			shrinkedSettings.filters.levelrange = this.shipLevelFilter;
			shrinkedSettings.views.equip = this.equipMode;
			shrinkedSettings.views.page = this.pageNo;
			shrinkedSettings.views.scroll = this.scrollList;
			shrinkedSettings.views.lock = this.heartLockMode;
			shrinkedSettings.views.ctype = this.className;
			shrinkedSettings.views.tooltip = this.showTooltip;
			this.settings = shrinkedSettings;
			localStorage.srShiplist = JSON.stringify(this.settings);
		},

		loadSettings: function() {
			this.settings = JSON.parse( localStorage.srShiplist || "{}" );
			if(this.settings.sorters){
				this.currentSorters = this.settings.sorters;
				if(this.currentSorters.length > 1)
					this.multiKey = true;
			}
			if(this.settings.filters){
				this.showNameFilter = this.settings.filters.showname || "";
				this.shipLevelFilter = this.settings.filters.levelrange || ["", ""];
		}
			if(this.settings.views){
				this.equipMode = this.settings.views.equip || 0;
				this.pageNo = this.settings.views.page || false;
				this.scrollList = this.settings.views.scroll || false;
				this.heartLockMode = this.settings.views.lock || 0;
				this.className = this.settings.views.ctype || false;
				this.showTooltip = this.settings.views.tooltip || false;
			}
		},

		/* FILTERS
		Ship types, and other toggles
		---------------------------------*/
		showFilters :function(){
			const self = this;

			// Equip Stats: Yes
			self.viewElements.equip_yes = $(".tab_ships .filters .massSelect .equip_yes")
			.on("click", function(){
				self.equipMode = 1;
				self.refreshTable();
				self.viewElements.equip_yes.addClass('on');
				self.viewElements.equip_no.removeClass('on');
			});

			// Equip Stats: No
			self.viewElements.equip_no = $(".tab_ships .filters .massSelect .equip_no")
			.on("click", function(){
				self.equipMode = 0;
				self.refreshTable();
				self.viewElements.equip_yes.removeClass('on');
				self.viewElements.equip_no.addClass('on');
			});

			// Default status
			if( self.equipMode )
				self.viewElements.equip_yes.addClass('on');
			else
				self.viewElements.equip_no.addClass('on');

			self.refreshDisplayChoices();

			// Column header sorting
			$(".tab_ships .ship_header .ship_field.hover").on("click", function(){
				const sorter = self.getLastCurrentSorter();
				const sorterName = $(this).data("type");
				if (sorterName === sorter.name) {
					self.reverseLastCurrentSorter();
				} else {
					if (self.multiKey) {
						// for multi index sorters
						self.pushToCurrentSorters( sorterName );
					} else {
						// for normal sorters
						self.setCurrentSorter( sorterName  );
					}
				}
				self.refreshTable();
			});

			this.refreshTable();
		},

		defineSorter: function(name,desc,comparator) {
			this.sorters[name] = {
				name: name,
				desc: desc,
				comparator: comparator
			};
		},

		defineSimpleSorter: function(name,desc,getter) {
			const self = this;
			this.defineSorter(
				name,desc,
				function(a,b) {
					const va = getter.call(self,a);
					const vb = getter.call(self,b);
					return typeof va === "string" ? va.localeCompare(vb) : va - vb;
				});
		},

		prepareSorters: function() {
			const define = this.defineSimpleSorter.bind(this);

			define("id", KC3Meta.term("ShipListGridTitleId"),
				   function(x) { return x.id; });
			define("name", KC3Meta.term("ShipListGridTitleName"),
				   function(x) { return this.className ? x.fullName : x.name; });
			define("type", KC3Meta.term("ShipListGridTitleSType"),
				   function(x) { return x.stype; });
			define("lv", KC3Meta.term("ShipListGridTitleLevel"),
				   function(x) { return -x.level; });
			define("morale", KC3Meta.term("ShipMorale"),
				   function(x) { return -x.morale; });
			define("hp", KC3Meta.term("ShipHp"),
				   function(x) { return -x.hp[0]; });
			define("fp", KC3Meta.term("ShipFire"),
				   function(x) { return -x.fp[this.equipMode+1]; });
			define("tp", KC3Meta.term("ShipTorpedo"),
				   function(x) { return -x.tp[this.equipMode+1]; });
			define("yasen", KC3Meta.term("ShipYasenFp"),
				   function(x) { return -(x.fp[this.equipMode+1] + x.tp[this.equipMode+1]); });
			define("aa", KC3Meta.term("ShipAntiAir"),
				   function(x) { return -x.aa[this.equipMode+1]; });
			define("ar", KC3Meta.term("ShipArmor"),
				   function(x) { return -x.ar[this.equipMode+1]; });
			define("as", KC3Meta.term("ShipAsw"),
				   function(x) { return -x.as[this.equipMode ? 3 : 0]; });
			define("ev", KC3Meta.term("ShipEvasion"),
				   function(x) { return -x.ev[this.equipMode]; });
			define("ls", KC3Meta.term("ShipLos"),
				   function(x) { return -x.ls[this.equipMode]; });
			define("lk", KC3Meta.term("ShipLuck"),
				   function(x) { return -x.lk[0]; });
			define("fuel", KC3Meta.term("ShipFuel"),
				   function(x) { return x.fuel[1]; });
			define("ammo", KC3Meta.term("ShipAmmo"),
				   function(x) { return x.ammo[1]; });
			define("cost", KC3Meta.term("ShipCost"),
				   function(x) { return x.cost; });
			define("sp", KC3Meta.term("ShipSpeed"),
				   function(x) { return [x.isp, x.sp][this.equipMode]; });
			define("rn", KC3Meta.term("ShipLength"),
				   function(x) { return [x.irange, x.range][this.equipMode]; });
			define("ac", KC3Meta.term("ShipCarry"),
				   function(x) { return x.carry; });
			define("ctype", KC3Meta.term("ShipListGridTitleSClass"),
				   function(x) { return x.ctype; });
			define("bid", KC3Meta.term("ShipListGridTitleMasterId"),
				   function(x) { return x.bid; });
			define("sortno", KC3Meta.term("ShipListGridTitleSClassTip"),
				   function(x) { return x.sortno; });
		},

		/* REFRESH TABLE
		Reload ship list based on filters
		---------------------------------*/
		refreshTable :function(){
			// use "isLoading" to check if we need UI update.
			if(this.isLoading){ return false; }
			this.isLoading = true;
			this.saveSettings();
			const self = this;
			KC3QueueManager.cancelTooltips(this.tooltipLimiter);
			this.tooltipLimiter = KC3QueueManager.newTooltipLimiter(20);

			this.startTime = Date.now();
			// Update indicators of sorters
			$(".tab_ships .ship_header .ship_field.hover").removeClass("sorted");
			$.each(this.currentSorters, function(i, s){
				$(".tab_ships .ship_header .ship_field.hover.ship_{0}".format(s.name)).addClass("sorted");
			});

			// Clear list
			this.shipList.html("").hide();
			$(".ship_count .count_value").hide();

			// Wait until execute
			setTimeout(function(){
				// Filtering
				const filteredShips = self.shipCache.filter(function(x) {
					return self.executeFilters(x);
				});

				// Sorting
				filteredShips.sort( self.makeComparator() );

				// Fill up list
				Object.keys(filteredShips).forEach(function(shipCtr){
					const cShip = filteredShips[shipCtr];
					const shipLevel = cShip.level;

					// we can save some time by avoiding constructing jquery object
					// if we already have one
					if (cShip.view) {
						const cElm = cShip.view;
						cElm.appendTo(self.shipList);
						if (cElm.onRecompute) {
							cElm.onRecompute(cShip);
						}
						return;
					}
					// elements constructing for the time-consuming 'first time rendering'
					const cElm = $(".tab_ships .factory .ship_item").clone().appendTo(self.shipList);
					cShip.view = cElm;

					$(".ship_id", cElm).text( cShip.id );
					$(".ship_img .ship_icon", cElm)
						.attr("src", KC3Meta.shipIcon(cShip.bid))
						.attr("alt", cShip.bid);
					// put data to attributes to ensure not lose them
					$(".ship_name", cElm)
						.attr("data-ship-name", cShip.name)
						.attr("data-full-name", cShip.fullName)
						.attr("data-jpname", cShip.jpName)
						.attr("data-jpname-kana", cShip.jpNameKana)
						.attr("data-jpname-romaji", cShip.jpNameRomaji);
					if(cShip.isMarried) {
						$(".ship_name", cElm).addClass("ship_kekkon-color");
						//$(".ship_marry", cElm).show();
					}
					if(cShip.fleet > 0) {
						$(".ship_name", cElm).addClass("ship_onfleet-color" + cShip.fleet);
					}
					$(".ship_type", cElm).text(
						KC3Meta.stype(cShip.stype, ConfigManager.info_stype_cve && cShip.isCve)
					);
					$(".ship_lv .value", cElm).text(shipLevel)
						.addClass(cShip.levelClass);
					$(".ship_lv", cElm).attr("data-level", shipLevel);
					$(".ship_morale", cElm).text(cShip.morale);

					if(cShip.morale >= 50){ $(".ship_morale", cElm).addClass("sparkled"); }

					// Check whether remodel is max
					if( !cShip.remodel )
						cElm.addClass('remodel-max');
					else
						cElm.addClass('remodel-able');

					// Check whether modernization is max
					if( cShip.statmax )
						cElm.addClass('modernization-max');
					else
						cElm.addClass('modernization-able');

					cShip.equip.forEach(function(gid, idx){
						self.equipImg(cElm, idx + 1, cShip.slotNum, cShip.slots[idx], [cShip.maxSlots[idx], cShip.mstSlots[idx]], gid, cShip.id);
					});
					if(cShip.exSlot !== 0){
						self.equipImg(cElm, "ex", cShip.slotNum, -2, [0, 0], cShip.exSlot);
					}
					$(".ship_equip", cElm).toggleClass("slot5",
						cShip.slotNum + ((cShip.exSlot !== 0) & 1) > 5);

					// callback for things that has to be recomputed
					cElm.onRecompute = function(ship) {
						const thisShip = ship || cShip;
						// Reset shown ship name class
						if(self.className !== $(".ship_name", this).data("class-name")) {
							const showName = self.className ? thisShip.fullName : thisShip.name;
							$(".ship_name", this).text(showName).attr("title", showName)
								.attr("data-class-name", self.className);
						}
						// Recomputes stats if equipment get in
						if(self.equipMode !== $(".ship_hp", this).data("equip-mode")) {
							self.modernizableStat("hp", this, thisShip.hp, 0, 0, true);
							self.modernizableStat("fp", this, thisShip.fp, 2, 1);
							self.modernizableStat("tp", this, thisShip.tp, 2, 1);
							self.modernizableStat("yasen", this, thisShip.yasen);
							self.modernizableStat("aa", this, thisShip.aa, 2, 1);
							self.modernizableStat("ar", this, thisShip.ar, 2, 1);
							self.modernizableStat("as", this, thisShip.as, 3, 0, true);
							$(".ship_ev", this).text( thisShip.ev[self.equipMode] );
							$(".ship_ls", this).text( thisShip.ls[self.equipMode] );
							self.modernizableStat("lk", this, thisShip.lk, 0, 0, true);
							$(".ship_hp", this).attr("data-equip-mode", self.equipMode);
							self.consumableStat("fuel", this, thisShip.fuel);
							self.consumableStat("ammo", this, thisShip.ammo);
							$(".ship_cost", this).text( thisShip.cost );
							$(".ship_sp", this).text( [thisShip.isp, thisShip.sp][self.equipMode] );
							$(".ship_rn", this).text( [thisShip.irange, thisShip.range][self.equipMode] );
							$(".ship_ac", this).text( thisShip.carry );
						}
						// Reset heart-lock icon
						if((self.heartLockMode === 1 && thisShip.locked)
						|| (self.heartLockMode === 2 && !thisShip.locked)) {
							$(".ship_lock", this).toggleClass("unlock", self.heartLockMode === 2).show();
						} else {
							$(".ship_lock", this).hide();
						}
						// Reset ribbon icon
						if(thisShip.ribbon > 0) {
							$(".ship_ribbon", this).addClass("r-" + thisShip.ribbon).show();
						} else {
							$(".ship_ribbon", this).hide();
						}
						// Update tooltip
						KC3QueueManager.deferTooltip(() => {
							$(".ship_name", this).lazyInitTooltip();
						}, 5, self.tooltipLimiter);
						KC3QueueManager.deferTooltip(() => {
							$(".ship_equip", this).lazyInitTooltip();
						}, 5, self.tooltipLimiter);
						const targetElm = $(".ship_img .ship_icon", this);
						if(targetElm.tooltip("instance") !== undefined){
							targetElm.tooltip("destroy");
						}
						if(self.showTooltip){
							const shipObj = KC3ShipManager.get(thisShip.id);
							if(shipObj.exists()){
								KC3QueueManager.deferTooltip(() => {
									// but this is also time-consuming
									const tooltipBox = shipObj
										.htmlTooltip($(".tab_ships .factory .ship_tooltip").clone());
									targetElm.tooltip({
										position: { my: "left top", at: "left+25 bottom" },
										items: "div",
										content: tooltipBox.prop("outerHTML"),
										// might be disabled for performance
										open: KC3Ship.onShipTooltipOpen,
									});
								}, 9, self.tooltipLimiter);
							}
						}
						// Rebind click handlers
						$(".ship_img .ship_icon", this).click(self.shipClickFunc);
						$(".ship_equip_icon img", this).click(self.gearClickFunc);
					};
					// also invoke recompute for the first time
					cElm.onRecompute(cShip);
				});

				self.shipList.show();

				$(".ship_count .count_value .listed")
					.text(filteredShips.length)
					.data("filtered", filteredShips.length);
				$(".ship_count .count_value .total").text(self.shipCache.length);
				$(".ship_count .count_value").show();

				self.refreshInputFilter();
				self.toggleTableScrollbar(self.scrollList);
				self.isLoading = false;
				const elapsed = Date.now() - self.startTime;
				console.debug("Showing ship list took", elapsed, "milliseconds");
				if(self.scrollList) {
					KC3QueueManager.deferTooltip(
						self.toggleTableScrollbar.bind(self, self.scrollList),
						9, self.tooltipLimiter
					);
				}
			}, 0);
		},

		shipClickFunc: function(e){
			KC3StrategyTabs.gotoTab("mstship", $(this).attr("alt"));
		},

		gearClickFunc: function(e){
			KC3StrategyTabs.gotoTab("mstgear", $(this).attr("alt"));
		},

		toggleTableScrollbar: function(isFixed){
			$(".ship_list").toggleClass("scroll_fix", isFixed);
			$(".page_padding").toggleClass("scroll_fix", isFixed);
			if(isFixed){
				this.setStyleVar("--shipListOffsetTop", $(".ship_list").offset().top + "px");
			}
		},

		setStyleVar(name, value, jqElm = $(".page_padding")){
			if(!jqElm || !jqElm.length) return;
			const nativeStyle = jqElm.get(0).style;
			nativeStyle.removeProperty(name);
			if(typeof value !== "undefined") nativeStyle.setProperty(name, value);
		},

		/* Compute Derived Stats without Equipment
		--------------------------------------------*/
		getDerivedStatNaked :function(statName, equippedValue, shipObj){
			return equippedValue - shipObj.equipmentTotalStats(statName, true);
		},

		/* Show cell contents of a mod stat
		--------------------------------------------*/
		modernizableStat: function (
			statAbbr,
			rowElm,
			valuesTuple,
			equipStatIndex = 2,
			noEquipStatIndex = 1,
			isSup = false
		) {
			const statElm = $(".ship_" + statAbbr, rowElm);
			let title = valuesTuple[0];
			$(".stat_value", statElm).text(
				valuesTuple[equipStatIndex > 0 ?
					(this.equipMode ? equipStatIndex : noEquipStatIndex) :
					noEquipStatIndex]
			);
			if (isSup) {
				if (valuesTuple[0] >= valuesTuple[1]) {
					statElm.addClass("max");
				}
				if (valuesTuple[0] > valuesTuple[2]) {
					const extra = valuesTuple[0] - valuesTuple[2];
					$(".sup", statElm).text(extra);
					statElm.attr("title",
						`${valuesTuple[0]} (${valuesTuple[2]}+${extra})`);
				} else {
					$(".sup", statElm).hide();
					statElm.removeAttr("title");
				}
			} else {
				if (valuesTuple[0] <= valuesTuple[1]) {
					$(".stat_left", statElm).hide();
					statElm.addClass("max");
				} else {
					$(".stat_left", statElm).show()
						.text("+" + (valuesTuple[0] - valuesTuple[1]));
				}
			}
		},

		/* Show cell contents of a cur/max stat
		--------------------------------------------*/
		consumableStat :function(statAbbr, rowElm, valuesTuple, showSub = false){
			const statElm = $(".ship_" + statAbbr, rowElm);
			$(".stat_value", statElm).text(valuesTuple[1]);
			$(".sub", statElm).text("/" + valuesTuple[0]);
			if(valuesTuple[0] != valuesTuple[1]){
				statElm.addClass("nonmax");
				if(!showSub){
					$(".sub", statElm).hide();
					statElm.attr("title", "{1} /{0}".format(valuesTuple));
				}
			} else {
				$(".sub", statElm).hide();
				statElm.removeAttr("title");
			}
		},

		/* Show single equipment icon
		--------------------------------------------*/
		equipImg :function(cElm, slotIndex, slotCount, slotSize, maxSize, gearId, shipId){
			const element = $(".ship_equip_" + slotIndex, cElm);
			const sizeSpan = $("span", element);
			if(maxSize[0] > 0 && slotSize !== undefined) sizeSpan.text(slotSize);
			if(gearId > 0){
				const gear = KC3GearManager.get(gearId);
				if(gear.isDummy()){ element.hide(); return; }
				const type3 = gear.master().api_type[3];
				const ship = shipId > 0 ? KC3ShipManager.get(shipId) : undefined;
				const img = $("img", element);
				img
					.attr("src", KC3Meta.itemIcon(type3))
					.attr("alt", gear.master().api_id);
				KC3QueueManager.deferTooltip(() => {
					img.attr("titlealt", gear.htmlTooltip(slotSize, ship));
					// jq.show() not work on some new browser for inline case?
					img.show().css("display", "inline");
				}, 7, self.tooltipLimiter);
				sizeSpan.addClass("sub").toggle(maxSize[0] > 0);
				sizeSpan.toggleClass("expand", maxSize[0] > maxSize[1]);
				element.show();
			} else if(slotIndex === "ex" || slotIndex <= Math.max(4, slotCount)){
				$("img", element).hide();
				// for ex slot opened, but not equipped
				sizeSpan.toggleClass("empty", slotSize === -2)
					.toggle(slotSize === -2 || maxSize[0] > 0)
					.toggleClass("expand", maxSize[0] > maxSize[1]);
				element.show();
			} else {
				element.hide();
			}
		}
	};

})();
