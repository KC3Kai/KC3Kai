/* global KC3PanelApp, modernScreenshot */

/** Actions of the control buttons, also used by the hotkeys. */
KC3PanelApp.controls = (() => {
  "use strict";

  const store = KC3PanelApp.store;

  const { callService, toggleSounds } = KC3PanelApp.startup;

  /** Milliseconds to wait for the answer of the game tab, which does not always come */
  const SCREENSHOT_TIMEOUT = 10000;

  /** These do not belong in the picture of the panel */
  const CLASSES_NOT_DRAWN = [
    "control_menu",
    "panel_notice",
  ];

  /**
   * Control buttons.
   * - name: end of the class name
   * - term: tooltip
   * - image: file name in assets/img/ui
   * - action: function of `KC3PanelApp.controls`
   * - hotkey: config key, if there is one
   */
  const BUTTONS = [
    { name: "reload_iframe", term: "PanelReloadIframe", image: "refreshif", action: "reloadGame", hotkey: "hotkey_reload_iframe" },
    { name: "ss1", term: "PanelScreenshot", image: "cam1", action: "takeScreenshot", hotkey: "hotkey_screenshot" },
    { name: "mute", term: "PanelToggleSounds", image: "mute", action: "toggleSounds", hotkey: "hotkey_mute" },
    { name: "alert_toggle", term: "PanelToggleAlert", image: "alert", action: "toggleAlert", hotkey: "hotkey_alert" },
    { name: "resize", term: "PanelFitWindow", image: "fit", action: "fitScreen" },
    { name: "export", term: "PanelExportToKCDB", image: "exportdeck", action: "exportFleets", hotkey: "hotkey_export" },
    { name: "ss_panel", term: "PanelMenuScreenshotPanel", image: "cam1", action: "takePanelScreenshot" },
    { name: "reload_quests", term: "PanelReloadQuests", image: "reload_quests", action: "reloadQuests" },
    { name: "reload_quotes", term: "PanelReloadQuotes", image: "reload_quotes", action: "reloadQuotes" },
  ];

  let isScreenshotPermitted = false;

  let isTakingPanelScreenshot = false;

  /** Reload the game frame. The game frame asks first, if the setting is on. */
  const reloadGame = () => {
    ConfigManager.loadIfNecessary();
    callService("reloadIframe", {
      text: KC3Meta.term("PanelReloadIframeConfirm"),
      ask: ConfigManager.api_askReload,
    });
  };

  const toggleAlert = () => KC3PanelApp.taihaAlert.toggle();

  /** @param {boolean} isSaved */
  const notifyScreenshot = (isSaved) => {
    KC3PanelApp.services.notify(
      KC3Meta.term(isSaved ? "PanelNoticeScreenshotSaved" : "PanelNoticeScreenshotFailed"),
      isSaved ? "done" : "failed"
    );
  };

  /**
   * Result of the game screenshot. Without the KC3 game page, the answer is the error, or null.
   * @param {*} response - undefined if nothing answers
   * @returns {boolean}
   */
  const isScreenshotSaved = (response) => response === null || !!(response && response.success);

  const takeScreenshot = () => {
    if (store.isTakingScreenshot) {
      return;
    }
    store.isTakingScreenshot = true;
    const permission = isScreenshotPermitted
      ? Promise.resolve({ value: true })
      : callService("checkPermission");
    permission.then((response) => {
      isScreenshotPermitted = !!(response && response.value);
      if (!isScreenshotPermitted) {
        KC3PanelApp.handlers.ModalBox({
          title: KC3Meta.term("PanelPermissionTitle"),
          message: KC3Meta.term("PanelPermissionMessage"),
        });
        return null;
      }
      return Promise.race([
        callService("screenshot", { playerName: PlayerManager.hq.name }),
        new Promise((resolve) => setTimeout(resolve, SCREENSHOT_TIMEOUT)),
      ]).then((response) => notifyScreenshot(isScreenshotSaved(response)));
    }).then(() => {
      store.isTakingScreenshot = false;
    });
  };

  /**
   * Draw the panel to an image. The browser cannot capture a DevTools panel.
   * @param {HTMLElement} wrapper
   * @returns {Promise<string>} data URL
   */
  const drawPanel = (wrapper) => modernScreenshot.domToPng(wrapper, {
    // Without the zoom of the panel, which is a part of the scale
    width: wrapper.offsetWidth,
    height: wrapper.offsetHeight,
    scale: window.devicePixelRatio * (parseFloat(document.body.style.zoom) || 1),
    backgroundColor: window.getComputedStyle(document.body).backgroundColor,
    style: {
      margin: "0",
      // Keeps `.wrapper_bg` above the background color
      isolation: "isolate",
    },
    filter: (node) => !CLASSES_NOT_DRAWN.some((name) => node.classList?.contains(name)),
    features: {
      restoreScrollPosition: true,
    },
  });

  /** Save an image of the panel; the background page uses the screenshot settings. */
  const takePanelScreenshot = () => {
    const wrapper = document.querySelector(".wrapper");
    if (isTakingPanelScreenshot || !wrapper) {
      return;
    }
    isTakingPanelScreenshot = true;
    // The button menu closes first
    new Promise((resolve) => setTimeout(resolve))
      .then(() => drawPanel(wrapper))
      .then((imageUrl) => callService("savePanelScreenshot", { imageUrl, playerName: PlayerManager.hq.name }))
      .then((response) => notifyScreenshot(!!(response && response.value)))
      .catch((error) => {
        console.error("Panel screenshot failed", error);
        notifyScreenshot(false);
      })
      .then(() => {
        isTakingPanelScreenshot = false;
      });
  };

  /**
   * Export the fleets: Alt copies the deck builder JSON, Ctrl is for the KC web tool.
   * @param {Event|Object} event
   */
  const exportFleets = ({ altKey, ctrlKey, metaKey }) => {
    const { services } = KC3PanelApp;
    if (altKey && services.copyText(JSON.stringify(PlayerManager.prepareDeckbuilder()))) {
      services.notify(KC3Meta.term("PanelNoticeFleetsCopied"), "done");
      return;
    }
    if (!altKey && (ctrlKey || metaKey)) {
      KC3ImageBuilder.exportCurrentFleets(undefined, "kcweb");
      return;
    }
    KC3ImageBuilder.exportCurrentFleets();
  };

  const fitScreen = () => callService("fitScreen");

  const notifyReload = () => KC3PanelApp.services.notify(KC3Meta.term("PanelNoticeReloadRequested"));

  const reloadQuotes = () => {
    callService("reloadMeta", { type: "Quotes" });
    notifyReload();
  };

  const reloadQuests = () => {
    KC3Meta.reloadQuests();
    callService("reloadMeta", { type: "Quests" });
    notifyReload();
  };

  return {
    BUTTONS,
    reloadGame,
    takeScreenshot,
    takePanelScreenshot,
    toggleSounds,
    toggleAlert,
    exportFleets,
    fitScreen,
    reloadQuotes,
    reloadQuests,
  };
})();
