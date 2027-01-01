/* global KC3PanelApp */

/** Actions that open other pages or use the clipboard. */
KC3PanelApp.services = (() => {
  "use strict";

  const SIMULATOR_URL = "https://kc3kai.github.io/kancolle-replay/simulator.html#";

  const BATTLE_LOGS_URL = "https://kc3kai.github.io/kancolle-replay/battleText.html#";

  const POPUP_FEATURES = "width=640,height=480,resizeable,scrollbars";

  /** Milliseconds that a notice stays on the screen */
  const NOTICE_DURATION = 2000;

  let noticeTimer = 0;

  let noticeCount = 0;

  /**
   * Open a Strategy Room tab.
   * @param {string} tabPath - tab id with parameters, for example `mstship-1`
   */
  const openStrategyRoom = (tabPath) => {
    (new RMsg("service", "strategyRoomPage", { tabPath })).execute();
  };

  const openShip = (masterId) => {
    if (masterId > 0) {
      openStrategyRoom(`mstship-${masterId}`);
    }
  };

  const openGear = (masterId) => {
    if (masterId > 0) {
      openStrategyRoom(`mstgear-${masterId}`);
    }
  };

  /**
   * Open a tool page with data in its URL hash.
   * @param {string} url
   * @param {string} name - window name, so a second call uses the same window
   * @param {Object} data
   * @param {boolean} isPopup
   */
  const openTool = (url, name, data, isPopup) => {
    const fullUrl = url + JSON.stringify(data);
    const page = window.open(fullUrl, name, isPopup ? POPUP_FEATURES : undefined);
    if (!page || page.closed) {
      return;
    }
    // An open window needs the new hash too
    page.location.replace(fullUrl);
    page.focus();
  };

  const openSimulator = (data, isPopup) => openTool(SIMULATOR_URL, "simulator", data, isPopup);

  const openBattleLogs = (data, isPopup) => openTool(BATTLE_LOGS_URL, "battle", data, isPopup);

  /**
   * URL of a file on the game server of the player.
   * @param {string} path
   * @returns {string}
   */
  const gameUrl = (path) => PlayerManager.hq.getServer().urlPrefix + path;

  /**
   * Show a short message on the panel. It pushes the message before it away.
   * @param {string} text
   * @param {string} [type=info] - icon and color: `info`, `done` or `failed`
   */
  const notify = (text, type = "info") => {
    clearTimeout(noticeTimer);
    noticeCount += 1;
    KC3PanelApp.store.notice = { id: noticeCount, text, type };
    noticeTimer = setTimeout(() => {
      KC3PanelApp.store.notice = null;
    }, NOTICE_DURATION);
  };

  /**
   * Copy a text. A DevTools panel cannot use `navigator.clipboard`.
   * @param {string} text
   * @returns {boolean} false if the browser did not let it
   */
  const copyText = (text) => {
    let isCopied = false;
    const onCopy = (event) => {
      event.preventDefault();
      event.clipboardData.setData("text/plain", text);
      isCopied = true;
    };
    document.addEventListener("copy", onCopy);
    document.execCommand("copy");
    document.removeEventListener("copy", onCopy);
    return isCopied;
  };

  return {
    openStrategyRoom,
    openShip,
    openGear,
    openSimulator,
    openBattleLogs,
    gameUrl,
    notify,
    copyText,
  };
})();
