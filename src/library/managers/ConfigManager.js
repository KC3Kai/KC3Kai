/* ConfigManager.js

KC3改 Configuration Manager

Stores KC3改 Settings on localStorage for persistence
Retrieves when needed to apply on components
*/
(function(){
	"use strict";

	const CONFIG_KEY_NAME = "config";

	window.ConfigManager = {

		// Default values. As a function to not include on JSON string
		defaults : function(){
			return {
				version : 8,

				// #region General

				// #region Global

				language           : this.detectBrowserLanguage(),
				hqExpDetail        : 1,
				timerDisplayType   : 1,
				datetime_format    : "default",
				checkLiveQuests    : true,
				forceDMMLogin      : false,
				updateNotification : 2,

				// #endregion

				// #region Errors

				showCatBombs     : true,
				showApiError     : true,
				repeatApiError   : true,
				detailedApiError : true,

				// #endregion

				// #endregion

				// #region Game Window

				// #region Layout & Background

				api_gameScale   : 100,
				api_margin      : 0,
				api_bg_color    : "#def",
				api_bg_image    : "",
				api_bg_size     : "cover",
				api_bg_position : "top center",

				// #endregion

				// #region Frame Rate

				game_fps : 60,

				// #endregion

				// #region Translation & Subtitles

				api_translation  : false,
				google_translate : true,
				api_subtitles    : true,
				subtitle_lang    : "",
				subtitle_font    : '"Trebuchet MS","Lucida Grande","Lucida Sans Unicode","Lucida Sans",Tahoma,sans-serif',
				subtitle_size    : 32,
				subtitle_bold    : false,
				subtitle_display : "ghost",
				subtitle_speaker : false,
				subtitle_hourly  : true,

				// #endregion

				// #region Behavior & Overlays

				api_tracking      : false,
				map_markers       : true,
				map_letters       : false,
				api_askExit       : true,
				api_askReload     : true,
				api_mustPanel     : true,
				api_directRefresh : false,
				subtitle_duration : false,
				mute_game_tab     : false,
				focus_game_tab    : false,
				fix_game_code     : false,

				// #endregion

				// #region Screenshot

				ss_mode      : 0,
				ss_type      : 'PNG',
				ss_quality   : 90,
				ss_smooth    : true,
				ss_directory : 'KanColle',
				ss_dppx      : 0,
				ss_origin    : false,

				// #endregion

				// #region DMM Options

				dmm_customize  : true,
				dmm_custom_css : "",

				// #endregion

				// #region DMM Regional Block

				dmm_forcecookies : false,
				dmm_redirgadget  : false,
				dmm_gadgetcache  : "",

				// #endregion

				// #endregion

				// #region Panel

				// #region Panel

				pan_host                  : BrowserHelper.isFirefox() ? "embed" : "devtools",
				pan_embed_dock            : "bottom",
				pan_theme                 : "natsuiro",
				pan_scale                 : 1,
				pan_animation             : true,
				pan_reloadreminder_start  : 120,
				pan_reloadreminder_repeat : 0,
				pan_bg_color              : "#def",
				pan_bg_image              : "",
				pan_bg_size               : "cover",
				pan_bg_position           : "top center",
				pan_opacity               : 100,
				pan_pvp_friends           : "",

				// #endregion

				// #region Game Information

				info_quest_activity  : true,
				info_face            : true,
				info_drop            : true,
				info_craft           : true,
				info_compass         : true,
				info_prevencounters  : true,
				info_battle          : true,
				info_btrank          : true,
				info_btmvp           : true,
				info_btstamp         : false,
				info_fleetstat       : true,
				info_delta           : false,
				info_blink_gauge     : false,
				info_boss            : false,
				info_auto_exped_tab  : true,
				info_auto_fleet_view : true,
				info_pvp_info        : true,
				info_eng_stype       : false,
				info_stype_cve       : false,
				info_force_ship_lang : "",
				info_ship_class_name : false,
				info_stats_diff      : 3,
				info_dex_owned_ship  : true,
				info_chuuha_icon     : true,
				info_seasonal_icon   : false,
				info_items_iconset   : 0,
				info_stats_iconset   : 0,
				info_format_numbers  : false,
				info_lbas_exclude    : [],
				info_salt            : false,
				info_troll           : false,

				// #endregion

				// #region Game Formula

				elosFormula         : 1,
				air_formula         : 3,
				aaFormation         : 1,
				imaginaryEnemyType  : 0,
				imaginaryEnemyArmor : 0,
				imaginaryEnemySlot  : 96,
				powerCapApplyLevel  : 3,
				powerCritical       : false,

				// #endregion

				// #region Theme: Natsuiro

				pan_hp_bar_metrics   : true,
				pan_compact_quests   : false,
				pan_wider_lbas       : false,
				pan_box_bcolor       : "rgba(100, 100, 100, 0.618)",
				pan_shiplist_bg      : "rgba(100, 100, 100, 0)",
				pan_drop_shadow      : "rgba(65, 0, 103, 0)",
				pan_ship_icon_bg     : "rgba(0, 114, 207, 1)",
				pan_ship_icon_border : "rgba(34, 65, 105, 1)",
				pan_custom_css       : "",

				// #endregion

				// #region Theme: Moonlight

				pan_moon_element_shape    : "shape_round",
				pan_moon_bar_style        : "fluid",
				pan_moon_bar_shape        : "shape_round",
				pan_moon_bar_colors       : "clrdim",
				pan_moon_bar_indicators   : true,
				pan_moon_conbut_shape     : "shape_round",
				pan_moon_conbut_skew      : true,
				pan_box_bcolor_moon       : "rgba(25, 50, 100, 0.2)",
				pan_shiplist_bg_moon      : "rgba(25, 50, 100, 0.2)",
				pan_misc_bg_moon          : "rgba(25, 50, 100, 0.2)",
				pan_drop_shadow_moon      : "rgba(24, 45, 85, 1)",
				pan_ship_icon_bg_moon     : "rgba(0, 42, 134, 0)",
				pan_ship_icon_border_moon : "rgba(34, 65, 105, 0)",
				pan_outline_moon          : "rgba(0, 130, 130, 0.5)",
				pan_outline_bright_moon   : "rgba(0, 190, 190, 0.5)",
				moon_small_font           : false,
				moon_lighting_effect      : true,
				pan_custom_css_moon       : "",

				// #endregion

				// #region Theme: Murasaki

				pan_hp_bar_metrics_murasaki   : true,
				pan_box_bcolor_murasaki       : "rgba(100, 100, 100, 0.618)",
				pan_shiplist_bg_murasaki      : "rgba(100, 100, 100, 0)",
				pan_drop_shadow_murasaki      : "rgba(65, 0, 103, 0)",
				pan_ship_icon_bg_murasaki     : "rgba(0, 114, 207, 1)",
				pan_ship_icon_border_murasaki : "rgba(34, 65, 105, 1)",
				pan_custom_css_murasaki       : "",

				// #endregion

				// #region Theme: Yozora

				pan_theme_variant_yozora : "dark",
				pan_layout_yozora        : "horizontal",
				pan_custom_css_yozora    : "",

				// #endregion

				// #region Hotkeys

				/** Master switch for all hotkeys, toggled by `hotkey_toggle`. */
				hotkeys_enabled        : true,
				/** Custom hotkeys, null means unassigned. */
				hotkey_toggle          : { code: "F7", mod: false, alt: false, shift: false },
				hotkey_fleet_1         : { code: "Digit1", mod: false, alt: false, shift: false },
				hotkey_fleet_2         : { code: "Digit2", mod: false, alt: false, shift: false },
				hotkey_fleet_3         : { code: "Digit3", mod: false, alt: false, shift: false },
				hotkey_fleet_4         : { code: "Digit4", mod: false, alt: false, shift: false },
				hotkey_fleet_combined  : { code: "Digit5", mod: false, alt: false, shift: false },
				hotkey_lbas            : { code: "Digit6", mod: false, alt: false, shift: false },
				hotkey_activity_basic  : { code: "KeyQ", mod: false, alt: false, shift: false },
				hotkey_activity_battle : { code: "KeyW", mod: false, alt: false, shift: false },
				hotkey_activity_quest  : { code: "KeyE", mod: false, alt: false, shift: false },
				hotkey_activity_exped  : { code: "KeyR", mod: false, alt: false, shift: false },
				hotkey_reload_iframe   : { code: "F6", mod: false, alt: false, shift: false },
				hotkey_mute            : { code: "F8", mod: false, alt: false, shift: false },
				hotkey_alert           : { code: "F8", mod: false, alt: false, shift: true },
				hotkey_screenshot      : { code: "F9", mod: false, alt: false, shift: false },
				hotkey_export          : null,
				hotkey_clear_overlays  : { code: "F10", mod: false, alt: false, shift: false },

				// #endregion

				// #endregion

				// #region Strategy Room

				// #region Strategy Room

				sr_theme       : "legacy",
				sr_custom_css  : "",
				sr_auto_width  : false,
				sr_width_max   : 0,
				sr_menu_top    : false,
				sr_locktag_max : 0,
				sr_dexmark     : true,
				sr_dexorder    : false,

				// #endregion

				// #endregion

				// #region KCCacheProxy

				// #region KCCacheProxy

				cache_proxy_enabled : false,
				cache_proxy_url     : '',

				// #endregion

				// #endregion

				// #region Alerts & Safety

				// #region Alerts

				alert_diff              : 59,
				alert_supply            : 3,
				alert_supply_exped      : true,
				alert_morale_notif      : true,
				alert_morale_value      : 40,
				alert_type              : 1,
				alert_custom            : "",
				alert_volume            : 60,
				alert_sparkle           : 3,
				alert_type_sparkle      : 1,
				alert_custom_sparkle    : "",
				alert_type_exped        : 1,
				alert_custom_exped      : "",
				alert_type_repair       : 1,
				alert_custom_repair     : "",
				alert_type_cship        : 1,
				alert_custom_cship      : "",
				alert_desktop           : true,
				alert_focustab          : false,
				alert_idle_counter      : 1,
				alert_idle_start        : 0,
				alert_rsc_cap           : 95,
				pan_sfxnotify_eventonly : false,

				// #endregion

				// #region Annoying Taiha Alert

				alert_taiha           : false,
				alert_taiha_homeport  : false,
				alert_taiha_damecon   : false,
				alert_taiha_blur      : false,
				alert_taiha_blood     : false,
				alert_taiha_ss        : false,
				alert_taiha_sound     : false,
				alert_taiha_sound_src : "",
				alert_taiha_panel     : true,
				alert_taiha_noanim    : false,
				next_blocker          : 0,
				next_blocker_2_fs     : false,
				alert_taiha_unlock    : false,

				// #endregion

				// #region Request Verifier and Blocker

				alert_pre_sortie                  : 0,
				rv_enabled                        : true,
				rv_ship_unlock_ignore             : false,
				rv_sortie_ship_hp_threshold       : 1,
				rv_sortie_ship_morale_threshold   : 0,
				rv_sortie_ship_unsupplied         : false,
				rv_sortie_ship_untag              : true,
				rv_sortie_lbas_unsupplied_sortie  : false,
				rv_sortie_lbas_unsupplied_defense : false,
				rv_sortie_fleet_strike_force_idle : false,
				rv_sortie_fleet_combined_idle     : false,
				rv_sortie_fleet_1_blocked         : false,
				rv_sortie_fleet_2_blocked         : false,
				rv_sortie_fleet_3_blocked         : false,
				rv_sortie_fleet_4_blocked         : false,
				rv_sortie_friendly_idle           : false,
				rv_exped_ship_unsupplied          : true,
				rv_exped_fleet_combined_idle      : false,
				rv_exped_fleet_support_idle       : false,
				rv_ship_destroy                   : true,

				// #endregion

				// #region PushBullet

				PushAlerts_enabled   : 0,
				PushAlerts_expedonly : false,
				PushAlerts_key       : '',

				// #endregion

				// #endregion

				// #region Data & Sharing

				// #region Data Sync

				chromeSyncQuests     : false,
				dataSyncNotification : false,

				// #endregion

				// #region Data Backup Reminder

				backupReminder : 0,

				// #endregion

				// #region Battle Records

				idbSaveSortie      : true,
				idbSaveExcludeMaps : [],
				idbSavePvP         : true,

				// #endregion

				// #region Contribute Data

				TsunDBSubmission_enabled      : false,
				TsunDBSubmissionExtra_enabled : false,
				KCRDBSubmission_enabled       : false,
				PoiDBSubmission_enabled       : false,

				// #endregion

				// #endregion

				// #region Advanced

				// #region Developer

				devOnlyPages : false,
				apiRecorder  : false,

				// #endregion

				// #region Logging

				disableConsoleLogHooks : false,
				hoursToKeepErrors      : 168,
				hoursToKeepLogs        : 12,

				// #endregion

				// #endregion

				// #region Not on the Settings page

				hqInfoPage              : 1,
				rankPtsMode             : 1,
				air_combined            : false,
				KC3DBSubmission_enabled : false,
				salt_list               : new KC3ShipMasterList(),
				wish_list               : new KC3ShipMasterList(),
				lock_list               : new KC3ShipRosterList(),
				lock_prep               : [],
				pan_layout              : 1,
				pan_size                : "big",
				pan_gear_holder         : "black",
				pan_lbas_long_name      : false,
				pan_moon_consumables    : [false,false,true,false,true,true,false,false,false],
				pan_moon_quest_extend   : false,
				RotationPage            : 1,
				Rotation2Page           : 4,
				dismissed_hints         : {},
				sr_show_new_shipstate   : true,
				sr_akashi_slock         : false,
				sr_locking_fscroll      : false,
				idbSaveLedgers          : true,
				forwardConsoleOutput    : false,
				settings_theme          : "dark",

				// #endregion
			};
		},

		/**
		 * Get the physical key code of a keyboard event.
		 * jQuery 2.2.4 does not copy the native `code` property onto its wrapper.
		 * @param {KeyboardEvent|jQuery.Event} e - keyboard event
		 * @returns {string} key code, or an empty string
		 */
		eventCode: (e) => {
			return (e && (e.code || (e.originalEvent && e.originalEvent.code))) || "";
		},

		/**
		 * Build a hotkey binding from a keyboard event.
		 * @param {KeyboardEvent|jQuery.Event} e - keyboard event
		 * @returns {?Object} binding, or null for a modifier-only key
		 */
		hotkeyFromEvent: function(e) {
			const code = this.eventCode(e);
			if (!code || /^(Control|Shift|Alt|Meta)(Left|Right)$/.test(code)) return null;
			return {
				code: code,
				mod: !!(e.ctrlKey || e.metaKey),
				alt: !!e.altKey,
				shift: !!e.shiftKey,
			};
		},

		/**
		 * Check a keyboard event against a binding.
		 * @param {?Object} binding - saved binding, or null
		 * @param {KeyboardEvent|jQuery.Event} e - keyboard event
		 * @param {boolean} [ignoreMod] - ignore the mod and alt modifiers
		 * @returns {boolean} true if the event matches the binding
		 */
		hotkeyMatches: function(binding, e, ignoreMod) {
			const code = this.eventCode(e);
			if (!binding || !binding.code || !code) return false;
			return binding.code === code
				&& (ignoreMod || Boolean(binding.mod) === Boolean(e.ctrlKey || e.metaKey))
				&& (ignoreMod || Boolean(binding.alt) === Boolean(e.altKey))
				&& Boolean(binding.shift) === Boolean(e.shiftKey);
		},

		isMacPlatform: () => {
			return /^Mac/.test(navigator.platform || "");
		},

		/**
		 * Get the display text of a binding, for example "Ctrl + Shift + F8".
		 * @param {?Object} binding - saved binding, or null
		 * @returns {string} display text, or an empty string
		 */
		hotkeyLabel: function(binding) {
			if (!binding || !binding.code) return "";
			const parts = [];
			if (binding.mod) parts.push(this.isMacPlatform() ? "Cmd" : "Ctrl");
			if (binding.alt) parts.push("Alt");
			if (binding.shift) parts.push("Shift");
			let code = binding.code;
			if (/^Key[A-Z]$/.test(code)) code = code.slice(3);
			else if (/^Digit[0-9]$/.test(code)) code = code.slice(5);
			else if (code === "Escape") code = "Esc";
			parts.push(code);
			return parts.join(" + ");
		},

		/**
		 * Get the text with the hotkey label, for example "Mute (F8)".
		 * @param {string} text - text to show
		 * @param {?Object} binding - saved binding, or null
		 * @returns {string} text with the label, or the text if no key is bound
		 */
		hotkeyTitle: function(text, binding) {
			const label = this.hotkeyLabel(binding);
			return label ? text + " (" + label + ")" : text;
		},

		/**
		 * Get the config keys of all hotkey actions.
		 * @returns {string[]} config keys
		 */
		hotkeyConfigs: function() {
			return Object.keys(this.defaults()).filter((key) => {
				return key.indexOf("hotkey_") === 0;
			});
		},

		keyName : function(){
			return CONFIG_KEY_NAME;
		},

		// Reset value of a specific key to the current default value
		resetValueOf : function(key){
			ConfigManager.loadIfNecessary();
			this[key] = this.defaults()[key];
			console.log("Reset config key", key, "to default:", JSON.stringify(this[key]) );
			this.save();
		},

		// Reset to default values
		clear : function(){
			$.extend(this, this.defaults());
			console.log("Reset all configs to default");
			this.save();
		},

		// Load previously saved config
		load : function(){
			var self = this;
			// Get old config or create dummy if none
			var oldConfig = JSON.parse(localStorage[CONFIG_KEY_NAME] || "{}");

			['salt','wish','lock'].forEach(function(shipListType){
				var k = [shipListType,'list'].join('_');
				oldConfig[k] = self.defaults()[k].concat(oldConfig[k] || []);
			});

			// Check if old config has versioning and if its lower version
			if( !oldConfig.version || (oldConfig.version < this.defaults().version) ){
				// Old config is an old version, clear it, set defaults, and save on storage
				localStorage.removeItem(CONFIG_KEY_NAME);
				$.extend(this, this.defaults());
				this.save();
			}else{
				// Merge defaults, then old config values to ConfigManager
				$.extend(this, this.defaults(), oldConfig);
			}

			/* Force Revert */
			if (this.language == "troll") {
				this.resetValueOf('language');
			}

			// Firefox cannot host the panel in DevTools, e.g. a config restored from Chrome
			if (BrowserHelper.isFirefox() && this.pan_host === "devtools") {
				this.pan_host = "embed";
			}
		},

		loadIfNecessary : function(){
			var currentConfig = JSON.stringify(this);
			if(currentConfig !== localStorage[CONFIG_KEY_NAME]){
				this.load();
			}
		},

		// Save current config onto localStorage
		save : function(){
			localStorage[CONFIG_KEY_NAME] = JSON.stringify(this);
		},

		isNotToSaveSortie : function(world, map){
			const mapId = Number([world, map].join('')) || "ShouldNotMatch";
			return !this.idbSaveSortie ||
				(Array.isArray(this.idbSaveExcludeMaps) &&
				this.idbSaveExcludeMaps.includes(mapId));
		},

		// check whether land base is relevant for LBAS info
		isRelevantBaseForLbasCalculations : function(world, id){
			const baseId = Number([world, id].join('')) || "ShouldNotMatch";
			return !Array.isArray(this.info_lbas_exclude)
				|| this.info_lbas_exclude.length === 0
				|| !this.info_lbas_exclude.includes(baseId);
		},

		// Return the corresponding language code supported by now, see Translation.js#getLocale
		detectBrowserLanguage : function(browserLangTag){
			// Dummy for environment without `navigator` and `chrome.i18n` api
			var i18n = navigator || {};
			// Prefer the topmost language in browser settings
			var lang = browserLangTag || (i18n.languages || [])[0] || i18n.language;
			// Try to detect full tag first (case sensitivity) for these special cases
			var result = ({
				// Perhaps needs to be updated for future browser versions
				"zh-CN": "scn",
				"zh-TW": "tcn",
				"zh-HK": "tcn-yue",
				"uk-UA": "ua", // uk is Ukrainian, UK is United Kingdom, UA is Ukraine
				"uk": "ua",
			})[lang];
			if(!result){
				// Try primary language subtag only
				lang = lang.toLowerCase().split(/-/)[0];
				result = ({
					// our language codes messed up with region codes, compatible with them
					"ja": "jp", "jp": "jp", // jp not exist
					"ko": "kr", // kr is Kanuri, do not map it to Korean
					"ua": "ua", // ua not exist
					"zh": "scn", // scn not exist, even not a region code
					// do remember update this list if new language added
					"de": "de", "es": "es", "fr": "fr", "id": "id",
					"it": "it", "nl": "nl", "pt": "pt", "ru": "ru",
					"th": "th", "vi": "vi",
				})[lang];
			}
			// Fall-back to `en` for unsupported language
			return result || "en";
		},

		/**
		 * Page of the game panel. All themes are styles of one page, only `plain` has its own.
		 * @returns {string} extension path
		 */
		panelPath :function(){
			const page = this.pan_theme === "plain" ? "themes/plain/plain" : "panel/index";
			return `pages/devtools/${page}.html`;
		},

		// Current maximum pages of HQ info
		getMaxHqInfoPage :function(){
			return 4;
		},

		// Toggle HQ Info Page
		scrollHqInfoPage :function(){
			this.loadIfNecessary();
			const maxPage = this.getMaxHqInfoPage() + (KC3Meta.isDuringFoodEvent() & 1);
			this.hqInfoPage = (this.hqInfoPage % maxPage) + 1;
			this.save();
		},

		// Toggle top-left boxes in Moonlight
		scrollSpecificPage :function(page){
			this.loadIfNecessary();
			this.RotationPage = page;
			this.save();
		},

		// Toggle top-left boxes in Moonlight
		scrollSpecific2Page :function(page){
			this.loadIfNecessary();
			this.Rotation2Page = page;
			this.save();
		},

		// Toggle layouts in Moonlight
		setLayout :function(layoutType){
			this.loadIfNecessary();
			this.pan_layout = layoutType;
			this.save();
		},

		// Toggle quest extension in Moonlight
		isQuestExtended :function(trigger){
			this.loadIfNecessary();
			this.pan_moon_quest_extend = trigger;
			this.save();
		},

		// Toggle the full plane names of the land bases
		toggleLbasLongName :function(){
			this.loadIfNecessary();
			this.pan_lbas_long_name = !this.pan_lbas_long_name;
			this.save();
		},

		// Toggles whether consumable categories are displayed in Moonlight
		setConsumables :function(consumable_type){
			this.loadIfNecessary();
			this.pan_moon_consumables[consumable_type] = !this.pan_moon_consumables[consumable_type];
			this.save();
		},

		// Toggle Equipment LoS
		scrollElosMode :function(){
			this.loadIfNecessary();
			this.elosFormula = (this.elosFormula % 4) + 1;
			this.save();
		},

		setElosMode :function(type){
			this.loadIfNecessary();
			this.elosFormula = type;
			this.save();
		},

		// Toggle Fighter Power
		// 1=no proficiency 2=proficiency average 3=proficiency bounds
		scrollFighterPowerMode :function(){
			this.loadIfNecessary();
			this.air_formula = (this.air_formula % 3) + 1;
			this.save();
		},

		// Toggle Player Formation Type (former AntiAir Formation)
		// Loop between all formations, according combined fleet state:
		// Line Ahead / Double Line / Diamond / Echelon / Line Abreast, or
		// 1st anti-sub / 2nd forward / 3rd diamond / 4th battle
		scrollAntiAirFormation :function(isCombined){
			this.loadIfNecessary();
			this.aaFormation += 1;
			if(!!isCombined){
				if(this.aaFormation < 11) this.aaFormation = 11;
				if(this.aaFormation > 14) this.aaFormation = 11;
			} else {
				if(this.aaFormation > 6) this.aaFormation = 1;
			}
			this.save();
		},

		// Toggle HQ Exp Information
		scrollHQExpInfo :function(){
			this.loadIfNecessary();
			this.hqExpDetail = (this.hqExpDetail % 3) + 1;
			this.save();
		},

		// Toggle Rank Title vs Rank Points
		scrollRankPtsMode :function(){
			this.loadIfNecessary();
			this.rankPtsMode = (this.rankPtsMode % 2) + 1;
			this.save();
		},

		// Toggle repair timer type
		scrollTimerType :function(){
			this.loadIfNecessary();
			this.timerDisplayType = (this.timerDisplayType % 2) + 1;
			this.save();
		},

		// On loaded into expected devtools context like info panel rather than init/recorder pages,
		// add a storage event listener on config changed to notify content scripts
		registerChangesNotifier :function(){
			if (window.KC3GameTab && KC3GameTab.id && chrome.tabs && window.TMsg) {
				window.addEventListener("storage", (event) => {
					if (event.key !== CONFIG_KEY_NAME) {
						return;
					}
					const tabId = KC3GameTab.id;
					(new TMsg(tabId, "gamescreen", "configManagerChanged", {
						config: JSON.parse(event.newValue),
					})).execute();
					console.debug("Config changes notification has been sent to tab", tabId);
				});
			}
		}

	};

	var
		IntFilterArray = function(filterFun){
			function LocalArray(){}
			LocalArray.prototype = [];

			// http://stackoverflow.com/questions/1960473/unique-values-in-an-array
			function arrayUniquefy(x,i,a){ return a.indexOf(x) === i; }

			// http://perfectionkills.com/how-ecmascript-5-still-does-not-allow-to-subclass-an-array/
			function KC3ShipList(){
				if(this instanceof KC3ShipList){
					if (arguments.length === 1) {
						this.length = arguments[0];
					} else if (arguments.length) {
						this.push.apply(this,arguments);
					}
				}else{
					throw new Error("Cannot invoke constructor without `new` keyword");
				}
			}

			KC3ShipList.prototype = new LocalArray();
			KC3ShipList.prototype.constructor = KC3ShipList;

			Object.defineProperties(KC3ShipList.prototype,{
				push:{value:function push(){
					var _push,_args,nAry,nLen;
					_args = Array.prototype.slice.apply(arguments);
					_push = Function.prototype.apply.bind(Array.prototype.push,this);
					nAry  = _args.filter(arrayUniquefy).filter(filterFun.bind(this));
					nLen  = nAry.length;
					_push(nAry);
					return nLen;
				}},
				unshift:{value:function unshift(){
					var _ushf, _args, nAry, nLen;
					_args = Array.prototype.slice.apply(arguments);
					_ushf = Function.prototype.apply.bind(Array.prototype.unshift,this);
					nAry  = _args.filter(arrayUniquefy).filter(filterFun.bind(this));
					nLen  = nAry.length;
					_ushf(nAry);
					return nLen;
				}},

				concat:{value:function concat(){
					var _slic,_args;
					_slic = Function.prototype.apply.bind(Array.prototype.slice);
					_args = _slic(arguments);
					return new (KC3ShipList.bind.apply(KC3ShipList,[null].concat([].concat.apply([],[this].concat(_args).map(function(shiplist){
						return _slic(shiplist);
					})))))();
				}},
				slice:{value:function slice(){
					var _slic,_args,ary;
					_slic = Function.prototype.apply.bind(Array.prototype.slice);
					_args = _slic(arguments);
					ary   = _slic(this,_args);
					return new (KC3ShipList.bind.apply(KC3ShipList,[null].concat(ary)))();
				}},

				exists:{value:function exists(){
					var _slic,_args,self;
					_slic = Function.prototype.apply.bind(Array.prototype.slice);
					_args = _slic(arguments).map(Number);
					self  = this;
					return _args.some(function(requestInt){
						return self.indexOf(requestInt)>=0;
					});
				}},

				toJSON:{value:function toJSON(){return [].slice.apply(this);}},
			});
			return KC3ShipList;
		},
		KC3ShipMasterList = IntFilterArray(function(x){
			var ret = !isNaN(x) && isFinite(x) && typeof x === 'number' && !this.exists(x);
			try { ret &= KC3Master.ship(x).kc3_model == 1; } catch (e) {} finally { return ret; }
		}),
		KC3ShipRosterList = IntFilterArray(function(x){
			var ret = !isNaN(x) && isFinite(x) && typeof x === 'number' && !this.exists(x);
			try { ret &= KC3ShipManager.get(x).rosterId == x; } catch (e) {} finally { return ret; }
		});

})();
