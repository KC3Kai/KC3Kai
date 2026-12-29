var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.shipListConstants = (() => {
  "use strict";

  return {
    SETTINGS_KEYS: {
      ships: "srShiplist",
      locking: "srLocking",
    },
    DEFAULT_VIEW: {
      equip: 0,
      equipicons: true,
      page: false,
      scroll: false,
      lock: 0,
      ctype: false,
      tooltip: false,
    },
    COLUMNS: {
      ships: {
        order: [
          "id",
          "img",
          "lock",
          "marry",
          "class",
          "name",
          "ribbon",
          "sortno",
          "type",
          "lv",
          "morale",
          "hp",
          "fp",
          "tp",
          "aa",
          "ar",
          "as",
          "ev",
          "ls",
          "lk",
          "yasen",
          "fuel",
          "ammo",
          "cost",
          "sp",
          "rn",
          "ac",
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
      locking: {
        order: [
          "id",
          "img",
          "lock",
          "class",
          "name",
          "ribbon",
          "sortno",
          "sally",
          "type",
          "lv",
          "hp",
          "fp",
          "tp",
          "aa",
          "ar",
          "as",
          "ev",
          "ls",
          "lk",
          "yasen",
          "ac",
          "equip",
        ],
      },
    },
    /** Columns that stay first: the ship icon has no header cell. */
    COLUMNS_FIXED: [
      "id",
      "img",
      "lock",
      "marry",
    ],
    /** Columns that move together with the name: the rows have no `sortno` cell. */
    COLUMNS_NAME: [
      "name",
      "ribbon",
      "sortno",
    ],
    FILTER_LAYOUTS: {
      ships: [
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
      locking: [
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
              // "equipicons",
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
              "class",
              "tooltip",
              "dupe",
            ],
          ],
        },
      ],
    },
  };
})();
