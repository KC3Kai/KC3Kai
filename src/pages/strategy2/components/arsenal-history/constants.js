var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.arsenalHistoryConstants = (() => {
  "use strict";

  /** Resource inputs: filter key, record field, and icon. */
  const RESOURCES = [
    { key: "fuel", field: "rsc1", icon: "fuel" },
    { key: "ammo", field: "rsc2", icon: "ammo" },
    { key: "steel", field: "rsc3", icon: "steel" },
    { key: "bauxite", field: "rsc4", icon: "bauxite" },
  ];

  return {
    RESOURCES,
    PAGE_SIZES: [
      50,
      30,
      25,
      20,
      15,
      10,
    ],
    VISIBLE_PAGES: 9,
    DATE_TIME_OPTIONS: {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    },
    /** Differences between the arsenal history pages. */
    MODES: {
      builds: {
        title: "ConstructionPageTitle",
        help: "ConstructionHelp",
        wiki: "Strategy-Room%3A-Construction",
        database: "build",
        itemsPerPage: 30,
        result: "ship",
        devmat: false,
        rscTitles: [
          "[=#<>]30~999",
          "[=#<>]30~999",
          "[=#<>]30~999",
          "[=#<>]30~999",
        ],
        rscDigits: 3,
        error: "Retrieving ship building history failed",
      },
      lscs: {
        title: "LargeShipConstrHistoryPageTitle",
        help: "LargeShipConstrHelp",
        wiki: "Strategy-Room%3A-LSC",
        database: "lscs",
        itemsPerPage: 30,
        result: "ship",
        devmat: true,
        rscTitles: [
          "[=#<>]1500~7000",
          "[=#<>]1500~7000",
          "[=#<>]2000~7000",
          "[=#<>]1000~7000",
        ],
        rscDigits: 4,
        error: "Retrieving large ship building history failed",
      },
      crafts: {
        title: "DevelopmentPageTitle",
        help: "DevelopmentHelp",
        wiki: "Strategy-Room%3A-Crafting",
        database: "devmt",
        itemsPerPage: 25,
        result: "gear",
        devmat: false,
        rscTitles: [
          "[=#<>]10~300",
          "[=#<>]10~300",
          "[=#<>]10~300",
          "[=#<>]10~300",
        ],
        rscDigits: 3,
        error: "Retrieving equipment crafting history failed",
      },
    },
    DEVMAT_OPTIONS: [
      1,
      20,
      100,
    ],
  };
})();
