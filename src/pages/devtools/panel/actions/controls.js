/* global KC3PanelApp */

/** Actions of the control buttons, also used by the hotkeys. */
KC3PanelApp.controls = (() => {
  "use strict";

  const store = KC3PanelApp.store;

  const { callService, toggleSounds } = KC3PanelApp.startup;

  let isScreenshotPermitted = false;

  /** Reload the game frame. The game frame asks first, if the setting is on. */
  const reloadGame = () => {
    ConfigManager.loadIfNecessary();
    callService("reloadIframe", {
      text: KC3Meta.term("PanelReloadIframeConfirm"),
      ask: ConfigManager.api_askReload,
    });
  };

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
      return callService("screenshot", { playerName: PlayerManager.hq.name });
    }).then(() => {
      store.isTakingScreenshot = false;
    });
  };

  /**
   * Export the fleets: Alt copies the deck builder JSON, Ctrl is for the KC web tool.
   * @param {Event|Object} event
   */
  const exportFleets = ({ altKey, ctrlKey, metaKey }) => {
    if (altKey && KC3PanelApp.services.copyText(JSON.stringify(PlayerManager.prepareDeckbuilder()))) {
      return;
    }
    if (!altKey && (ctrlKey || metaKey)) {
      KC3ImageBuilder.exportCurrentFleets(undefined, "kcweb");
      return;
    }
    KC3ImageBuilder.exportCurrentFleets();
  };

  const fitScreen = () => callService("fitScreen");

  const reloadQuotes = () => callService("reloadMeta", { type: "Quotes" });

  const reloadQuests = () => {
    KC3Meta.reloadQuests();
    callService("reloadMeta", { type: "Quests" });
  };

  return {
    reloadGame,
    takeScreenshot,
    toggleSounds,
    toggleAlert: () => KC3PanelApp.taihaAlert.toggle(),
    exportFleets,
    fitScreen,
    reloadQuotes,
    reloadQuests,
  };
})();
