var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.constants = (() => {
  "use strict";

  window.KC3Strategy2 = window.KC3Strategy2 || {
    components: {},
    pages: {},
    utils: {},
    constants: {},
  };

  return {
    DEBUG: {
      /** Ribbon type (1 or 2) to show on every ship; 0 shows the real ribbons */
      ribbon: 0,
    },
    DEFAULT_TAB: "profile",
    MENU_GROUPS: [
      {
        title: "TabTopMenuPlayer",
        pages: [
          "profile",
          "screenshots",
          "resources",
          "consumables",
          "experience",
          "showcase",
          "ledger",
          "databackup",
        ],
      },
      {
        title: "TabTopMenuShips",
        pages: [
          "ships",
          "builds",
          "lscs",
          "docking",
          "expcalc",
          "badge",
          "blueprints",
        ],
      },
      {
        title: "TabTopMenuEquipment",
        pages: [
          "gears",
          "crafts",
          "aircraft",
          "akashi",
        ],
      },
      {
        title: "TabTopMenuFleet",
        pages: [
          "fleet",
          "locking",
        ],
      },
      {
        title: "TabTopMenuQuests",
        pages: [
          "flowchart",
          "shipquests",
        ],
      },
      {
        title: "TabTopMenuBattles",
        pages: [
          "maps",
          "events",
          "encounters",
          "pvp",
          "shipdrop",
          "eventstats",
        ],
      },
      {
        title: "TabTopMenuExpeditions",
        pages: [
          "expedpast",
          "expedscorer",
          "expedtable",
        ],
      },
      {
        title: "TabTopMenuLibrary",
        pages: [
          "mstupdate",
          "mstship",
          "mstgear",
          "compare",
          "gunfits",
          "jukebox",
        ],
      },
      {
        // Shown only with the `devOnlyPages` setting, like the classic room
        title: "Dev-Only",
        devOnly: true,
        pages: [
          "logger",
          "translations",
          "quotes",
          "iconmaker",
          "mapmarkers",
          "storage",
          "playground",
        ],
      },
    ],
    /** Items per page of the paged lists, before the user picks one; in both lists. */
    PAGE_SIZE_DEFAULT: 20,
    /** Items per page choices of the paged lists, largest first. */
    PAGE_SIZES_COMMON: [
      100,
      50,
      30,
      25,
      20,
      15,
      10,
    ],
    /** Items per page choices of the maps and events sortie logs, largest first. */
    PAGE_SIZES_MAPS: [
      100,
      50,
      20,
      10,
      5,
    ],
    /** Options shown in a picker dropdown at most, and recent picks kept. */
    PICKER_OPTIONS_MAX: 10,
    /** First event world with the casual difficulty (Winter 2018); game `diff` values shift +1 from here. */
    CASUAL_IMPL_WORLD: 41,
    /**
     * Event difficulties, lowest first. From CASUAL_IMPL_WORLD the game `diff` is index + 1
     * (casual 1 .. hard 4); before it, casual does not exist and `diff` is index (easy 1 .. hard 3).
     */
    DIFFICULTIES: [
      "casual",
      "easy",
      "normal",
      "hard",
    ],
    /** Weekday keys by JS `getDay()` index, as in `akashi.json`. */
    WEEKDAY_KEYS: [
      "sun",
      "mon",
      "tue",
      "wed",
      "thu",
      "fri",
      "sat",
    ],
    /** Weekday display order, Monday first: JS `getDay()` indexes. */
    WEEKDAY_ORDER: [
      1,
      2,
      3,
      4,
      5,
      6,
      0,
    ],
  };
})();
