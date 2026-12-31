/* Service.js
KC3改 Background Service.

It is always running, from Chrome startup until the browser is closed or explicitly terminated.
This will serve as a central script that lets devtools and content scripts communicate.
Sometimes, the scripts on different parts of the extension cannot communicate with each other, thus this can relay messages and events for them.
Sometimes, specific scripts do not have access to Chrome APIs. Those scripts can then request it to be done by this service.

Ultimately, this script handles data management on aspects that are best centralized such as:
> [Countdown Timers]
To have a consistent timer unaffected by lags on devtools and Chrome tabs
> [Quest Management]
To ensure all components are synced in real-time without relying on localStorage

The above aspects are imported into the background service, and not necessarily on this file.
See Manifest File [manifest.json] under "background" > "scripts"
*/
(function(){
	"use strict";
	
	console.info("KC3改 Background Service loaded");
	
	ConfigManager.load();
	KC3Meta.init("../../data/");
	
	switch (ConfigManager.updateNotification) {
		case 2: // Open update status page
			if (typeof localStorage.kc3version == "undefined"){
				window.open("../../pages/update/index.html#installed", "kc3_update_page");
			} else {
				if (localStorage.kc3version != chrome.runtime.getManifest().version) {
					window.open("../../pages/update/index.html#updated", "kc3_update_page");
				}
			}
			break;
		case 3: // Just desktop notification
			if (typeof localStorage.kc3version == "undefined"){
				chrome.notifications.clear("kc3kai_update");
				chrome.notifications.create("kc3kai_update", {
					type: "basic",
					iconUrl: chrome.runtime.getURL("assets/img/logo/128.png"),
					title: KC3Meta.term("InstalledTitle"),
					message: KC3Meta.term("InstalledText"),
				});
			} else {
				if (localStorage.kc3version != chrome.runtime.getManifest().version) {
					chrome.notifications.clear("kc3kai_update");
					chrome.notifications.create("kc3kai_update", {
						type: "basic",
						iconUrl: chrome.runtime.getURL("assets/img/logo/128.png"),
						title: KC3Meta.term("UpdatedTitle"),
						message: KC3Meta.term("UpdatedText"),
					});
				}
			}
			break;
	}
	
	localStorage.kc3version = chrome.runtime.getManifest().version;
	
	let alertSound = null;
	
	/**
	 * Play a sound in this page, extension pages need no click before it.
	 * @param {string} src
	 * @param {Object} props - properties of the audio element
	 * @returns {HTMLAudioElement}
	 */
	const startSound = (src, props) => {
		const audio = Object.assign(new Audio(src), props);
		audio.play().catch((error) => {
			// A new sound or the end of the alarm stopped this one; that is no error
			if(error.name !== "AbortError"){
				console.warn("Sound cannot play", src, error);
			}
		});
		return audio;
	};
	
	window.KC3Service = {
		
		/* SET API LINK
		From osapi content script, the API Link has been extracted
		Save the link onto localStorage and disable extracting API further
		~~If came from menu "Extract API Link", so open "Play via API" and close DMM source~~
		------------------------------------------*/
		"set_api_link" :function(request, sender, callback){
			// Set api link on internal storage
			localStorage.absoluteswf = request.swfsrc || "";
			// Remember version string of current game main.js
			const gameVerStr = (localStorage.absoluteswf.match(/&version=[\d\.]+\b/) || [])[0];
			localStorage.gameVersion = (gameVerStr || "").split("=")[1] || "";
			
			// If refreshing API link, close source tabs and re-open game frame
			// localStorage has problems with primitive boolean
			if(localStorage.extract_api == "true"){
				localStorage.extract_api = "false";
				chrome.tabs.remove([sender.tab.id], function(){});
				// To avoid cross-domain warning of chrome
				//window.open("../pages/game/api.html", "kc3kai_game");
				chrome.tabs.create({ url: chrome.runtime.getURL("../pages/game/api.html") });
			}
		},
		
		/* NOTIFY DESKTOP
		Devtools do not have access to chrome.notifications API
		Panel can request this background service to do notifications
		------------------------------------------*/
		"notify_desktop" :function(request, sender, callback){
			// Clear old notification first
			chrome.notifications.clear("kc3kai_" + request.notifId, function(){
				// Add notification
				chrome.notifications.create("kc3kai_" + request.notifId, request.data, function(createdId){
					// Handler on notification box clicked
					var clickHandler = function(clickedId){
						if(clickedId === createdId){
							chrome.notifications.clear(clickedId);
							var gameTabId = request.tabId;
							if(gameTabId){
								chrome.tabs.get(gameTabId, function(tab){
									chrome.windows.update(tab.windowId, { focused: true });
									chrome.tabs.update(gameTabId, { active: true });
								});
							}
						}
					};
					// Handler to clean one-time listeners on notification closed,
					// since life cycle of listeners not the same with notifications.
					var cleanListenersHandler = function(notificationId, byUser){
						if(notificationId === createdId){
							chrome.notifications.onClicked.removeListener(clickHandler);
							chrome.notifications.onClosed.removeListener(cleanListenersHandler);
						}
					};
					chrome.notifications.onClicked.addListener(clickHandler);
					chrome.notifications.onClosed.addListener(cleanListenersHandler);
				});
			});
			// Sending Mobile Push notification if enabled
			if(ConfigManager.PushAlerts_enabled) {
				// Expedition IDs are type 0, `{type}_{fleetnum-2}`: 0_0, 0_1, 0_2
				if(ConfigManager.PushAlerts_expedonly && !request.notifId.startsWith("0_")) return;
				$.ajax({
					async: true,
					crossDomain: true,
					url: "https://api.pushbullet.com/v2/pushes",
					method: "POST",
					headers: {
						"content-type": "application/json",
						"access-token": ConfigManager.PushAlerts_key,
					},
					"data": JSON.stringify({
						  "type": "note",
						  "title": request.data.title,
						  "body": request.data.message
					})
				});
			}
		},
		
		/* PLAY SOUND
		Play an alert sound once, a new one stops the old one.
		Here and not in the panel, since a muted game tab also mutes the embedded panel
		------------------------------------------*/
		"playSound" :function(request, sender, callback){
			if(alertSound){
				alertSound.pause();
			}
			alertSound = startSound(request.src, { volume: request.volume });
		},
		
		/* SCREENSHOT
		Ask the game container to take a screenshot
		------------------------------------------*/
		"screenshot" :function(request, sender, response){
			var senderUrl = sender.url || sender.tab.url || "";
			// If devtools, a tab ID should be in the request param
			if (isDevtools(senderUrl)) {
				// Get tab information to get URL of requester
				chrome.tabs.get(request.tabId, function(tabDetails){
					if( isDMMFrame(tabDetails.url) || isAPIFrame(tabDetails.url)){
						// If API or DMM Frame, use traditional screenshot call
						(new TMsg(request.tabId, "gamescreen", "screenshot", {
							tabId: request.tabId,
							playerName: request.playerName
						}, response)).execute();
						return true;
						
					} else {
						// If not API or DMM Frame, must be special mode
						screenshotSpecialMode(request.tabId, response);
						return true;
					}
				});
			} else if (sender.tab && sender.tab.id){
				screenshotSpecialMode(sender.tab.id, response);
			} else {
				response({ value: false });
			}
			return true;
		},
		
		/* SAVE PANEL SCREENSHOT
		Save an image that the panel has drawn, a DevTools page has no chrome.downloads
		------------------------------------------*/
		"savePanelScreenshot" :function(request, sender, response){
			const screenshot = new KCScreenshot();
			screenshot.playerName = request.playerName;
			screenshot.generateScreenshotFilename();
			KC3ImageExport.loadDataUrl(request.imageUrl).then((image) => {
				const { width, height } = image;
				screenshot.canvas = KC3ImageExport.drawImage({ width, height }, image);
				screenshot.setCallback((error) => response({ value: !error }));
				screenshot.output();
			}).catch((error) => {
				console.error("Failed to save panel screenshot", error);
				response({ value: false });
			});
			return true;
		},
		
		/* CHECK PERMISSION
		Check if permission `activeTab` is granted
		------------------------------------------*/
		"checkPermission" :function(request, sender, response){
			var senderUrl = sender.url || sender.tab.url || "";
			function checkActiveTabEffect(tabId, response) {
				chrome.tabs.get(tabId, function(tabDetails){
					// should use another faster method to check activeTab?
					chrome.tabs.captureVisibleTab(tabDetails.windowId, {}, function(imgData) {
						if(chrome.runtime.lastError) {
							var errorMsg = chrome.runtime.lastError.message || "";
							// Chrome: "Either the '<all_urls>' or 'activeTab' permission is required."
							// Firefox: "Missing activeTab permission"
							if(errorMsg.indexOf("activeTab") > -1) {
								response({ value: false });
							} else {
								console.warn("Unchecked runtime.lastError:", errorMsg);
								response({ value: true });
							}
						} else {
							response({ value: true });
						}
					});
				});
			}
			if (isDevtools(senderUrl)) {
				checkActiveTabEffect(request.tabId, response);
			} else if (sender.tab && sender.tab.id) {
				checkActiveTabEffect(sender.tab.id, response);
			} else {
				response({ value: false });
			}
			return true;
		},
		
		/* FOCUS ON GAME TAB
		Force browser to switch and focus on current game tab.
		------------------------------------------*/
		"focusGameTab" :function(request, sender, callback){
			var gameTabId = request.tabId;
			if(gameTabId){
				chrome.tabs.get(gameTabId, function(tab){
					chrome.windows.update(tab.windowId, { focused: true });
					chrome.tabs.update(gameTabId, { active: true });
				});
			}
		},
		
		/* ACTIVATE GAME
		Request from devTools to activate game on its inspected window
		DevTools does not have access to chrome.tabs API thus cannot send this message on its own
		Must go through here to be able to send runtime message to that specific window
		We don't want global runtime message that will activate games on all windows
		------------------------------------------*/
		"activateGame" :function(request, sender, response){
			(new TMsg(request.tabId, "gamescreen", "activateGame", {})).execute();
		},
		
		/* Game Screen Change
		A specific game screen manipulation. Such as idle timer, catbomb, and others. That marks
		the guy who make this function is lazier than making another key for such purpose XD
		(PS: self-insulting)
		------------------------------------------*/
		"gameScreenChg" :function(request, sender, response){
			(new TMsg(request.tabId, "gamescreen", request.message_id || "goodResponses", {
				tcp_status: request.tcp_status,
				api_status: request.api_status,
				api_result: request.api_result,
			})).execute();
		},
		
		/* QUEST OVERLAYS
		Request from devTools to show quest overlays on its inspected window
		DevTools does not have access to chrome.tabs API thus cannot send this message on its own
		Must go through here to be able to send runtime message to that specific window
		We don't want global runtime message that will show overlays on all windows
		------------------------------------------*/
		"questOverlay" :function(request, sender, response){
			KC3QuestManager.load();
			(new TMsg(request.tabId, "gamescreen", "questOverlay", {
				KC3QuestManager: KC3QuestManager,
				questlist: request.questlist,
				ConfigManager: ConfigManager
			})).execute();
		},
		
		/* SHOW NEXT BLOCK
		Request from devTools to display blocker on "Advance next node" button.
		------------------------------------------*/
		"showNextBlock": function (request, sender, response) {
			(new TMsg(request.tabId, "gamescreen", "nextBlockShow", {
				fairy: request.fairy,
				large: request.large,
			})).execute();
		},
		
		/* CLEAR OVERLAYS
		Request from devTools to clear overlays on its inspected window
		DevTools does not have access to chrome.tabs API thus cannot send this message on its own
		Must go through here to be able to send runtime message to that specific window
		We don't want global runtime message that will clear overlays on all windows
		------------------------------------------*/
		"clearOverlays" :function(request, sender, response){
			(new TMsg(request.tabId, "gamescreen", "clearOverlays", {})).execute();
		},
		
		/* MAP MARKERS
		When sortie to a world map, show node markers
		------------------------------------------*/
		"mapMarkers" :function(request, sender, response){
			(new TMsg(request.tabId, "gamescreen", "markersOverlay", {
				worldId: request.nextNode.api_maparea_id,
				mapId: request.nextNode.api_mapinfo_no,
				compassShow: !!request.nextNode.api_rashin_flg,
				needsDelay: !!request.startSortie,
				apiData: request.nextNode,
				ConfigManager: ConfigManager
			})).execute();
		},
		
		/* GET CONFIG
		For content scripts who doesn't have access to localStorage
		Mainly used at the moment for DMM/OSAPI/cookie injection
		------------------------------------------*/
		"getConfig" :function(request, sender, response){
			var resultObj = {};
			ConfigManager.load();
			// return all configs
			if(!request.id){
				resultObj.value = ConfigManager;
			// return multi keys of configs
			} else if(Array.isArray(request.id)) {
				resultObj.value = request.id.map(function(a){ return ConfigManager[a]; });
			// return one key
			} else {
				resultObj.value = ConfigManager[request.id];
			}
			if(typeof request.attr !== "undefined"){
				// return all localStorage, caution: may include privacy
				if(!request.attr){
					resultObj.storage = localStorage;
				// return multi attributes of localStorage
				} else if(Array.isArray(request.attr)) {
					resultObj.storage = request.attr.map(function(a){ return localStorage[a]; });
				// return one attribute
				} else {
					resultObj.storage = localStorage[request.attr];
				}
			}
			response(resultObj);
		},

		/* TOGGLE HOTKEYS
		Flip the master hotkey switch, save it, and notify the game tab.
		------------------------------------------*/
		"toggleHotkeys" :function(request, sender, response){
			const tabId = request.tabId || (sender.tab && sender.tab.id);
			ConfigManager.load();
			ConfigManager.hotkeys_enabled = !ConfigManager.hotkeys_enabled;
			ConfigManager.save();
			if (tabId) {
				(new TMsg(tabId, "gamescreen", "configManagerChanged", {
					config: ConfigManager
				})).execute();
			}
			response({ enabled: ConfigManager.hotkeys_enabled });
		},

		/* FIT SCREEN
		Auto-resize browser window to fit the game screen
		------------------------------------------*/
		"fitScreen" :function(request, sender, response){
			// Get tab information to get URL of requester
			chrome.tabs.get(request.tabId, function(tabDetails){
				if( isDMMFrame(tabDetails.url) || isAPIFrame(tabDetails.url)){
					// If API or DMM Frame, use traditional screenshot call
					(new TMsg(request.tabId, "gamescreen", "fitScreen")).execute();
					return true;
					
				} else {
					// If not API or DMM Frame, must be special mode
					chrome.tabs.getZoom(request.tabId, function(ZoomFactor){
						// Resize the window
						chrome.windows.getCurrent(function(wind){
							(new TMsg(request.tabId, "gamescreen", "getWindowSize", {}, function(size){
								chrome.windows.update(wind.id, {
									width: Math.ceil(1200*ZoomFactor*size.game_zoom)
										+ (wind.width- Math.ceil(size.width*ZoomFactor) ),
									height: Math.ceil((720+size.margin_top)*size.game_zoom*ZoomFactor)
										+ (wind.height- Math.ceil(size.height*ZoomFactor) )
								});
							})).execute();
						});
					});
					return true;
				}
			});
			return true;
		},
		
		/* RELOAD GAME IFRAME
		Ask the game frame to reload itself, without reloading the whole tab
		------------------------------------------*/
		"reloadIframe" :function(request, sender, response){
			(new TMsg(request.tabId, "gamescreen", "reloadIframe", {
				text: request.text,
				ask: request.ask
			})).execute();
		},
		
		/* GET TAB INFO
		Return all info of the tab inspected by devtools panel
		------------------------------------------*/
		"getTabInfo" :function(request, sender, response){
			chrome.tabs.get(request.tabId, function(tabInfo){
				response(tabInfo);
			});
			return true;
		},
		
		/* IS MUTED
		Returns boolean if the tab is muted or not
		------------------------------------------*/
		"isMuted" :function(request, sender, response){
			chrome.tabs.get(request.tabId, function(tabInfo){
				try {
					response(tabInfo.mutedInfo.muted);
				}catch(e){
					response(false);
				}
			});
			return true;
		},
		
		/* TOGGLE SOUNDS
		Mute or unmute the tab
		------------------------------------------*/
		"toggleSounds" :function(request, sender, response){
			chrome.tabs.get(request.tabId, function(tabInfo){
				try {
					chrome.tabs.update(request.tabId, {
						muted: tabInfo.mutedInfo.muted?false:true,
					});
					response(!tabInfo.mutedInfo.muted);
				}catch(e){
					response(false);
				}
				return true;
			});
			return true;
		},
		
		/* OPEN COOKIE SETTINGS
		DevTools can't use chrome.tabs by itself, so service will open the page for them
		------------------------------------------*/
		"openCookieSettings" :function(request, sender, response){
			chrome.tabs.create({
				url:'chrome://settings/content'
			});
		},
		
		/* OPEN CHROME EXTENSION PAGE
		DevTools open about:blank page when trying to open new tab by itself
		------------------------------------------*/
		"openExtensionPage" :function(request, sender, response){
			chrome.tabs.create({
				url: chrome.runtime.getURL(request.path)
			});
		},
		
		/* OPEN OR UPDATE STRATEGY ROOM PAGE
		Similar with `openExtensionPage`, to reuse Strategy Room existed page
		@param request.tabPath -
			different with `request.path`, no prefix of Strategy Room path needed
		------------------------------------------*/
		"strategyRoomPage" :function(request, sender, response){
			// Open the SR version used last
			var sroomPath = StrategyRoomHelper.resolvePath(request.tabPath, localStorage.srRecentVersion);
			var tabId = 0;
			var sroomUrl = chrome.runtime.getURL(sroomPath.split("#")[0]);
			// Find first existed SRoom page tab by URL prefix:
			// Firefox refuses a moz-extension:// match pattern in tabs.query
			chrome.tabs.query({}, function(tabs){
				var sroomTab = tabs.find(function(tab){
					return (tab.url || "").startsWith(sroomUrl);
				});
				if(sroomTab){
					tabId = sroomTab.id;
					// Found existed tab, update url and activate it
					chrome.tabs.update(tabId, {
						url: chrome.runtime.getURL(sroomPath),
						active: true
					}, function(tab) {
						tabId = tab.id;
					});
				} else {
					// No existed tab, create new
					chrome.tabs.create({
						url: chrome.runtime.getURL(sroomPath)
					}, function(tab){
						tabId = tab.id;
					});
				}
			});
		},
		
		/* OPEN ANY WINDOW
		Electron's window.open is broken within devtools context,
		so execute it via the background service instead
		------------------------------------------*/
		"windowOpen" :function(request, sender, response) {
			const targetIdMap = {};
			// todo if targeted window opened already, update it instead of create
			chrome.tabs.create({
				url: request.url
			}, function(tab){
				if(request.target) targetIdMap[request.target] = tab.id;
			});
		},
		
		/* DMM FRAME INJECTION
		Responds if content script should inject DMM Frame customizations
		------------------------------------------*/
		"dmmFrameInject" :function(request, sender, response){
			var senderUrl = (sender.tab)?sender.tab.url:false || sender.url  || "";
			
			if( isDMMFrame(senderUrl) && localStorage.dmmplay != "true"){
				// DMM FRAME
				response({ mode: 'frame', scale: ConfigManager.api_gameScale});
			} else if(ConfigManager.dmm_customize && localStorage.extract_api != "true") {
				var props = {
					highlighted: true,
					muted: !!ConfigManager.mute_game_tab,
					// Prevent the browser from auto discarding the game tab (Chrome 54+, Firefox 106+)
					autoDiscardable: false
				};
				// DMM CUSTOMIZATION
				chrome.tabs.update(sender.tab.id, props, function(){
					ConfigManager.load();
					KC3Master.init();
					RemodelDb.init();
					KC3Meta.init("../../data/");
					KC3Meta.loadQuotes();
					KC3QuestManager.load();
					response({
						mode: 'inject',
						tabId: sender.tab.id,
						config: ConfigManager,
						master: KC3Master,
						meta: KC3Meta,
						remodel: RemodelDb,
						quest: KC3QuestManager,
					});
					if(ConfigManager.pan_host === "popup") {
						openPanelWindow(sender.tab.id);
					}
				});
				return true;
				
			} else {
				// NO DMM EXECUTIONS
				response({ mode: false });
			}
		},
		
		/* TAIHA ALERT START
		Start bloody taiha indicator on-screen
		------------------------------------------*/
		"taihaAlertStart" :function(request, sender, response){
			(new TMsg(request.tabId, "gamescreen", "taihaAlertStart")).execute();
		},
		
		/* TAIHA ALERT STOP
		Stop bloody taiha indicator on-screen
		------------------------------------------*/
		"taihaAlertStop" :function(request, sender, response){
			(new TMsg(request.tabId, "gamescreen", "taihaAlertStop")).execute();
		},
		
		/* SUBTITLES
		When a ship speaks, show subtitles
		------------------------------------------*/
		"subtitle" :function(request, sender, response){
			//console.debug("subtitle", request);
			let duration = 0;
			const sendSubtitleToGameScreen = () => {
				(new TMsg(request.tabId, "gamescreen", "subtitle", {
					voicetype: request.voicetype,
					fullurl: request.fullurl,
					filename: request.filename || false,
					shipID: request.shipID || false,
					voiceNum: request.voiceNum,
					voiceSize: request.voiceSize,
					duration: duration,
					url: request.url,
					ConfigManager: ConfigManager
				})).execute();
			};
			if(ConfigManager.subtitle_duration){
				const readBlobAudioDuration = (blob) => {
					const objectUrl = URL.createObjectURL(blob);
					const audio = new Audio(objectUrl);
					audio.onloadedmetadata = () => {
						// Audio duration is float in seconds, to milliseconds
						duration = (audio.duration || 0) * 1000;
						// ensure Audio and Blob can be GCed
						audio.pause();
						URL.revokeObjectURL(objectUrl);
						sendSubtitleToGameScreen();
					};
				};
				const fetchVoiceFile = (soundUrl) => {
					// Send request with jQuery to customize headers,
					// ensure no header `Range` so that cache will be used
					$.ajax({
						url: soundUrl,
						method: "GET",
						/*
						headers: {
							// Referer not allowed to be set by browser
							"X-Requested-With": "ShockwaveFlash/" + detectFlashVersionString()
						},
						*/
						async: true,
						cache: true,
						processData: false,
						xhrFields: { responseType: "blob" },
						success: readBlobAudioDuration,
						error: (xhr, status, error) => {
							console.warn("Determine sound file duration " + status, error, soundUrl);
							sendSubtitleToGameScreen();
						}
					});
				};
				// might link this with promise
				fetchVoiceFile(request.fullurl);
			} else {
				sendSubtitleToGameScreen();
			}
		},
		
		/* LIVE RELOAD META DATA
		Such as Quotes, Quotes of subtitles
		------------------------------------------*/
		"reloadMeta" :function(request, sender, response){
			var metaType = request.type;
			if(localStorage.dmmplay == "true" && ConfigManager.dmm_customize) {
				// Reload meta at background for DMM takeover
				if(metaType === "Quotes") {
					KC3Meta.loadQuotes();
				} else if(metaType === "Quests") {
					KC3Meta.reloadQuests();
				}
			}
			(new TMsg(request.tabId, "gamescreen", "reloadMeta", {
				metaType: metaType,
				meta: KC3Meta
			})).execute();
		},
		
		/* GET VERSIONS
		Return platform related manifest and versions
		------------------------------------------*/
		"getVersion" :function(request, sender, response){
			// May be more, such as OS arch, version
			response({
				chrome: navigator.chromeVersion,
				manifest: chrome.runtime.getManifest(),
				kc3version: chrome.runtime.getManifest().version
			});
		},
		
		/* QUEST SYNC
		Facilitate remote invocation of background methods
		------------------------------------------*/
		"questSync" :function({ method, args, isAsync }, sender, response){
			if (isAsync) {
				KC3QuestSync[method](...args)
					.then((result) => { response({ success: result }); })
					.catch((error) => { response({ error }); });
				return true;
			} else {
				try {
					response({ success: KC3QuestSync[method](...args) });
				} catch (error) {
					response({ error });
				}
			}
		},
	};

	/* Runtime Message Listener
	https://developer.chrome.com/extensions/messaging#simple
	This script will wait for messages from other parts of the extension
	and execute what they want if applicable
	------------------------------------------*/
	chrome.runtime.onMessage.addListener(function (request, sender, callback) {
		// Firefox does not give a content script message to the extension frames of the same tab,
		// so pass the game frame messages on to the panel embedded in the game page (see KC3Network.isOwnTabMessage).
		// A popup panel is in its own window, so it gets them directly.
		const relayToEmbed = !!sender.tab
			&& BrowserHelper.isFirefox()
			&& ConfigManager.pan_host === "embed";
		// kc3_devtools: the hotkeys pressed in the game page
		if (relayToEmbed && (request.identifier === "kc3_panel" || request.identifier === "kc3_devtools")) {
			chrome.tabs.sendMessage(sender.tab.id, Object.assign({}, request, { tabId: sender.tab.id }));
			return false;
		}

		// Same for the request verifier, which also needs the panel reply sent back to the game frame
		if (relayToEmbed && request.identifier === "kc3_kcsRequestVerifier") {
			chrome.tabs.sendMessage(sender.tab.id, Object.assign({}, request, { tabId: sender.tab.id }), function (reply) {
				// No panel to answer: the reply is empty, and the game frame lets the request go after its timeout
				callback(chrome.runtime.lastError ? undefined : reply);
			});
			return true;
		}

		// Check if message is intended for this script
		if (request.identifier !== "kc3_service") {
			return false;
		}

		// Log message contents and sender for debugging
		//console.debug(request.action, { "Request": request, "Sender": sender });

		// Check requested action is supported
		if (typeof window.KC3Service[request.action] == "undefined") {
			// Unknown action
			callback({ success: false });
			return false;
		}

		// Execute and pass callback to function.
		// An action returns true only when it calls the callback later (async response),
		// else Firefox warns when the unused callback goes out of scope.
		return window.KC3Service[request.action](request, sender, callback) === true;
	});

	/* Repeated sound of a page, see KC3Notification.playSoundLoop
	Its port closes when the page stops the sound, or when the page itself closes
	------------------------------------------*/
	chrome.runtime.onConnect.addListener((port) => {
		if (port.name !== "kc3_sound_loop") {
			return;
		}
		let audio = null;
		port.onMessage.addListener(({ src }) => {
			audio = startSound(src, { loop: true });
		});
		port.onDisconnect.addListener(() => {
			if (audio) {
				audio.pause();
			}
		});
	});

	/* New cookie hack
	Listen to change in cookies on the DMM website
	Revert DMM cookies to ckcy=1 and cklg=welcome if changed
	------------------------------------------*/
	chrome.cookies.onChanged.addListener(function(changeInfo){
		if(changeInfo.cookie.domain == ".dmm.com" && changeInfo.cause == "expired_overwrite"){
			
			// Check if forcing cookies is enabled, for efficiency, only do this for the specified variables
			if( changeInfo.cookie.name == "ckcy" || changeInfo.cookie.name == "cklg" || changeInfo.cookie.name == "ckcy_remedied_check" ){
				// Reload config, do always. If not, cookie settings will only take affect after browser restart
				ConfigManager.load();
				// Cancel all further actions if disabled
				if(!ConfigManager.dmm_forcecookies){ return true; }
			}
			
			var nextYear = new Date();
			nextYear.setFullYear(nextYear.getFullYear() + 1);
			// CKCY force 1
			if( changeInfo.cookie.name == "ckcy" ){
				// console.log("CKCY=", changeInfo.cookie.value, changeInfo);
				chrome.cookies.set({
					url: "https://play.games.dmm.com",
					name: "ckcy",
					value: "1",
					domain: ".dmm.com",
					expirationDate: Math.ceil(nextYear.getTime()/1000),
					path: changeInfo.cookie.path,
				}, function(cookie){
					// console.log("ckcy cookie re-hacked", cookie);
				});
			}
			
			// CKLG force welcome
			if( changeInfo.cookie.name == "cklg" ){
				// console.log("CKLG=", changeInfo.cookie.value, changeInfo);
				chrome.cookies.set({
					url: "https://play.games.dmm.com",
					name: "cklg",
					value: "welcome",
					domain: ".dmm.com",
					expirationDate: Math.ceil(nextYear.getTime()/1000),
					path: changeInfo.cookie.path,
				}, function(cookie){
					// console.log("cklg cookie re-hacked", cookie);
				});
			}
			
			// ckcy_remedied_check force?
			if( changeInfo.cookie.name == "ckcy_remedied_check" ){
				// console.log("ckcy_remedied_check=", changeInfo.cookie.value, changeInfo);
				chrome.cookies.set({
					url: "https://play.games.dmm.com",
					name: "ckcy_remedied_check",
					value: "ec_mrnhbtk",
					domain: ".dmm.com",
					expirationDate: Math.ceil(nextYear.getTime()/1000),
					path: changeInfo.cookie.path,
				}, function(cookie){
					// console.log("ckcy_remedied_check cookie re-hacked", cookie);
				});
			}
		}
	});
	
	/* To bypass gadget server access restriction outside of jp area.
	Listen to webRequest.onBeforeRequest and redirect all requests sent to gadget server,
	to a public cache server, which now hosted on Github Pages.
	No longer needed since 2024-12-03 gadget server hosted behind cloudfront CDN.
	------------------------------------------*/
	if(chrome.webRequest) {
		// Note: gadget server IP address also configured in permissions of mainifest.json
		const gadgetServerHost = "w00g.kancolle-server.com/";
		const gadgetRequestListener = function(details) {
			if(ConfigManager.dmm_redirgadget) {
				const cacheServerBaseUrl = ConfigManager.dmm_gadgetcache || "https://kcwiki.github.io/cache/";
				const path = details.url.split(gadgetServerHost)[1] || "";
				// do not redirect information pages and some scripts for viewing rankers monthly,
				// since currently default cache server has not cached these assets yet
				if(path.includes("kcscontents/information/")
					|| path.includes("kcscontents/script/jquery")
					|| path.includes("kcscontents/script/jss")
					|| path.includes("kcscontents/script/smooth")
					|| path.includes("kcscontents/script/rollover")
				) return {};
				// console.debug("Redirecting gadget " + details.type + " request:", details.url, "to:", cacheServerBaseUrl);
				return {
					redirectUrl: [cacheServerBaseUrl, (cacheServerBaseUrl.endsWith("/") ? "" : "/"), path].join("")
				};
			} else {
				return {};
			}
		};
		chrome.webRequest.onBeforeRequest.addListener(gadgetRequestListener, {
			urls: ["*://" + gadgetServerHost + "*"],
			types: ["main_frame", "sub_frame", "font", "image", "script", "stylesheet"],
		}, ["blocking"]);
	}

	/**
	 * Popup windows of the popup panel host: game tab id → window id.
	 * @type {Map<number, number>}
	 */
	const panelWindows = new Map();
	/**
	 * Open the panel popup window of a game tab, or focus it when it is open.
	 * @param {number} tabId - the game tab id
	 */
	const openPanelWindow = (tabId) => {
		const createWindow = () => {
			chrome.windows.create({
				type: "popup",
				url: chrome.runtime.getURL(
					`${ConfigManager.panelPath()}?host=popup&tabId=${tabId}`
				),
			}, (panelWindow) => {
				panelWindows.set(tabId, panelWindow.id);
			});
		};
		if(!panelWindows.has(tabId)) {
			createWindow();
			return;
		}
		// The game tab is reloaded: focus its open window, no second window
		chrome.windows.update(panelWindows.get(tabId), { focused: true }, () => {
			if(chrome.runtime.lastError) {
				panelWindows.delete(tabId);
				createWindow();
			}
		});
	};
	chrome.windows.onRemoved.addListener((windowId) => {
		panelWindows.forEach((panelWindowId, tabId) => {
			if(panelWindowId === windowId) {
				panelWindows.delete(tabId);
			}
		});
	});

	/* Gadget server signal for a panel without DevTools
	The game frame sends its own resource signals (kcs2_injectable.js),
	but the gadget server request is not in the game frame: send it from here,
	so KC3Network.received can detect a 403 block.
	------------------------------------------*/
	if (chrome.webRequest) {
		/**
		 * Send a gadget server request to the panels, when pan_host is not devtools.
		 * @param {Object} details - chrome.webRequest onCompleted or onErrorOccurred details
		 */
		const panelGadgetListener = (details) => {
			if ((ConfigManager.pan_host || "devtools") === "devtools") {
				return;
			}
			(new RMsg("panel", "resource", {
				tabId: details.tabId,
				url: details.url,
				status: details.statusCode || 0,
				ip: details.ip || "",
			})).execute();
		};
		const panelGadgetFilter = {
			urls: [
				"*://w00g.kancolle-server.com/gadget_html5/js/*",
			],
		};
		chrome.webRequest.onCompleted.addListener(panelGadgetListener, panelGadgetFilter);
		chrome.webRequest.onErrorOccurred.addListener(panelGadgetListener, panelGadgetFilter);
	}

	/* On Web Storage (localStorage here) Changed
	Reload our ConfigManager as soon as possible on the key `config` changed,
	Instead of explicitly invoking `load` method everywhere.
	------------------------------------------*/
	window.addEventListener("storage", function({type, key, timeStamp, url, oldValue}) {
		//console.debug("storageEvent", {type, key, timeStamp, url});
		if(key === ConfigManager.keyName()) {
			const oldGameScale = JSON.parse(oldValue || "{}").api_gameScale;
			ConfigManager.load();
			console.debug("Reload ConfigManager caused by", (url || "").match(/\/\/[^\/]+\/([^\?]+)/)[1]);
			// The game page cannot see this event, send it the new scale, see dmm_takeover.js
			if(oldGameScale !== ConfigManager.api_gameScale) {
				chrome.tabs.query({ url: "*://play.games.dmm.com/*" }, function(tabs){
					tabs.forEach(tab => {
						chrome.tabs.sendMessage(tab.id, {
							action: "gameScale",
							scale: ConfigManager.api_gameScale
						}, () => {
							// A DMM tab without the takeover script has no listener: ignore
							void chrome.runtime.lastError;
						});
					});
				});
			}
		}
	});
	
	/* On Update Available
	This will avoid auto-restart when webstore update is available
	Officially handle the moment update is release and user is playing
	------------------------------------------*/
	delete localStorage.updateAvailable;
	chrome.runtime.onUpdateAvailable.addListener(function(details){
		localStorage.updateAvailable = details.version;
		
		ConfigManager.load();
		switch (ConfigManager.updateNotification) {
			case 2: // Open update status page
				chrome.windows.getCurrent(null, function(cwindow){
					chrome.tabs.create({
						windowId: cwindow.id,
						url: chrome.runtime.getURL("pages/update/index.html"),
						active: false
					});
				});
				break;
			case 3: // Just desktop notification
				chrome.notifications.clear("kc3kai_update");
				const notification = {
					type: "basic",
					iconUrl: chrome.runtime.getURL("assets/img/logo/128.png"),
					title: KC3Meta.term("UpdateNotifTitle").format(details.version),
					message: KC3Meta.term("UpdateNotifText"),
				};
				try {
					chrome.notifications.create("kc3kai_update", Object.assign({
						buttons: [
							{ title: KC3Meta.term("PageUpdateRestartNow") },
							{ title: KC3Meta.term("PageUpdateRestartLater") }
						],
						requireInteraction: true
					}, notification));
				} catch (e) {
					// Firefox throws on buttons and requireInteraction; a click still opens the update page
					chrome.notifications.create("kc3kai_update", notification);
				}
				break;
		}
	});
	
	// Chrome Desktop Notifications: Box Click
	chrome.notifications.onClicked.addListener(function(notificationId){
		if (notificationId == "kc3kai_update") {
			window.open("../../pages/update/index.html", "kc3_update_page");
			chrome.notifications.clear("kc3kai_update");
		}
	});
	
	// Chrome Desktop Notifications: Button Click
	chrome.notifications.onButtonClicked.addListener(function(notificationId, buttonIndex){
		if (notificationId == "kc3kai_update") {
			if (buttonIndex === 0) {
				reloadApp();
			} else {
				chrome.notifications.clear("kc3kai_update");
			}
		}
	});
	
	function reloadApp(){ chrome.runtime.reload(); }
	
	function isDMMFrame(url){
		return url.indexOf("/pages/game/dmm.html") > -1;
	}
	
	function isAPIFrame(url){
		return url.indexOf("/pages/game/api.html") > -1;
	}
	
	function isDevtools(url){
		return url.indexOf("/pages/devtools/") > -1;
	}
	
	function screenshotSpecialMode(tabId, response){
		if(ConfigManager.dmm_customize) {
			(new TMsg(tabId, "gamescreen", "getGamescreenOffset", {}, function(offset){
				(new KCScreenshot())
					.setCallback(response)
					.remoteStart(tabId, offset);
			})).execute();
		}
	}
	
	function detectFlashVersionString() {
		var plugin = navigator.plugins["Shockwave Flash"];
		var major = (plugin && plugin.description.split(" ")[2]) || "1";
		return major + ".0";
	}
	
})();
