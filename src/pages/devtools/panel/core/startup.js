/* global KC3PanelApp */

/** Start of the managers and of the game tab. */
KC3PanelApp.startup = (() => {
  "use strict";

  const store = KC3PanelApp.store;

  // #region CONSTANTS

  const LANG_URL = "https://raw.githubusercontent.com/KC3Kai/kc3-translations/master/data/";

  const QUEST_META_URL = "https://raw.githubusercontent.com/KC3Kai/KC3Kai/develop/src/data/quests_meta.json";

  /** Seconds to wait for the game sound: there is no sound until the game is loaded */
  const MUTE_WAIT_MAX = 70;

  // #endregion CONSTANTS

  // #region MANAGERS

  const initManagers = () => {
    ConfigManager.load();
    KC3Master.init();
    RemodelDb.init();
    WhoCallsTheFleetDb.init("../../../");
    KC3Meta.init("../../../data/");
    KC3Master.loadAbyssalShips("../../../data/");
    KC3Meta.defaultIcon("../../../assets/img/ui/empty.png");
    KC3Meta.loadQuotes();
    PlayerManager.init();
    PlayerManager.loadConsumables();
    KC3ShipManager.load();
    KC3GearManager.load();
    KC3SortieManager.load();
    KC3Database.init();
    KC3Translation.execute();
    KC3QuestSync.init();
  };

  const fetchJson = (url) => fetch(url).then((response) => {
    if (!response.ok) {
      throw new Error(`${response.status} ${url}`);
    }
    return response.json();
  });

  /**
   * Get the newest quest texts of the current language, if the setting is on.
   * English is always the base, for quests without a translation.
   * @returns {Promise}
   */
  const updateQuestTexts = () => {
    if (!ConfigManager.checkLiveQuests) {
      return Promise.resolve();
    }
    const version = "?v=" + Date.now();
    const fetchQuests = (language) => fetchJson(`${LANG_URL}${language}/quests.json${version}`);
    const { language } = ConfigManager;
    return Promise.all([
      fetchQuests("en"),
      language === "en" ? null : fetchQuests(language),
    ]).then(([enQuests, ownQuests]) => {
      const liveQuests = ownQuests ? KC3Translation.extendQuests(enQuests, ownQuests) : enQuests;
      // A quest that is only in the local files stays
      const newQuests = Object.assign({}, KC3Meta._quests, liveQuests);
      if (JSON.stringify(newQuests) === JSON.stringify(KC3Meta._quests)) {
        return null;
      }
      KC3Meta._quests = newQuests;
      return fetchJson(QUEST_META_URL + version).then((newMeta) => {
        KC3Meta._questsMeta = newMeta;
      });
    }).catch((error) => console.warn("Live quest texts", error));
  };

  // #endregion MANAGERS

  // #region GAME TAB

  /**
   * Send a message to the background service.
   * @param {string} action
   * @param {Object} [params] - the game tab id is always added
   * @returns {Promise} the response
   */
  const callService = (action, params) => new Promise((resolve) => {
    (new RMsg("service", action, Object.assign({ tabId: KC3GameTab.id }, params), (response) => {
      // Not all actions answer: read the error, or Chrome prints it as "Unchecked"
      void chrome.runtime.lastError;
      resolve(response);
    })).execute();
  });

  const toggleSounds = () => callService("toggleSounds").then((isMuted) => {
    store.isMuted = !!isMuted;
    return store.isMuted;
  });

  /** Mute the tab; a second try if it was muted before and is now on. */
  const muteTab = () => toggleSounds().then((isMuted) => (isMuted ? null : toggleSounds()));

  /** A muted tab without sound can still play sounds later: mute it again at the first sound. */
  const muteAtFirstSound = () => {
    let seconds = 0;
    const timer = setInterval(() => {
      seconds += 1;
      callService("getTabInfo").then((tab) => {
        if (tab.audible) {
          clearInterval(timer);
          muteTab();
          return;
        }
        if (seconds >= MUTE_WAIT_MAX) {
          clearInterval(timer);
        }
      });
    }, 1000);
  };

  /** Read the state of the game tab, and mute it if the setting is on. */
  const followTab = () => {
    callService("getTabInfo").then((tab) => {
      if (!tab) {
        return;
      }
      localStorage.gameTabUrl = tab.url;
      if (tab.mutedInfo && tab.mutedInfo.muted) {
        store.isMuted = true;
        return;
      }
      if (!ConfigManager.mute_game_tab) {
        return;
      }
      muteTab();
      if (!tab.audible) {
        muteAtFirstSound();
      }
    });
  };

  const activateGame = () => callService("activateGame");

  // #endregion GAME TAB

  return {
    initManagers,
    updateQuestTexts,
    callService,
    toggleSounds,
    followTab,
    activateGame,
  };
})();
