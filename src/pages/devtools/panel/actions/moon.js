/* global KC3PanelApp */

/** What only Moonlight has: boxes with pages, 4 layouts, and consumable groups to show or hide. */
KC3PanelApp.moon = (() => {
  "use strict";

  const store = KC3PanelApp.store;

  // #region CONSTANTS

  /** Page numbers of the first box, as in `RotationPage` */
  const PAGES = {
    MAIN: 1,
    TIMERS: 2,
    QUESTS: 3,
    HIDDEN: 4,
    STATS: 5,
  };

  /** Page numbers of the second box, as in `Rotation2Page` */
  const PAGES_SECOND = {
    MAIN: 1,
    TIMERS: 2,
    HIDDEN: 3,
    LAYOUTS: 4,
    CONSUMABLES: 5,
  };

  /** The layout from `pan_layout` that has its extended quests in the first box */
  const LAYOUT_TALL = 4;

  /** The layouts up to this number have their extended quests in the second box */
  const LAYOUT_WIDE = 2;

  /** Position of the ship tooltip by layout, for a normal ship and for an escort ship */
  const TIP_POSITIONS = {
    horizontal: {
      main: { my: "right-25 top", at: "right top" },
      escort: { my: "right-170 top", at: "right top" },
    },
    vertical: {
      main: { my: "right-105 top", at: "right top" },
      escort: { my: "right+60 top", at: "right top" },
    },
    compact: {
      main: { my: "right-35 top", at: "right top" },
      escort: { my: "right+135 top", at: "right top" },
    },
    tall: {
      main: { my: "right top", at: "right top", of: ".module.quests" },
      escort: { my: "right top", at: "right top", of: ".module.quests" },
    },
  };

  // #endregion CONSTANTS

  /** Read the selections of the user from the settings. */
  const applyConfig = () => {
    store.rotation = ConfigManager.RotationPage || PAGES.MAIN;
    store.rotation2 = ConfigManager.Rotation2Page || PAGES_SECOND.MAIN;
    store.isQuestExtended = !!ConfigManager.pan_moon_quest_extend;
    store.consumableGroups = [...ConfigManager.pan_moon_consumables];
  };

  // #region PAGES

  /**
   * Make the quest list longer, or give it its normal size.
   * @param {boolean} isExtended
   */
  const setQuestExtended = (isExtended) => {
    ConfigManager.isQuestExtended(isExtended);
    store.isQuestExtended = isExtended;
  };

  /**
   * Show a page of the first box.
   * @param {number} page - one of `PAGES`
   */
  const showPage = (page) => {
    ConfigManager.scrollSpecificPage(page);
    store.rotation = page;
    setQuestExtended(false);
  };

  /**
   * Show a page of the second box.
   * @param {number} page - one of `PAGES_SECOND`
   */
  const showPageSecond = (page) => {
    ConfigManager.scrollSpecific2Page(page);
    store.rotation2 = page;
    setQuestExtended(false);
  };

  /** Use the room of the main page for a longer quest list. */
  const extendQuests = () => {
    if (ConfigManager.pan_layout <= LAYOUT_WIDE) {
      showPageSecond(PAGES_SECOND.MAIN);
    }
    if (ConfigManager.pan_layout === LAYOUT_TALL) {
      showPage(PAGES.MAIN);
    }
    setQuestExtended(true);
  };

  // #endregion PAGES

  // #region LAYOUT

  /**
   * @param {number} layout - `pan_layout`: 1 to 4
   */
  const setLayout = (layout) => {
    ConfigManager.setLayout(layout);
    KC3PanelApp.layout.update();
    setQuestExtended(false);
  };

  /**
   * Position of the ship tooltip in the active layout.
   * @param {boolean} [isEscort]
   * @returns {Object} jQuery UI position
   */
  const tipPosition = (isEscort) =>
    (TIP_POSITIONS[store.layout] || TIP_POSITIONS.horizontal)[isEscort ? "escort" : "main"];

  // #endregion LAYOUT

  // #region CONSUMABLES

  /**
   * Show or hide a group of the consumables list.
   * @param {number} index - in `pan_moon_consumables`
   */
  const toggleConsumables = (index) => {
    ConfigManager.setConsumables(index);
    store.consumableGroups = [...ConfigManager.pan_moon_consumables];
  };

  const hideAllConsumables = () => {
    store.consumableGroups.forEach((isShown, index) => {
      if (isShown) {
        toggleConsumables(index);
      }
    });
  };

  // #endregion CONSUMABLES

  return {
    PAGES,
    PAGES_SECOND,
    applyConfig,
    showPage,
    showPageSecond,
    extendQuests,
    setLayout,
    tipPosition,
    toggleConsumables,
    hideAllConsumables,
  };
})();
