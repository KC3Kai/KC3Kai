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
  };
})();
