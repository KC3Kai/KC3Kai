(() => {
  "use strict";

  window.KC3StrategyConfig = {
    debug: {
      /** Ribbon type (1 or 2) to show on every ship; 0 shows the real ribbons */
      ribbon: 0,
    },
    ships: {
      filterLayout: [
        {
          group: "status",
          columns: [
            [
              "heartlock",
              "marriage",
              "sparkle",
              "fleet",
              "range",
              "speed",
            ],
            [
              "remodel",
              "modernization",
              "hp_mod",
              "asw_mod",
              "hp_4n",
              "opatk",
            ],
          ],
        },
        {
          group: "equipment",
          columns: [
            [
              "equip",
              "daihatsu",
              "spgear",
              "exslot",
              "exspgear",
            ],
          ],
        },
        {
          group: "display",
          columns: [
            [
              "pages",
              "scroll",
              "lock",
              "class",
              "tooltip",
              "dupe",
            ],
          ],
        },
      ],
      shipColumns: {
        order: [
          "id", "img", "lock",
          "marry",
          "class",
          "name", "ribbon", "sortno",
          "type", "lv",
          "morale",
          "hp", "fp", "tp", "aa", "ar", "as", "ev", "ls", "lk", "yasen",
          "fuel", "ammo", "cost", "sp", "rn", "ac",
          "equip",
        ],
        hidden: [
          "fuel",
          "ammo",
          "cost",
          "sp",
          "rn",
          "ac",
        ],
      },
    },
    locking: {
      filterLayout: [
        {
          group: "status",
          columns: [
            [
              "heartlock",
              "marriage",
              "sparkle",
              "fleet",
              "range",
              "speed",
            ],
            [
              "remodel",
              "modernization",
              "hp_mod",
              "asw_mod",
              "hp_4n",
              "opatk",
            ],
          ],
        },
        {
          group: "equipment",
          columns: [
            [
              "equipicons",
              "equip",
              "daihatsu",
              "spgear",
              "exslot",
              "exspgear",
            ],
          ],
        },
        {
          group: "display",
          columns: [
            [
              "taglocked",
              "lock",
            ],
          ],
        },
      ],
      shipColumns: {
        order: [
          "id", "img", "lock",
          "name", "ribbon", "sortno",
          "sally",
          "type", "lv",
          "hp", "fp", "tp", "aa", "ar", "as", "ev", "ls", "lk", "yasen",
          "ac",
          "equip",
        ],
      },
    },
  };

})();
