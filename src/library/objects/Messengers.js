/* Messengers.js
KC3改 Messengers

Handles a message passed between KC3改 extension components.
https://developer.chrome.com/extensions/messaging
Instantiate to sends a single messages from current module to another.
Listening and receiving messages should be handled by the other module.

Sample Usage:

(new RMsg("gamescreen", "activate_game")).execute();

(new RMsg("service", "set_api_link", { swfsrc:"1234" }, function(response){
	console.log(response);
})).execute();

(new TMsg(123, "gamescreen", "activate_game")).execute();

(new TMsg(123, "gamescreen", "activate_game", { redirect: false }, function(response){
	console.log(response);
})).execute();

*/
(function(){
	"use strict";
	
	console.info("KC3改 Messengers loaded");
	
	// Error messages are safe to be ignored set by chrome later versions
	const chromeWarningsToIgnore = [
		"The message port closed before a response was received.",
		"A listener indicated an asynchronous response by returning true, but the message channel closed before a response was received"
	];
	// Firefox gives this when the listeners send no response (Chrome: "The message port closed...");
	// on Chrome it means that nothing listens, so keep that warning there
	if(typeof browser !== "undefined") {
		chromeWarningsToIgnore.push("Could not establish connection. Receiving end does not exist.");
	}
	const defaultCallback = function(response) {
		const lastError = chrome.runtime.lastError;
		const lastErrorMsg = (lastError || {}).message;
		if(lastErrorMsg && !chromeWarningsToIgnore.includes(lastErrorMsg))
			console.warn("Unexpected runtime.lastError: " + lastErrorMsg, lastError, response);
	};
	const defaultMessageHandler = function(request, sender, response) {
		if(request && (request.identifier || "").startsWith("kc3_")) {
			response(request, sender);
		}
		return true;
	};
	
	/* RUNTIME MESSAGE
	Send message to all components, which will only execute on "target"
	------------------------------------------*/
	window.RMsg = function(target, action, params, callback){
		// Compile params with required fields and sender's own data
		this.params = $.extend({
			identifier: "kc3_"+target,
			action: action
		}, params);
		
		// Save callback for later
		this.callback = (callback || defaultCallback);
		
		return true; // for async callbacks
	};
	
	RMsg.prototype.execute = function(){
		// Execute required Chrome APIs
		chrome.runtime.sendMessage(this.params, this.callback);
		return true; // for async callbacks
	};
	
	RMsg.addListener = function(messageHandler){
		return chrome.runtime.onMessage.addListener(messageHandler || defaultMessageHandler);
	};

	/* TAB MESSAGE
	Send message to a specific Chrome tab
	------------------------------------------*/
	window.TMsg = function(tabId, target, action, params, callback){
		// Remember tabId to send it to
		this.tabId = tabId;
		
		// Compile params with required fields and sender's own data
		this.params = $.extend({
			identifier: "kc3_"+target,
			action: action
		}, params);
		
		// Save callback for later
		this.callback = (callback || defaultCallback);
		
		return true; // for async callbacks
	};
	
	TMsg.prototype.execute = function(){
		// Send plain data as Chrome does (JSON): Firefox clones the message
		// and refuses functions, such as the methods of a sent ConfigManager
		chrome.tabs.sendMessage(this.tabId, JSON.parse(JSON.stringify(this.params)), this.callback);
		return true; // for async callbacks
	};

	/**
	 * The game tab of this panel page, and the host of the panel.
	 * DevTools gives the inspected tab; the embed and popup hosts get
	 * `?host=` and `?tabId=` in the page URL.
	 * @type {{host: string, id: number, isHost: function(): boolean}}
	 */
	window.KC3GameTab = (() => {
		const query = new URLSearchParams(window.location.search);
		const host = query.get("host") || "devtools";
		const id = chrome.devtools
			? chrome.devtools.inspectedWindow.tabId
			: Number(query.get("tabId"));
		return {
			host,
			id,
			/** @returns {boolean} true if the config selects this page as the panel host */
			isHost: () => (ConfigManager.pan_host || "devtools") === host,
		};
	})();

})();