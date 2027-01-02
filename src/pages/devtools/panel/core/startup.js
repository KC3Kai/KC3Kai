/* global KC3PanelApp */

/** Start of the managers and of the game tab. */
KC3PanelApp.startup = (() => {
  "use strict";

  const store = KC3PanelApp.store;

  const { LANG_URL, QUEST_META_URL } = KC3PanelApp.constants;

  // #region CONSTANTS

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

  /**
   * Get the newest version of a JSON file, never the cached one.
   * @param {string} url
   * @returns {Promise<Object>}
   */
  const fetchJson = (url) => fetch(`${url}?v=${Date.now()}`).then((response) => {
    if (!response.ok) {
      throw new Error(`${response.status} ${url}`);
    }
    return response.json();
  });

  /**
   * Keep the old title hash of each quest whose text did not change.
   * The game uses quest IDs again: the newest hash can be for a quest that is not translated yet.
   * @param {Object} newMeta - newest quest meta by quest ID, this object is changed
   * @param {Object} oldQuests - quest texts before the update, by quest ID
   * @param {Object} newQuests - newest quest texts by quest ID
   */
  const keepOldHashes = (newMeta, oldQuests, newQuests) => {
    const oldMeta = KC3Meta._questsMeta;
    Object.keys(oldMeta).forEach((id) => {
      const oldQuest = oldQuests[id];
      const newQuest = newQuests[id];
      if (!oldMeta[id].hash || !newMeta[id] || !oldQuest || !newQuest) {
        return;
      }
      if (oldQuest.name !== newQuest.name || oldQuest.desc !== newQuest.desc) {
        return;
      }
      newMeta[id].hash = oldMeta[id].hash;
    });
  };

  /**
   * Get the newest quest texts.
   * English is always the base, for quests without a translation.
   * @param {string} language
   * @returns {Promise<Object>} quest texts by quest ID
   */
  const fetchQuests = (language) => {
    const enRequest = fetchJson(`${LANG_URL}en/quests.json`);
    if (language === "en") {
      return enRequest;
    }
    return Promise.all([
      enRequest,
      fetchJson(`${LANG_URL}${language}/quests.json`),
    ]).then(([enQuests, ownQuests]) => KC3Translation.extendQuests(enQuests, ownQuests));
  };

  /**
   * Use the newest quest meta.
   * @param {Object} oldQuests - quest texts before the update, by quest ID
   * @returns {Promise}
   */
  const updateQuestMeta = (oldQuests) => fetchJson(QUEST_META_URL).then((newMeta) => {
    keepOldHashes(newMeta, oldQuests, KC3Meta._quests);
    KC3Meta._questsMeta = newMeta;
  });

  /**
   * Use the newest quest texts, and get the meta only if a text changed.
   * @param {Object} liveQuests - quest texts by quest ID
   * @returns {?Promise}
   */
  const applyQuests = (liveQuests) => {
    const oldQuests = KC3Meta._quests;
    // A quest that is only in the local files stays
    const newQuests = Object.assign({}, oldQuests, liveQuests);
    if (JSON.stringify(newQuests) === JSON.stringify(oldQuests)) {
      return null;
    }
    KC3Meta._quests = newQuests;
    return updateQuestMeta(oldQuests);
  };

  /**
   * Update the quest texts of the current language, if the setting is on.
   * @returns {Promise}
   */
  const updateQuestTexts = () => {
    if (!ConfigManager.checkLiveQuests) {
      return Promise.resolve();
    }
    const language = ConfigManager.language;
    return fetchQuests(language)
      // The user can change the language before the answer comes
      .then((liveQuests) => (ConfigManager.language === language ? applyQuests(liveQuests) : null))
      .catch((error) => console.warn("Live quest texts", error));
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
