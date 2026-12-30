(function(){
	'use strict';
	var config = {};
	var master = {};
	var meta = {};
	var quests = {};

	window.DMMCustomizations = {
		apply: function(response){
			console.debug('Applying DMM customizations...');

			config = $.extend(true, ConfigManager, response.config);
			master = $.extend(true, KC3Master, response.master);
			meta   = $.extend(true, KC3Meta, response.meta);
			quests = $.extend(true, KC3QuestManager, response.quests);
			$.extend(true, RemodelDb, response.remodel);

			this.windowFocus();
			this.attachHTML();
			this.layout();
			this.backgrounds();
			this.subtitleSpace();
			this.hotkeys();
			this.exitConfirmation();
			this.injectDMM();
			this.attachPanel(response.tabId);

			chrome.runtime.onMessage.addListener(this.subtitlesOverlay());
			chrome.runtime.onMessage.addListener(this.reloadMeta());
			chrome.runtime.onMessage.addListener(this.clearOverlays());
			chrome.runtime.onMessage.addListener(this.questOverlay());
			chrome.runtime.onMessage.addListener(this.mapMarkersOverlay());
			chrome.runtime.onMessage.addListener(this.getWindowSize());
			chrome.runtime.onMessage.addListener(this.getGamescreenOffset());
			chrome.runtime.onMessage.addListener(this.idleTimer());
			chrome.runtime.onMessage.addListener(this.nextBlockShow());
			chrome.runtime.onMessage.addListener(this.gameScale());
		},

		/* WINDOW KEEP FOCUS, NOT FLASH
		So keydown events reach this document for hotkeys
		--------------------------------------*/
		nonFocusSeconds: 0,
		windowFocus: function(){
			var self = this;

			// Timer to keep auto-focusing on window every second
			setInterval(function(){
				if(self.nonFocusSeconds === 0){
					// Do not steal focus from the game iframe, so its keys
					// can be forwarded to the devtools panel
					if (document.activeElement && document.activeElement.tagName === "IFRAME") {
						return;
					}
					window.focus();
				}else{
					self.nonFocusSeconds--;
					console.debug("No focus countdown", self.nonFocusSeconds);
				}
			}, 1000);
		},

		/* CUSTOM HTML TAGS
		For tags not in DMM but needed by our UI
		Looking at ReactJS for KC3KaiNi
		--------------------------------------*/
		attachHTML: function(){
			const self = this;

			// Overlay screens, #area-game no longer exist
			var overlays = $("<div>").addClass("overlays notranslate").appendTo("#area-game, #root > div > main");

			var overlay_quests = $("<div>").addClass("overlay_box overlay_quests");
			overlays.append(overlay_quests);

			var overlay_markers = $("<div>").addClass("overlay_box overlay_markers");
			overlays.append(overlay_markers);

			var overlay_subtitles = $("<div>").addClass("overlay_box overlay_subtitles")
				.append($("<span>"));
			overlays.append(overlay_subtitles);

			var overlay_idle = $("<div>").addClass("overlay_box overlay_idle")
				.append($("<span>"));
			overlays.append(overlay_idle);

			var overlay_nextBlock = $("<div>").addClass("overlay_next notranslate")
				.append($("<div>").addClass("nextButtonBlock"))
				.append(
					$("<span>").html(
						ConfigManager.hotkey_clear_overlays
							? KC3Meta.term("NextButtonBlockOverlay").format(
								ConfigManager.hotkeyLabel(ConfigManager.hotkey_clear_overlays))
							: KC3Meta.term("NextButtonBlockOverlayNoKey")
					).on("click", () => {
						// Same action as the clear-overlays hotkey, no confirm dialogue for now
						//if (confirm(KC3Meta.term("NextButtonBlockOverlayConfirmRemove"))) {
							self.clearOverlays()({action: "clearOverlays"}, {}, function() {});
						//}
					})
				)
				.appendTo("#area-game, #root > div > main");

			// Clonable Factory
			var factory = $("<div>").attr("id", "factory").appendTo("body");

			var ol_quest = $("<div>").addClass("overlay ol_quest ol_quest_exist")
				.append($("<div>").addClass("icon with_tl"))
				.append($("<div>").addClass("content with_tl")
					.append($("<div>").addClass("name"))
					.append($("<div>").addClass("desc"))
				)
				.append($("<div>").addClass("tracking with_tl"))
				.append($("<div>").addClass("no_tl hover").text("?"))
				.appendTo("#factory");

			var ol_quest_empty = $("<div>").addClass("overlay ol_quest ol_quest_empty")
				.appendTo("#factory");
		},

		/**
		 * Show the panel theme page as an iframe below the game when pan_host is embed.
		 * The iframe height follows the KC3_PANEL:HEIGHT messages of the panel.
		 * @param {number} tabId - the game tab id, for the panel URL
		 */
		attachPanel: (tabId) => {
			if(config.pan_host !== "embed"){
				return;
			}
			const theme = config.pan_theme;
			const panelUrl = chrome.runtime.getURL(
				`pages/devtools/themes/${theme}/${theme}.html?host=embed&tabId=${tabId}`
			);
			$("body").addClass("kc3_panel_embed");
			DMMCustomizations.setPanelDock(config.pan_embed_dock);
			// Full page width, or the free width beside the game (see dmm.css):
			// the theme switches layout by the window width, as in DevTools
			// Without `allow`, Chrome blocks the alert sounds until a click in the panel itself
			const panelFrame = $("<iframe>").attr({ id: "kc3-panel", src: panelUrl, allow: "autoplay" })
				.insertAfter("#root");
			// The panel page posts its content height, see KC3Network.listen
			window.addEventListener("message", (event) => {
				if(event.source !== panelFrame[0].contentWindow) {
					return;
				}
				const data = event.data || {};
				if(data.type === "KC3_PANEL:HEIGHT" && Number.isFinite(data.height)) {
					panelFrame.css("height", data.height);
				}
				if(data.type === "KC3_PANEL:DOCK") {
					DMMCustomizations.setPanelDock(data.dock);
				}
			});
		},

		/**
		 * Put the embedded panel at a side of the game, see dmm.css.
		 * @param {string} dock - pan_embed_dock: bottom, left or right; bottom if unknown
		 */
		setPanelDock: (dock) => {
			const docks = ["bottom", "left", "right"];
			const side = docks.includes(dock) ? dock : "bottom";
			$("body")
				.removeClass(docks.map(name => "kc3_panel_dock_" + name).join(" "))
				.addClass("kc3_panel_dock_" + side);
		},

		/* DMM PAGE LAYOUT
		Override layout to only show game frame
		--------------------------------------*/
		resizeTimer: 0,
		gameZoomScale: 1,
		/**
		 * Zoom the game by api_gameScale.
		 * @param {number} scalePercent - api_gameScale, 100 if empty
		 */
		applyGameZoom: function(scalePercent){
			this.gameZoomScale = (scalePercent || 100) / 100;
			$("#area-game, #root > div > main").css("zoom", this.gameZoomScale);
		},

		/**
		 * Listen to the background for a new api_gameScale, so it applies without a reload.
		 */
		gameScale: function(){
			return (request, sender, response) => {
				if(request.action != "gameScale") {
					return true;
				}
				config.api_gameScale = request.scale;
				this.applyGameZoom(request.scale);
				// Run the background height fit and the frame size again
				$(window).trigger("resize");
			};
		},

		layout: function(){
			this.applyGameZoom(config.api_gameScale);
			$("body").addClass("kc3");
			$("body").css({ margin:0, padding:0, 'min-width':0, 'min-height':0 });
			$("#main-ntg").css({ position: 'static' });
			$("#area-game, #root > div > main").css({
				'margin-left': 'auto',
				'margin-right': 'auto',
				padding: 0,
				width: 1200,
				height: 720,
				position: 'relative',
				display: 'block'
			});
			var altFontFamily = KC3Translation.getDefaultFontFamily(config.language);
			if(altFontFamily) $("#area-game, #root > div > main").css("font-family", altFontFamily);
			$("#game_frame").css({
				width: 1200,
				height: 720
			});
			$(".dmm-ntgnavi, .area-naviapp, #ntg-recommend, #foot").hide();
			$("#w, #main-ntg, #page").css({
				margin: 0,
				padding: 0,
				width: '100%',
				height: 0
			});
			// New styles for post-https play.games.dmm.com lazy loading, have to either hide them in dmm.css
			$("#root > .gamesResetStyle").css({ "background-color": 'unset' });
			$("#root > div > header, #root > div > footer, #root > div > aside").hide();
			$("#root > div > footer + div, #root > div > footer + * + ul").hide();
			$(document).ready(this.resizeGameFrameFinal);
			$(window).on("load", this.resizeGameFrameFinal);

			var self = this;
			this.resizeTimer = setInterval(function(){
				if ($("#game_frame").width() !== 1200 || $("#game_frame").height() !== 720) {
					self.resizeGameFrame();
				}
			}, 10000);
		},
		// Resize game frame to 1200x720
		resizeGameFrame: function(){
			console.debug("Resizing game frame to 1200x720");
			$("#game_frame").css({
				width: 1200,
				height: 720
			});
		},
		// Final process on document ready
		resizeGameFrameFinal: function(){
			// Do not clear resize timer for now, because
			// there may be many other facts affecting document loading and sizing.
			// As it's tiny footprint, let it keep running at larger interval
			/*
			if(window.DMMCustomizations.resizeTimer){
				clearInterval(window.DMMCustomizations.resizeTimer);
			}
			*/
			window.DMMCustomizations.resizeGameFrame();
		},

		/* BACKGROUND CUSTOMIZATIONS
		Let users customize background via settings
		--------------------------------------*/
		backgrounds: function(){
			var self = this;
			// Top Margin from game frame to window
			$("#area-game, #root > div > main").css("margin-top", config.api_margin+"px");

			// Keep background image size fitting to window, see issue #1824
			var autoFitWindowHeight = function(){
				// Only suppose for narrow window (such as horizontal panel),
				// as viewport height will be larger than game player, but computed body height is 0
				// For wide window, the height may not fit viewport height,
				// especially when it's smaller than game player, and scrollbar appears
				var visibleHeight = $(window).height() - self.gameZoomScale
					* (($("#root > div > main").offset() || {}).top || 0);
				$("body").css("min-height", visibleHeight);
				// Prevent scrollbar shown if computed height not accurate but larger than game player
				$("body").css("overflow-y", !$("#alert").is(":visible")
					&& visibleHeight > self.gameZoomScale * 720 ? "hidden" : "auto");
			};
			// Background
			if(!config.api_bg_image){
				// Solid color
				$("body").css("background", config.api_bg_color);
			}else{
				// Image URL
				$("body").css("background-image", "url("+config.api_bg_image+")");
				$("body").css("background-color", config.api_bg_color);
				$("body").css("background-size", config.api_bg_size);
				$("body").css("background-position", config.api_bg_position);
				$("body").css("background-repeat", "no-repeat");
				$("body").css("background-attachment", "fixed");
				autoFitWindowHeight();
				$(window).resize(autoFitWindowHeight);
			}

			// User css customizations
			if(config.dmm_custom_css !== ""){
				var customCSS = document.createElement("style");
				customCSS.type = "text/css";
				customCSS.innerHTML = config.dmm_custom_css;
				$("head").append(customCSS);
			}
		},

		/* SUBTITLE BOX
		Only prepares the container box for subtitles
		--------------------------------------*/
		subtitlePosition: "bottom",
		subtitleSpace: function(){
			var self = this;

			if(config.api_subtitles){
				// Subtitle font customizations
				$(".overlay_subtitles").css("font-family", KC3Translation.getSubtitleFontFamily(config));
				$(".overlay_subtitles").css("font-size", config.subtitle_size + "px");
				if(config.subtitle_bold){
					$(".overlay_subtitles").css("font-weight", "bold");
				}

				// Subtitle display modes
				switch (config.subtitle_display) {
					case "bottom":
						$(".overlay_subtitles span").css("pointer-events", "none");
						break;
					case "below":
						$("#area-game, #root > div > main").css({ overflow:'', height:'' });
						$(".overlay_subtitles").appendTo("#area-game, #root > div > main");
						$(".overlay_subtitles").css({
							position: "relative",
							margin: "5px auto 0px",
							left: "auto",
							top: "auto",
							bottom: "auto",
							right: "auto",
							width: $("#root > div > main").width()
						});
						break;
					case "stick":
						$(".overlay_subtitles").appendTo("body");
						$(".overlay_subtitles").css({
							position: "fixed",
							left: "50%",
							top: "auto",
							bottom: "3px",
							right: "auto",
							margin: "0px 0px 0px "+(-($("#root > div > main").width()/2))+"px",
							width: $("#root > div > main").width()
						});
						break;
					default: break;
				}

				// Overlay avoids cursor
				$(".overlay_subtitles span").on("mouseover", function(){
					switch (config.subtitle_display) {
						case "evade":
							if (self.subtitlePosition == "bottom") {
								$(".overlay_subtitles").css("bottom", "");
								$(".overlay_subtitles").css("top", "5px");
								self.subtitlePosition = "top";
							} else {
								$(".overlay_subtitles").css("top", "");
								$(".overlay_subtitles").css("bottom", "5px");
								self.subtitlePosition = "bottom";
							}
							break;
						case "ghost":
							$(".overlay_subtitles").addClass("ghost");
							break;
						default: break;
					}
				});
			}
		},

		/* SUBTITLES OVERLAY
		Displays subtitles on voice audio file requested
		--------------------------------------*/
		subtitleTimer: null,
		subtitleVanishBaseMillis: null,
		subtitleVanishExtraMillisPerChar: null,
		subtitleHourlyTimer: null,
		subtitleHourlyShip: 0,
		subtitlesOverlay: function(){
			var self = this;
			return function(request, sender, response){
				if(request.action != "subtitle") return true;
				config = $.extend(true, ConfigManager, request.ConfigManager);
				if(!config.api_subtitles) return true;

				// Get subtitle text
				var subtitleText = false;
				var quoteIdentifier = "";
				var quoteVoiceNum = request.voiceNum;
				var quoteVoiceSize = request.voiceSize;
				var quoteVoiceDuration = request.duration;
				var quoteSpeaker = "";
				switch(request.voicetype){
					case "titlecall":
						quoteIdentifier = "titlecall_"+request.filename;
						break;
					case "npc":
						quoteIdentifier = "npc";
						break;
					case "event":
						quoteIdentifier = "event";
						break;
					case "abyssal":
						quoteIdentifier = "abyssal";
						if(config.subtitle_speaker){
							const abyssalId = KC3Meta.getAbyssalIdByFilename(quoteVoiceNum);
							quoteSpeaker = KC3Meta.abyssShipName(abyssalId);
						}
						break;
					default:
						quoteIdentifier = request.shipID;
						if(config.subtitle_speaker){
							quoteSpeaker = meta.shipName(master.ship(quoteIdentifier).api_name);
						}
						break;
				}
				subtitleText = meta.quote( quoteIdentifier, quoteVoiceNum, quoteVoiceSize );

				// Lazy init timing parameters
				if(!self.subtitleVanishBaseMillis){
					self.subtitleVanishBaseMillis = Number(meta.quote("timing", "baseMillisVoiceLine")) || 2000;
				}
				if(!self.subtitleVanishExtraMillisPerChar){
					self.subtitleVanishExtraMillisPerChar = Number(meta.quote("timing", "extraMillisPerChar")) || 50;
				}

				const hideSubtitle = () => {
					// hide first to fading will stop
					$(".overlay_subtitles").stop(true, true);
					$(".overlay_subtitles").hide();
					// If subtitle removal timer is ongoing, reset
					if(self.subtitleTimer){
						if(Array.isArray(self.subtitleTimer))
							self.subtitleTimer.forEach(clearTimeout);
						else
							clearTimeout(self.subtitleTimer);
					}
				};

				// Display subtitle and set its removal timer
				const showSubtitle = (subtitleText, quoteIdentifier) => {
					// Simple one line quote
					if(typeof subtitleText === "string") {
						showSubtitleLine(subtitleText, quoteIdentifier);
						const millis = quoteVoiceDuration || (self.subtitleVanishBaseMillis +
							self.subtitleVanishExtraMillisPerChar * $(".overlay_subtitles").text().length);
						self.subtitleTimer = setTimeout(fadeSubtitlesOut, millis);
						return;
					}
					// Quotes of multi-lines with customized delay times
					self.subtitleTimer = [];
					let lastLineOutMillis = 0;
					$.each(subtitleText, (delay, text) => {
						const delays = String(delay).split(',');
						const millis = Number(delays[0]);
						lastLineOutMillis = delays.length > 1 ? Number(delays[1]) :
							(millis + self.subtitleVanishBaseMillis +
							// Length will be inaccurate if text includes html chars
							(self.subtitleVanishExtraMillisPerChar * text.length));
						self.subtitleTimer.push(setTimeout(() => {
							showSubtitleLine(text, quoteIdentifier);
						}, millis));
					});
					self.subtitleTimer.push(setTimeout(fadeSubtitlesOut, lastLineOutMillis));
				};

				const fadeSubtitlesOut = () => {
					self.subtitleTimer = false;
					$(".overlay_subtitles").fadeOut(1000, function(){
						switch (config.subtitle_display) {
							case "evade":
								$(".overlay_subtitles").css("top", "");
								$(".overlay_subtitles").css("bottom", "5px");
								self.subtitlePosition = "bottom";
								break;
							case "ghost":
								$(".overlay_subtitles").removeClass("ghost");
								break;
							default: break;
						}
					});
				};

				const showSubtitleLine = (subtitleText, quoteIdentifier) => {
					$(".overlay_subtitles span").html(subtitleText);
					if(!!quoteSpeaker){
						$(".overlay_subtitles span").html("{0}: {1}".format(quoteSpeaker, subtitleText));
					}
					$(".overlay_subtitles").toggleClass("abyssal", quoteIdentifier === "abyssal");
					$(".overlay_subtitles").show();
				};

				const cancelHourlyLine = () => {
					if(self.subtitleHourlyTimer) clearTimeout(self.subtitleHourlyTimer);
					self.subtitleHourlyTimer = false;
					self.subtitleHourlyShip = 0;
				};

				const bookHourlyLine = (text, shipId) => {
					cancelHourlyLine();
					const nextHour = new Date().shiftHour(1).resetTime(["Minutes", "Seconds", "Milliseconds"]).getTime();
					const diffMillis = nextHour - Date.now();
					// Do not book on unexpected diff time: passed or > 59 minutes
					if(diffMillis <= 0 || diffMillis > 59 * 60000) {
						showSubtitle(text, shipId);
					} else {
						self.subtitleHourlyShip = shipId;
						self.subtitleHourlyTimer = setTimeout(function(){
							// Should cancel booked hourly line for some conditions
							if(self.subtitleHourlyShip == shipId
								// if Chrome delays timer execution > 3 seconds
								&& Math.abs(Date.now() - nextHour) < 3000
								// TODO && at home port && secretary unchanged
							){
								hideSubtitle();
								showSubtitle(text, shipId);
							}
							cancelHourlyLine();
						}, diffMillis);
					}
				};

				// If subtitles available for the voice
				if(subtitleText){
					hideSubtitle();
					// Book for a future display if it's a ship's hourly voice,
					// because game preload voice file in advance (about > 5 mins).
					if(!isNaN(Number(quoteIdentifier)) && KC3Meta.isHourlyVoiceNum(quoteVoiceNum)){
						if(config.subtitle_hourly){
							bookHourlyLine(subtitleText, quoteIdentifier);
						}
					} else {
						showSubtitle(subtitleText, quoteIdentifier);
					}
				}

			};
		},

		// Live reloading meta data
		reloadMeta: function(){
			var self = this;
			return function(request, sender, response){
				if(request.action != "reloadMeta") return true;
				meta = $.extend(true, KC3Meta, request.meta);
				console.log(request.metaType, "reloaded");
			};
		},

		/* QUEST OVERLAYS
		On-screen translation on quest page
		--------------------------------------*/
		questOverlay: function(){
			var self = this;

			// untranslated quest clickable google translate
			$(".overlay_quests").on("click", ".no_tl", function(){
				window.open("https://translate.google.com/#ja/"+config.language+"/"
					+encodeURIComponent($(this).data("qtitle"))
					+"%0A%0A"
					+encodeURIComponent($(this).data("qdesc")), "_blank");
			});

			// runtime listener
			return function(request, sender, response){
				if(request.action != "questOverlay") return true;
				config = $.extend(true, ConfigManager, request.ConfigManager);
				if(!config.api_translation && !config.api_tracking) return true;

				quests = $.extend(true, KC3QuestManager, request.KC3QuestManager);
				$(".overlay_quests").empty();

				$.each(request.questlist, function( index, QuestRaw ){
					if( QuestRaw !=- 1 && index < 5 ){
						const QuestBox = $("#factory .ol_quest_exist").clone();
						QuestBox.appendTo(".overlay_quests");

						// Get quest data from manager and
						// rebuild KC3Quest instance because serialized data only keep owned properties
						const QuestData = new KC3Quest();
						QuestData.define(quests.get( QuestRaw.api_no ));

						// Show meta, title and description
						if( QuestData.meta().available ){

							if (config.api_translation){
								$(".name", QuestBox).text( QuestData.meta().name );
								$(".desc", QuestBox).text( QuestData.meta().desc );
							}else{
								$(".content", QuestBox).css({opacity: 0});
							}

							if(config.api_tracking){
								$(".tracking", QuestBox).html( QuestData.outputHtml() );
								// Special cases multiple requirements, such as Bw1, Bq2
								if(QuestData.tracking && QuestData.tracking.length > 1){
									$(".tracking", QuestBox).addClass("small");
								}
							}else{
								$(".tracking", QuestBox).hide();
							}

						}else{
							if(config.google_translate) {
								$(".with_tl", QuestBox).css({ visibility: "hidden" });
								$(".no_tl", QuestBox).data("qid", QuestRaw.api_no);
								$(".no_tl", QuestBox).data("qtitle", QuestRaw.api_title);
								$(".no_tl", QuestBox).data("qdesc", QuestRaw.api_detail);
								$(".no_tl", QuestBox).show();
							} else {
								QuestBox.css({ visibility: "hidden" });
							}
						}
					}
				});
				response({success:true});
			};
		},

		/* NEXT BUTTON BLOCK CHECKER
		Displays blocking overlay over area where next button is supposed to apear
		--------------------------------------*/
		nextBlockShow: function () {
			return function (request, sender, response) {
				if (request.action != "nextBlockShow") return true;
				if (request.fairy) {
					const fid = Math.floor(Math.random() * 6);
					const furl = chrome.runtime.getURL(`assets/img/ui/fairy_compass_${fid}.png`);
					$(".nextButtonBlock").css("background", `url(${furl}) no-repeat`);
					$(".nextButtonBlock").css("background-position", "center");
					$(".nextButtonBlock").addClass("bg-grey");
					$(".nextButtonBlock").toggleClass("enlarged", !!request.large);
					$(".overlay_next").show();
				} else {
					$(".nextButtonBlock").css("background", "");
					$(".nextButtonBlock").removeClass("bg-grey");
					$(".nextButtonBlock").toggleClass("enlarged", !!request.large);
					$(".overlay_next").show();
				}
				response({success: true});
			};
		},

		/* HOTKEYS
		Swallow bound keys, forward all key events to the devtools panel,
		and run the actions handled by this page.
		--------------------------------------*/
		hotkeys: function(){
			var self = this;
			KC3Hotkeys.init(function(event){
				// Press Tab to show special HUD
				if (event.which === 9) {
					// reserved for implementation
					return true;
				}
				if (ConfigManager.hotkeyMatches(ConfigManager.hotkey_screenshot, event)) {
					(new RMsg("service", "screenshot", {})).execute();
					return true;
				}
				// Clear overlays: empties or hides current shown or filled overlays
				if (ConfigManager.hotkeyMatches(ConfigManager.hotkey_clear_overlays, event)) {
					self.clearOverlays()({action:'clearOverlays'}, {}, function(){});
					return true;
				}
				return false;
			});
		},
		clearOverlays: function(){
			var self = this;
			return function(request, sender, response){
				if(request.action != "clearOverlays") return true;
				$(".overlay_quests").empty();
				$(".overlay_markers").empty();
				$(".overlay_subtitles span").empty();
				$(".overlay_next").hide();
				response({success:true});
			};
		},

		/* EXIT CONFIRMATION
		Attach onUnload listener to stop accidental exit
		--------------------------------------*/
		exitConfirmation: function(){
			if (!config.api_askExit) return false;
			window.onbeforeunload = function(event){
				// Not support custom message any more, see:
				// https://bugs.chromium.org/p/chromium/issues/detail?id=587940
				event.returnValue = KC3Meta.term("UnwantedExitDMM");
				return event.returnValue;
			};
		},

		/* GET WINDOW SIZE
		Used for "Fit Screen" function
		FitScreen itself is executed in background service
		Content Scripts like this don't have access to needed chrome.* API
		--------------------------------------*/
		getWindowSize: function(){
			return function(request, sender, response){
				if(request.action != "getWindowSize") return true;
				response({
					width: $(window).width(),
					height: $(window).height(),
					game_zoom: $("#root > div > main").css("zoom"),
					margin_top: parseInt($("#root > div > main").css("margin-top"))
				});
			};
		},

		/* GET GAMESCREEN OFFSET
		Used for taking screenshots
		FitScreen itself is executed in background service
		Content Scripts like this don't have access to needed chrome.* API
		--------------------------------------*/
		getGamescreenOffset: function(){
			var self = this;
			return function(request, sender, response){
				if(request.action != "getGamescreenOffset") return true;
				var gameAreaOffset = $("#root > div > main").offset() || {};
				// The capture is of the viewport, so remove the page scroll
				// (the page scrolls down to an embedded panel)
				response({
					top: (gameAreaOffset.top || 0) - $(window).scrollTop(),
					left: (gameAreaOffset.left || 0) - $(window).scrollLeft(),
					devicePixelRatio: window.devicePixelRatio
				});
			};
		},

		/* MAP MARKERS OVERLAY
		Node markers on screen during sortie
		--------------------------------------*/
		markersOverlayTimer: false,
		mapMarkersOverlay: function(){
			var self = this;
			return function(request, sender, response){
				if(request.action != "markersOverlay") return true;
				var thisConfig = request.ConfigManager || config;
				if(!thisConfig.map_markers && !thisConfig.map_letters) {
					response({success:false}); return true;
				}

				var sortieStartDelayMillis = 2800;
				var markersShowMillis = 5000;
				var compassLeastShowMillis = 3500;
				if(self.markersOverlayTimer){
					// Keep showing if last ones not disappear yet
					clearTimeout(self.markersOverlayTimer);
					$(".overlay_markers").show();
				} else {
					var letters = meta.nodeLetters(request.worldId, request.mapId);
					var lettersFound = Object.notEmpty(letters);
					var icons = meta.nodeMarkers(request.worldId, request.mapId);
					var iconsFound = Object.notEmpty(icons);
					$(".overlay_markers").hide().empty();
					if(lettersFound && thisConfig.map_letters){
						// Show node letters
						for(let l in letters){
							var letterDiv = $('<div class="letter"></div>').text(l)
								.css("left", letters[l][0] + "px")
								.css("top", letters[l][1] + "px");
							if(l.length > 1) letterDiv.css("font-size", (34 - 6 * l.length) + "px");
							$(".overlay_markers").append(letterDiv);
						}
					}
					if(iconsFound && thisConfig.map_markers){
						// Show some icon style markers
						for(let i in icons){
							var obj = icons[i];
							var iconImg = $('<img />')
								.attr("src", chrome.runtime.getURL("assets/img/"+ obj.img))
								.attr("width", obj.size[0])
								.attr("height", obj.size[1]);
							var iconDiv = $('<div class="icon"></div>')
								.css("left", obj.pos[0] + "px")
								.css("top", obj.pos[1] + "px")
								.append(iconImg);
							$(".overlay_markers").append(iconDiv);
						}
					}
					if(request.needsDelay){
						// Delay to show on start of sortie
						setTimeout(function(){
							$(".overlay_markers").fadeIn(1000);
						}, sortieStartDelayMillis);
					} else {
						$(".overlay_markers").fadeIn(1000);
					}
					self.markersOverlayTimer = true;
				}
				if(self.markersOverlayTimer){
					self.markersOverlayTimer = setTimeout(function(){
						$(".overlay_markers").fadeOut(2000);
						self.markersOverlayTimer = false;
					}, markersShowMillis
						+ (request.compassShow ? compassLeastShowMillis : 0)
						+ (request.needsDelay ? sortieStartDelayMillis : 0)
					);
				}
				response({success:true});
			};
		},

		/* IDLE TIMER
		Ask background service to take my selfie
		--------------------------------------*/
		idleTimerHandler: false,
		idleTimer: function(){
			let lastNetworkTime = (new Date()).getTime();
			let hideIdleScreen = false;
			let maxIdleScreenOpacity = 0.8;

			// idle time unit is second
			let timeIdleStartSec = config.alert_idle_start;
			let timeIdleStart = Math.floor(timeIdleStartSec * 1000);
			let timeIdleMax = timeIdleStart + 100000;

			// Timer that checks idle time and show UI
			this.idleTimerHandler = setInterval(function(){
				let idleMillis = (new Date()).getTime() - lastNetworkTime;
				// If idle for more than setting seconds, start to show UI
				if (idleMillis > timeIdleStart && !!timeIdleStart && !hideIdleScreen) {
					$(".overlay_idle").show();
					$(".overlay_idle").css({ opacity:1 });
					$(".overlay_idle").text(String(Math.floor(idleMillis/1000)).toHHMMSS());
					let opacity = (idleMillis - timeIdleStart) / (timeIdleMax - timeIdleStart);
					opacity = Math.round(opacity * 100) / 100;
					if (opacity > maxIdleScreenOpacity) opacity = maxIdleScreenOpacity;
					if (opacity < 0) opacity = 0;
					$(".overlay_idle").css({
						background: "radial-gradient(ellipse at center, rgba(0,0,0,"+(opacity/2)+") 0%, rgba(0,0,0,"+opacity+") 100%)"
					});
				}
			}, 1000);

			// Hide on mouse click
			$(".overlay_idle").on("click", function(){
				hideIdleScreen = true;
				$(this).hide();
			});

			// Receives and remembers the time when a network request was last made
			return function(request, sender, response){
				if (!config.alert_idle_start // to exclude falsy values like NaN and 0
					|| config.alert_idle_start <= 0)
					return true;
				if(request.action != "goodResponses") return true;
				lastNetworkTime = (new Date()).getTime();
				hideIdleScreen = false;
				$(".overlay_idle").hide();
			};
		},

		injectDMM: function() {
			let body = document.getElementsByTagName('body')[0];
			let script = document.createElement('script');
			script.setAttribute('type', 'text/javascript');
			script.setAttribute('src', chrome.runtime.getURL('library/injections/dmm_injectable.js'));
			body.appendChild(script);
		}
	};

})();
