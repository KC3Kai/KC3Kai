var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.constants = (() => {
  "use strict";

  window.KC3Strategy2 = window.KC3Strategy2 || {
    components: {},
    pages: {},
    utils: {},
    constants: {},
  };

  /**
   * Special remodel materials: useitem icon id and RemodelDb remodel info field,
   * in the order the classic blueprints tab lists them.
   * Update RemodelDb.js and this list when a new material is implemented in-game.
   * @type {Array<[number, string]>}
   */
  const REMODEL_MATERIALS = [
    [58, "blueprint"],
    [65, "catapult"],
    [78, "report"],
    [75, "gunmat"],
    [77, "airmat"],
    [94, "armmat"],
    [100, "techmat"],
    [701, "boiler"],
    [104, "arsenalmat"],
    [702, "slosmax"],
    [703, "t21radars4"],
    [704, "t22radars4"],
    [705, "subradars"],
    [706, "t0seaplanes4"],
    [707, "t13radars8"],
    [708, "aa25triples2"],
    [709, "gun127ck2s4"],
  ];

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
    /** @see REMODEL_MATERIALS */
    REMODEL_MATERIALS,
    /**
     * Remodel cost tooltip items: the arsenal material after the radars,
     * then screws, devmats and torches. Icon is a useitem id or an image path.
     * @type {Array<[number|string, string]>}
     */
    REMODEL_TOOLTIP_ITEMS: [
      ...REMODEL_MATERIALS.filter(([, field]) => field !== "arsenalmat"),
      [104, "arsenalmat"],
      ["/assets/img/client/screws.png", "screw"],
      ["/assets/img/client/devmat.png", "devmat"],
      ["/assets/img/client/ibuild.png", "torch"],
    ],
  };
})();
