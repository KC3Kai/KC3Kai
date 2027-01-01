(() => {
  "use strict";

  _gaq.push(["_trackEvent", "DevTools Opened", "clicked"]);

  // #region CONSTANTS

  /** The release build replaces this name with "KanColle" */
  const PANEL_NAME_MAIN = "DevKC3Kai";

  const PANEL_NAME_RECORDER = "KCSAPI";

  const PANEL_ICON = "../../assets/img/logo/16.png";

  const PATH_FAIL = "pages/devtools/fail.html";

  const PATH_RECORDER = "pages/devtools/recorder/recorder.html";

  // #endregion CONSTANTS

  /**
   * Add a tab to the DevTools.
   * @param {string} name - Title of the tab
   * @param {string} path - Page of the tab, from the extension root
   */
  const createPanel = (name, path) => {
    const promise = chrome.devtools.panels.create(name, PANEL_ICON, path);

    // Some browsers return no promise
    if (!promise) {
      return;
    }

    promise
      .then((panel) => {
        console.debug("DevTools panel creating promised", panel);
      })
      .catch((error) => {
        console.error("DevTools panel creating " + path, error);
      });
  };

  $(() => {
    // Firefox shows the panel embedded in the game page, so no DevTools tabs
    if (BrowserHelper.isFirefox()) {
      return;
    }

    try {
      ConfigManager.load();
      createPanel(PANEL_NAME_MAIN, ConfigManager.panelPath());

      if (ConfigManager.apiRecorder) {
        createPanel(PANEL_NAME_RECORDER, PATH_RECORDER);
      }
    } catch (error) {
      createPanel(PANEL_NAME_MAIN, PATH_FAIL);
      console.error("DevTools panel initializing", error);
    }
  });
})();
