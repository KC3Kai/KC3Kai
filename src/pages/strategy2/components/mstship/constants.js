var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.mstshipConstants = (() => {
  "use strict";

  return {
    /** Ship shown when the route has no id. */
    DEFAULT_SHIP_ID: 405,
    /** Ship shown when the route has no id and the list is in picture book order. */
    DEFAULT_DEXORDER_SHIP_ID: 80,
    /** List rows rendered per frame, so the first paint is not blocked. */
    LIST_CHUNK_SIZE: 300,
    /** Folded sections, in display order; `open=<id>` in the route unfolds one. */
    SECTIONS: [
      { id: "equip", term: "MasterShipEquippableLabel" },
      { id: "aaci", term: "MasterShipAaciLabel" },
      { id: "gunfit", term: "MasterShipGunFitLabel" },
      { id: "bonus", term: "MasterShipVisibleBonusLabel" },
    ],
    /** Hourly voice numbers and their times. */
    HOURLIES: Object.fromEntries(
      Array.from({ length: 24 }, (unused, hour) => [30 + hour, `${String(hour).padStart(2, "0")}:00`])
    ),
    RESOURCES: [
      "fuel",
      "ammo",
      "steel",
      "bauxite",
    ],
    MOD_STATS: [
      "mod_fp",
      "mod_tp",
      "mod_aa",
      "mod_ar",
    ],
    /** Level-dependent stats: WhoCallsTheFleetDb name, icon, and term. */
    LEVEL_STATS: [
      { key: "asw", icon: "as", term: "ShipAsw" },
      { key: "los", icon: "ls", term: "ShipLos" },
      { key: "evasion", icon: "ev", term: "ShipEvasion" },
    ],
    /** Stats of player ships: icon, `api_` field (`db_` means WhoCallsTheFleetDb), term. */
    SHIP_STATS: [
      ["hp", "taik", "ShipHp"],
      ["fp", "houg", "ShipFire"],
      ["ar", "souk", "ShipArmor"],
      ["tp", "raig", "ShipTorpedo"],
      ["ev", "db_evasion", "ShipEvasion"],
      ["aa", "tyku", "ShipAntiAir"],
      ["ac", "db_carry", "ShipCarry"],
      ["as", "db_asw", "ShipAsw"],
      ["sp", "soku", "ShipSpeed"],
      ["ls", "db_los", "ShipLos"],
      ["rn", "leng", "ShipLength"],
      ["lk", "luck", "ShipLuck"],
    ],
    /** Stats of abyssal ships: icon, `api_` field or computed name, term. */
    ABYSSAL_STATS: [
      ["hp", "taik", "ShipHp"],
      ["fp", "houg", "ShipFire"],
      ["ar", "souk", "ShipArmor"],
      ["tp", "raig", "ShipTorpedo"],
      ["aa", "tyku", "ShipAntiAir"],
      ["as", "tais", "ShipAsw"/*, "kc3_asw"*/],
      ["ev", "houk", "ShipEvasion"/*, "kc3_evas"*/],
      ["ht", "houm", "ShipAccuracy"/*, "kc3_tacc"*/],
      ["ls", "saku", "ShipLos"/*, "kc3_los"*/],
      ["sp", "soku", "ShipSpeed"],
      ["rn", "leng", "ShipLength"],
      ["if", "airpow", "ShipAirPower"],
      ["aa", "adjaa", "ShipAdjustedAntiAir"],
      ["hm", "aaci", "ShipAntiAirCutin"],
      ["rm", "otorp", "ShipExtraPhaseOpeningTorpedo"],
      ["as", "oasw", "ShipExtraPhaseOpeningASW"],
      ["yasen", "cvnb"],
    ],
    SHIP_RANGE_NAMES: [
      "",
      "Short",
      "Medium",
      "Long",
      "V.Long",
    ],
    SHIP_SPEED_NAMES: { 5: "Slow", 10: "Fast" },
    ABYSSAL_RANGE_NAMES: [
      "",
      "Short",
      "Medium",
      "Long",
      "V.Long",
      "V.Long+",
    ],
    ABYSSAL_SPEED_NAMES: { 0: "Land", 5: "Slow", 10: "Fast", 15: "Fast+", 20: "Fastest" },
    CVNB_TYPES: { 1: "AirAttack", 2: "Shelling", 3: "OnSearchLight", 6: "NCVCI" },
    /** Abyssal gears that give opening torpedo. */
    OTORP_GEAR_IDS: [
      1541,
      1624,
    ],
    // Old suffix for debuffed boss CG used still, see `ShipLoader.hasai` & `hSuffix()`
    DAMAGED_BOSS_FILE_SUFFIX: "_d",
    // To avoid loading seasonal image types not existed (no card and damaged basically),
    // see `ShipLoader.prototype.getSpecificAlbumImageLoadList`
    SPECIFIC_ALBUM_IDS: [
      5026, 5027, 5256, 5269, 5275, 5276, 5277, 5278, 5279, 5280,
      5281, 5282, 5283, 5284, 5285, 5286, 5287, 5288, 5289, 5290,
      5291, 5292, 5293, 5294, 5295, 5296, 5297, 5298, 5299, 5300,
      5301, 5302, 5303, 5304, 5305, 5306, 5357, 5667, 5668, 5669,
    ],
    // No card but has damaged image
    SP_BUT_HAS_TAIHA_IDS: [
      5256,
      5269,
      5357,
    ],
    // No `album_status` assets found for Kai Ni Ho and ~Tei
    NO_ALBUM_STATUS_IDS: [
      743,
      744,
      745,
      750,
      751,
      752,
      753,
    ],
    // update blueprint.js either if new material implemented in-game
    REMODEL_MAT_ICONS: {
      blueprint: 58,
      catapult: 65,
      report: 78,
      gunmat: 75,
      airmat: 77,
      armmat: 94,
      techmat: 100,
      arsenalmat: 104,
      boiler: 701,
      slosmax: 702,
      t21radars4: 703,
      t22radars4: 704,
      subradars: 705,
      t0seaplanes4: 706,
      t13radars8: 707,
      aa25triples2: 708,
      gun127ck2s4: 709,
      bucket: "/assets/img/client/bucket.png",
      devmat: "/assets/img/client/devmat.png",
      screw: "/assets/img/client/screws.png",
      torch: "/assets/img/client/ibuild.png",
    },
    /** Remodel info keys that are not special materials, see RemodelDb.js. */
    REMODEL_BASE_KEYS: [
      "ship_id_from",
      "ship_id_to",
      "level",
      "remodel_level",
      "steel",
      "ammo",
    ],
    /** Synergy flag text and the item icon shown for it, first match wins. */
    SYNERGY_ICONS: [
      [["Radar"], 11],
      [["Torpedo"], 5],
      [["YellowSecGunMount"], 4],
      [["LargeGunMount"], 3],
      [["MediumGunMount"], 2],
      [["SmallGunMount"], 1],
      [["MachineGun"], 15],
      [["HighAngleGunMount"], 16],
      [["GreenSecGunMount"], 16],
      [["skilledLookouts"], 32],
      [["searchlight"], 24],
      [["rotorcraft", "helicopter"], 21],
      [["CarrierBomber"], 7],
      [["JetFighter"], 60],
      [["CarrierFighter"], 6],
      [["NightRecon"], 50],
      [["Sonar"], 18],
      [["Boiler", "Turbine"], 19],
      [["DeckPersonnel"], 29],
    ],
  };
})();
