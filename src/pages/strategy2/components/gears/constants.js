var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.gearsConstants = (() => {
  "use strict";

  return {
    SETTINGS_KEY: "srGearList",
    DEFAULT_SETTINGS: {
      groupIconsByType: false,
      recentType: 1,
      types: {},
      filterMode: "default",
      recentCategory: "",
    },
    /** Cards shown at once when the list changes. */
    BATCH_FIRST: 20,
    /** Cards added per frame after the first batch. */
    BATCH_SIZE: 50,
    ALL_PROPERTIES: [
      "sc",
      "fp",
      "tp",
      "aa",
      "ar",
      "as",
      "ev",
      "ls",
      "dv",
      "ht",
      "rn",
      "or",
      "dc",
      "dp",
      "ap",
      "rk",
      "rm",
      "hk",
    ],
    /** Stats that only show an icon, without a value. */
    FLAG_PROPERTIES: [
      "rk",
      "rm",
      "dc",
      "dp",
      "ap",
    ],
    /** Sorters hidden for "all" types; there are too many sorters. */
    ALL_TYPES_HIDDEN: [
      "sc",
      "rk",
      "hk",
      "dc",
      "dp",
      "ap",
      "rm",
    ],
    EXTRA_SORTERS: [
      "overall",
      "type",
      "total",
      "ingame",
    ],
    STAT_TERMS: {
      fp: "ShipFire",
      tp: "ShipTorpedo",
      aa: "ShipAntiAir",
      ar: "ShipArmor",
      as: "ShipAsw",
      ev: "ShipEvasion",
      ls: "ShipLos",
      dv: "ShipBombing",
      ht: "ShipAccuracy",
      rn: "ShipLength",
      or: "ShipRadius",
      hk: "ShipGearEvadeAAFire",
      rk: "ShipGearAntiLand",
      rm: "ShipGearHighAltitude",
      dc: "ShipGearDepthCharge",
      dp: "ShipGearDCProjector",
      ap: "ShipGearSubArmorPen",
    },
    EXTRA_SORTER_TERMS: {
      overall: ["EquipmentListSortBySumOption", "EquipmentListSortBySumTip"],
      type: ["EquipmentListSortByTypeOption", "EquipmentListSortByTypeTip"],
      total: ["EquipmentListSortByTotalOption", "EquipmentListSortByTotalTip"],
      ingame: ["EquipmentListSortByGameOption", "EquipmentListSortByGameTip"],
    },
    /** Sorters shown first, in this order: in-game, total, sum, type. */
    LEAD_SORTERS: [
      "ingame",
      "total",
      "overall",
      "type",
    ],
    /** Icon order when icons are grouped by type. */
    GROUPED_TYPES: [
      1,
      2,
      3,
      4,
      16,
      15,
      30,
      5,
      6,
      45,
      60,
      7,
      58,
      39,
      40,
      59,
      8,
      46,
      9,
      10,
      51,
      50,
      43,
      21,
      22,
      33,
      37,
      48,
      49,
      47,
      38,
      56,
      57,
      44,
      17,
      18,
      11,
      42,
      20,
      36,
      52,
      25,
      34,
      14,
      35,
      19,
      31,
      12,
      13,
      23,
      27,
      24,
      54,
      55,
      32,
      29,
      28,
      26,
    ],
    DEFAULT_COMPARE: {
      // main guns
      t1: "fp",
      t2: "fp",
      t3: "fp",
      // secondary
      t4: "fp",
      // torpedo
      t5: "tp",
      // fighter
      t6: "aa",
      // dive bomber
      t7: "dv",
      // torpedo bomber
      t8: "tp",
      // scout
      t9: "ls",
      // seaplane, default to overall stat
      t10: "overall",
      // radar
      t11: "overall",
      // type 3 shell
      t12: "aa",
      // AP
      t13: "fp",
      // dam con
      t14: "overall",
      // AA gun
      t15: "aa",
      t16: "aa",
      // ASW
      t17: "as",
      t18: "as",
      // engine
      t19: "ev",
      // landing craft
      t20: "overall",
      // autogyro
      t21: "as",
      // ASW patrol
      t22: "overall",
      // bulge
      t23: "ar",
      // searchlight
      t24: "ls",
      // drum
      t25: "overall",
      // repair facility
      t26: "overall",
      // star shell
      t27: "overall",
      // fleet command facility
      t28: "overall",
      // skilled aircraft personnel
      t29: "overall",
      // AAFD
      t30: "aa",
      // WG42
      t31: "overall",
      // skilled lookout
      t32: "overall",
      // flying boat
      t33: "overall",
      // combat ration
      t34: "overall",
      // underway replenishment
      t35: "overall",
      // land tank
      t36: "overall",
      // land base bomber
      t37: "overall",
      // land base interceptor (navy)
      t38: "ht",
      // jet bomber (keiun)
      t39: "dv",
      // jet bomber (kikka)
      t40: "dv",
      // transport material
      t41: "overall",
      // submarine radar
      t42: "ev",
      // seaplane fighter
      t43: "aa",
      // land base fighter (army)
      t44: "aa",
      // night fighter
      t45: "aa",
      // night torpedo bomber
      t46: "tp",
      // ASW land base bomber
      t47: "as",
      // land base assault
      t48: "overall",
      // land base heavy bomber
      t49: "dv",
      // night recon
      t50: "ht",
      // night seaplane bomber
      t51: "dv",
      // army units
      t52: "overall",
      // smoke generator
      t54: "overall",
      // barrage balloon
      t55: "overall",
      // land base jet fighter
      t56: "aa",
      // land base canard interceptor
      t57: "aa",
      // night dive bomber
      t58: "dv",
      // flying wing jet bomber
      t59: "dv",
      // jet fighter
      t60: "aa",
      // all types
      tall: "type",
    },
    /** Sort frame of the in-game "all" option. */
    SORT_ICON_ALL: 70,
    /** Sort frame of the computed "other" main: [全装備]. */
    SORT_ICON_OTHER: 85,
    /**
     * In-game equipment filter: main categories, each with sub categories
     * of icon types. Kept by hand; the game hard-codes it. Types in no main
     * go to a computed "other" main, one sub per type.
     *
     * - `id`: stable string used in the route (`cat`) and the
     *   saved settings; do not reuse a removed id.
     * - `icon`: frame of the game's sort sprite
     *   (`assets/img/common_sort/<icon>.png`).
     * - `types`: icon types (`api_type[3]`).
     * - `subs` of a sub: optional gear types (`api_type[2]`); the sub keeps
     *   only items of those types.
     *
     * @type {{
     *   id: string,
     *   icon: number,
     *   subs: {
     *     id: string,
     *     icon: number,
     *     types: number[],
     *     subs?: number[],
     *   }[],
     * }[]}
     */
    INGAME_CATEGORIES: [
      {
        id: "fighter",
        icon: 72,
        subs: [
          {
            id: "day",
            icon: 107,
            types: [
              6, // Fighter
            ],
          },
          {
            id: "night",
            icon: 109,
            types: [
              45, // Night Fighter
            ],
          },
        ],
      },
      {
        id: "bomber",
        icon: 88,
        subs: [
          {
            id: "dive",
            icon: 149,
            types: [
              7, // Dive Bomber
              39, // Jet Fighter-Bomber (Keiun)
              40, // Jet Fighter-Bomber (Kikka)
            ],
          },
          {
            id: "torpedo",
            icon: 151,
            types: [
              8, // Torpedo Bomber
            ],
          },
          {
            id: "night_dive",
            icon: 153,
            types: [
              58, // Night Dive Bomber
            ],
          },
          {
            id: "night_torpedo",
            icon: 155,
            types: [
              46, // Night Torpedo Bomber
            ],
          },
        ],
      },
      {
        id: "seaplane",
        icon: 90,
        subs: [
          {
            id: "recon",
            icon: 157,
            types: [
              10, // Seaplane
              50, // Night Seaplane Recon
            ],
            subs: [
              10, // Recon Seaplane
            ],
          },
          {
            id: "carrier_recon",
            icon: 159,
            types: [
              9, // Recon
            ],
            subs: [
              9, // Carrier-Based Recon
              94, // Carrier-Based Recon (II)
            ],
          },
          {
            id: "bomber",
            icon: 161,
            types: [
              10, // Seaplane
              51, // Night Seaplane Bomber
            ],
            subs: [
              11, // Seaplane Bomber
            ],
          },
          {
            id: "fighter",
            icon: 163,
            types: [
              43, // Seaplane Fighter
            ],
          },
          {
            id: "rotorcraft",
            icon: 165,
            types: [
              21, // Rotorcraft
              22, // Anti-Sub Patrol
            ],
          },
        ],
      },
      {
        id: "gun",
        icon: 92,
        subs: [
          {
            id: "small",
            icon: 167,
            types: [
              1, // Small Cal. Main Gun
            ],
          },
          {
            id: "medium",
            icon: 169,
            types: [
              2, // Medium Cal. Main Gun
            ],
          },
          {
            id: "large",
            icon: 171,
            types: [
              3, // Large Cal. Main Gun
            ],
          },
        ],
      },
      {
        id: "shell",
        icon: 94,
        subs: [
          {
            id: "ap",
            icon: 173,
            types: [
              13, // AP Shell
            ],
          },
          {
            id: "aa",
            icon: 175,
            types: [
              12, // AA Shell
            ],
          },
          {
            id: "star",
            icon: 177,
            types: [
              27, // Star Shell
            ],
          },
        ],
      },
      {
        id: "secondary",
        icon: 96,
        subs: [
          {
            id: "gun",
            icon: 179,
            types: [
              4, // Secondary Gun
            ],
          },
          {
            id: "dual_purpose",
            icon: 181,
            types: [
              16, // Dual Purpose Gun
            ],
          },
          {
            id: "aa_gun",
            icon: 183,
            types: [
              15, // AA Machine Gun
            ],
          },
          {
            id: "aa_director",
            icon: 185,
            types: [
              30, // AA Fire Director
            ],
          },
        ],
      },
      {
        id: "torpedo",
        icon: 98,
        subs: [
          {
            id: "ship",
            icon: 187,
            types: [
              5, // Torpedo
            ],
            subs: [
              5, // Torpedo
            ],
          },
          {
            id: "midget",
            icon: 189,
            types: [
              5, // Torpedo
            ],
            subs: [
              22, // Midget Submarine
            ],
          },
          {
            id: "submarine",
            icon: 191,
            types: [
              5, // Torpedo
            ],
            subs: [
              32, // Submarine Torpedo
            ],
          },
        ],
      },
      {
        id: "asw",
        icon: 100,
        subs: [
          {
            id: "sonar",
            icon: 193,
            types: [
              18, // Sonar
            ],
          },
          {
            id: "depth_charge",
            icon: 195,
            types: [
              17, // Depth Charge
            ],
          },
        ],
      },
      {
        id: "radar",
        icon: 102,
        subs: [
          {
            id: "small",
            icon: 197,
            types: [
              11, // Radar
            ],
            subs: [
              12, // Small Radar
            ],
          },
          {
            id: "large",
            icon: 199,
            types: [
              11, // Radar
            ],
            subs: [
              13, // Large Radar
              93, // Large Radar (2)
            ],
          },
          {
            id: "submarine",
            icon: 201,
            types: [
              42, // Submarine Equipment
            ],
          },
        ],
      },
      {
        id: "transport",
        icon: 73,
        subs: [
          {
            id: "landing_craft",
            icon: 111,
            types: [
              20, // Landing Craft
            ],
          },
          {
            id: "tank",
            icon: 113,
            types: [
              36, // Amphibious Tank
            ],
          },
          {
            id: "cargo",
            icon: 115,
            types: [
              25, // Supply Container
              52, // Landing Force
            ],
          },
        ],
      },
      {
        id: "crew",
        icon: 75,
        subs: [
          {
            id: "ration",
            icon: 117,
            types: [
              34, // Combat Ration
            ],
          },
          {
            id: "repair",
            icon: 119,
            types: [
              14, // Emergency Repair
            ],
          },
          {
            id: "ship",
            icon: 121,
            types: [
              32, // Ship Personnel
            ],
          },
          {
            id: "support",
            icon: 123,
            types: [
              29, // Aviation Personnel
              35, // Supplies
            ],
          },
        ],
      },
      {
        id: "landbase",
        icon: 77,
        subs: [
          {
            id: "attack",
            icon: 125,
            types: [
              37, // LB Attacker
              44, // LB Fighter
              47, // LB Anti-Sub Patrol
              48, // LB Assault Aircraft
              59, // Flying Wing Jet Bomber
            ],
            subs: [
              47, // LB Attacker
              91, // Ho229 (KC3Meta.specialEquipTypeMap, api_type[2] 57)
            ],
          },
          {
            id: "fighter",
            icon: 127,
            types: [
              38, // LB Interceptor
              44, // LB Fighter
              56, // LB Jet Fighter
              57, // LB Canard Interceptor
              60, // Jet Fighter
            ],
            subs: [
              48, // LB Interceptor/Fighter
              56, // Jet Fighter
            ],
          },
          {
            id: "recon",
            icon: 129,
            types: [
              9, // Recon
              33, // Large Flying Boat
              49, // LB Heavy Bomber
            ],
            subs: [
              41, // Large Flying Boat
              49, // LB Recon Aircraft
              53, // Large LB Aircraft
            ],
          },
        ],
      },
      {
        id: "hull",
        icon: 79,
        subs: [
          {
            id: "engine",
            icon: 131,
            types: [
              19, // Engine
            ],
          },
          {
            id: "armor",
            icon: 133,
            types: [
              23, // Armor
            ],
          },
        ],
      },
      {
        id: "special",
        icon: 81,
        subs: [
          {
            id: "searchlight",
            icon: 135,
            types: [
              24, // Searchlight
            ],
          },
          {
            id: "anti_ground",
            icon: 137,
            types: [
              31, // Anti-Ground
            ],
          },
          {
            id: "smoke",
            icon: 139,
            types: [
              54, // Smoke Generator
              55, // Barrage Balloon
            ],
          },
          {
            id: "command",
            icon: 141,
            types: [
              26, // Ship Repair Facility
              28, // Command Facility
            ],
          },
        ],
      },
    ],
  };
})();
