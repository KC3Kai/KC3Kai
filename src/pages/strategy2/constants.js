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
