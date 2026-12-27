/* global KC3PanelApp */

(() => {
  "use strict";

  const store = KC3PanelApp.store;

  const handlers = KC3PanelApp.handlers;

  /** Stack of the last API error, to show the same error once */
  let lastErrorStack = null;

  /** Content of the error report file */
  let errorReport = {};

  // #region ERROR MODAL

  const showError = ({ title, message }, canDownload = false) => {
    store.errorModal = { title, message, canDownload };
  };

  handlers.CatBomb = (data) => {
    store.errorModal = null;
    if (ConfigManager.showCatBombs && data.title) {
      showError(data);
    }
  };

  handlers.Bomb201 = (data) => {
    store.errorModal = null;
    if (ConfigManager.showCatBombs) {
      showError(data);
    }
  };

  handlers.APIError = (data) => {
    store.errorModal = null;
    if (!ConfigManager.showApiError || (!ConfigManager.repeatApiError && lastErrorStack === data.stack)) {
      return;
    }
    lastErrorStack = data.stack;
    const manifest = chrome.runtime.getManifest();
    errorReport = {
      title: data.title,
      message: data.message,
      stack: data.stack,
      request: JSON.stringify(data.request),
      params: JSON.stringify(data.params),
      response: data.response,
      serverUtc: data.serverUtc,
      kc3Version: `${manifest.name} ${manifest.version}`,
      dmmPlay: localStorage.dmmplay,
      gameTabUrl: localStorage.gameTabUrl,
      userAgent: navigator.userAgent,
      utc: Date.now(),
    };
    showError(data, !!ConfigManager.detailedApiError);
  };

  /** Save the report of the last API error as a file. */
  KC3PanelApp.saveErrorReport = () => {
    const blob = new Blob([JSON.stringify(errorReport)], { type: "application/json;charset=utf-8" });
    saveAs(blob, `KC3-Error-${Math.floor(Date.now() / 1000)}.json`);
  };

  // #endregion ERROR MODAL

  // #region MESSAGE MODAL

  /**
   * General green message box.
   * @param {Object} data
   * @param {string} data.title - HTML
   * @param {string} [data.message] - HTML
   * @param {string} [data.link] - HTML of the link text
   * @param {Function} [data.onClick] - link action
   */
  handlers.ModalBox = (data) => {
    store.messageModal = data;
  };

  /** @param {number[]} data - counts of new ships and new gears */
  handlers.GameUpdate = ([ships, gears]) => {
    let message = KC3Meta.term("GameUpdateEquips").format(gears);
    if (ships > 0) {
      message = gears > 0
        ? KC3Meta.term("GameUpdateBoth").format(ships, gears)
        : KC3Meta.term("GameUpdateShips").format(ships);
    }
    handlers.ModalBox({
      title: KC3Meta.term("GameUpdateDetected"),
      message,
      link: KC3Meta.term("GameUpdateLink"),
      onClick: () => KC3PanelApp.services.openStrategyRoom("mstupdate"),
    });
  };

  /**
   * A step to weaken a boss or to open a map part is done.
   * @param {Object} data
   * @param {number} [data.api_m2] - battle result: the armor of the boss is broken
   * @param {number} [data.api_m_flag2] - home port: the game plays the sound of a done step
   */
  handlers.DebuffNotify = (data) => {
    const isPortNotice = data.api_m_flag2 > 0
      && (data.isRealEvent || !ConfigManager.pan_sfxnotify_eventonly);
    if (!data.api_m2 && !isPortNotice) {
      return;
    }
    handlers.ModalBox({
      title: KC3Meta.term("BossDebuffedTitle"),
      message: KC3Meta.term("BossDebuffedMessage").format(KC3Meta.term("BossDebuffedYes")),
    });
  };

  // #endregion MESSAGE MODAL
})();
