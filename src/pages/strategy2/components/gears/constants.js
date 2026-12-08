var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.gearsConstants = (() => {
  "use strict";

  return {
    SETTINGS_KEY: "srGearList",
    DEFAULT_SETTINGS: {
      groupIconsByType: false,
      recentType: 1,
      types: {},
    },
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
    DAYS: [
      "sun",
      "mon",
      "tue",
      "wed",
      "thu",
      "fri",
      "sat",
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
  };
})();
