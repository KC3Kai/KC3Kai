var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.showcaseConstants = (() => {
  "use strict";

  return {
    EXPORT_SITE_HOST: "https://export.kc3.moe",
    /** Ship type boxes in display order, top 6 leveled ships per box. */
    SHIP_BOXES: [
      { key: "bb", term: "ShowcaseShipTypeBB" },
      { key: "fbb", term: "ShowcaseShipTypeFBB" },
      { key: "bbv", term: "ShowcaseShipTypeBBV" },
      { key: "cv", term: "ShowcaseShipTypeCV" },
      { key: "cvl", term: "ShowcaseShipTypeCVL" },
      { key: "ca", term: "ShowcaseShipTypeCA" },
      { key: "cav", term: "ShowcaseShipTypeCAV" },
      { key: "cl", term: "ShowcaseShipTypeCL" },
      { key: "clt", term: "ShowcaseShipTypeCLT" },
      { key: "dd", term: "ShowcaseShipTypeDD" },
      { key: "ss", term: "ShowcaseShipTypeSS" },
      { key: "ax", term: "ShowcaseShipTypeAX" },
    ],
    /** Ship type id to box key. */
    STYPE_BOXES: {
      9: "bb",
      10: "bbv",
      8: "fbb",
      18: "cv",
      11: "cv",
      7: "cvl",
      5: "ca",
      6: "cav",
      3: "cl",
      2: "dd",
      4: "clt",
      13: "ss",
      14: "ss",
      20: "ax",
      21: "ax",
      17: "ax",
      19: "ax",
      16: "ax",
      22: "ax",
    },
    MAX_SHIPS_PER_BOX: 6,
    MAX_GEARS_PER_BOX: 4,
    EQUIP_TYPES: {
      "t2": {
        name: "Medium Guns",
        order: "fp",
      },
      "t3": {
        name: "Heavy Guns",
        order: "fp",
      },
      "t4": {
        name: "Secondary Guns",
        order: "fp",
      },
      "t16": {
        name: "High-Angles",
        order: "aa",
      },
      "t5": {
        name: "Torpedos",
        order: "tp",
      },
      "t6": {
        name: "Fighters",
        order: "aa",
      },
      "t7": {
        name: "Dive Bombers",
        order: "dv",
      },
      "t8": {
        name: "Torpedo Bombers",
        order: "tp",
      },
      "t9": {
        name: "Recon Planes",
        order: "ls",
      },
      "t_jet": {
        name: "Jet Planes",
        nameTypeIdx: 1,
        nameTypeId: 40,
        order: "dv",
        types: [
          39,
          40,
        ],
      },
      "t_lbaa": {
        name: "LB Attackers",
        nameTypeIdx: 0,
        nameTypeId: 21,
        order: "tp",
        types: [
          37,
          48,
          49,
          47,
        ],
      },
      "t_lbfi": {
        name: "LB Fighters",
        nameTypeIdx: 0,
        nameTypeId: 22,
        order: "aa",
        types: [
          38,
          44,
          56,
          57,
        ],
      },
      "t11": {
        name: "Radars",
        order: "ht",
      },
      "t10": {
        name: "Seaplanes",
        order: "ls",
        types: [
          10,
          43,
          33,
        ],
      },
      "t19": {
        name: "Turbines",
        order: "ev",
      },
      "t_asw": {
        name: "Anti-Submarine",
        nameTypeIdx: 0,
        nameTypeId: 7,
        order: "as",
        types: [
          17,
          18,
          21,
          22,
        ],
      },
      "t_shells": {
        name: "Shells",
        types: [
          12,
          13,
        ],
      },
      "t_night": {
        name: "Night Gear",
        types: [
          24,
          27,
          50,
          45,
          46,
          32,
        ],
      },
      "t_dlc": {
        name: "Landing Craft",
        nameTypeIdx: 2,
        nameTypeId: 24,
        types: [
          20,
          36,
          25,
          52,
        ],
      },
      "t_other1": {
        name: "Other",
        types: [
          30,
          31,
          42,
        ],
      },
      "t_other2": {
        name: "Other",
        types: [
          26,
          28,
          29,
          23,
          54,
        ],
      },
    },
    DEFAULT_SETTINGS: {
      exportMode: "standard",
      output: 2, // new tab
      exportName: false,
      eventLocking: false,
      groupShipsByClass: false,
      exportIncludesUnlocked: false,
    },
  };
})();
