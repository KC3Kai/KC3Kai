/* global KC3PanelApp */

/** Change of the language while the panel is open: load the texts again, then draw all boxes again. */
KC3PanelApp.language = (() => {
  "use strict";

  const { store, handlers } = KC3PanelApp;

  // #region CONSTANTS

  /** Settings that change the texts of the panel */
  const CONFIG_KEYS = [
    "language",
    "subtitle_lang",
    "info_eng_stype",
    "info_force_ship_lang",
    "info_troll",
  ];

  /** Events that make a box again from the data of the managers */
  const EVENTS = [
    "HQ",
    "Consumables",
    "ShipSlots",
    "GearSlots",
    "Timers",
    "Fleet",
    "Lbas",
  ];

  /** Keys of a view that have a text */
  const TEXT_KEYS = [
    "expTitle",
    "formationText",
    "formationTitle",
    "kind",
    "label",
    "left",
    "minimap",
    "name",
    "note",
    "rank",
    "shipName",
    "shipTitle",
    "speed",
    "status",
    "text",
    "tip",
    "title",
    "type",
  ];

  // #endregion CONSTANTS

  /** Values of `CONFIG_KEYS` that the panel shows now */
  let shown = "";

  const current = () => JSON.stringify(CONFIG_KEYS.map((key) => ConfigManager[key]));

  /**
   * Use only the texts of a new view. The numbers and icons stay: the game data can be newer than the view.
   * @param {*} before - view in the store
   * @param {*} after - the same view, made again
   * @returns {*} copy of `before` with the texts of `after`
   */
  const withNewTexts = (before, after) => {
    if (!before || !after || typeof before !== "object") {
      return before;
    }
    const entries = Object.entries(before).map(([key, value]) => {
      const isText = TEXT_KEYS.includes(key) && typeof value === "string" && typeof after[key] === "string";
      return [key, isText ? after[key] : withNewTexts(value, after[key])];
    });
    return Array.isArray(before) ? entries.map(([, value]) => value) : Object.fromEntries(entries);
  };

  /** Draw all boxes again with the loaded texts. It changes no game data and no selection. */
  handlers.LanguageChange = () => {
    KC3PanelApp.tooltips.close();
    store.languageTick += 1;
    KC3PanelApp.sortie.updateTexts();
    KC3PanelApp.activity.updateTexts();
    if (!store.isRunning) {
      return;
    }
    KC3PanelApp.updateSummaryTexts();
    EVENTS.forEach((name) => handlers[name]());
    KC3PanelApp.updateQuestViews();
  };

  const init = () => {
    shown = current();
  };

  /** After a change of the settings: load the texts again and draw, if the language is a different one. */
  const applyConfig = () => {
    const language = current();
    if (language === shown) {
      return;
    }
    shown = language;
    KC3Translation.reload();
    KC3Meta.loadQuotes();
    KC3Meta.reloadQuests();
    handlers.LanguageChange();
    // The newest quest texts come later
    KC3PanelApp.startup.updateQuestTexts().then(() => {
      if (store.isRunning) {
        KC3PanelApp.updateQuestViews();
      }
    });
  };

  return {
    init,
    applyConfig,
    withNewTexts,
  };
})();
