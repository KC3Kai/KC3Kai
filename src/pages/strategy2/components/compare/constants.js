var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.compareConstants = (() => {
  "use strict";

  return {
    /** Options shown in the ship picker at most. */
    PICKER_OPTIONS_MAX: 10,
    /** Compared stats: [code, master key, rank order, title term, fixed icon (else KC3Meta.statIcon), mono icon]. */
    STAT_LIST: [
      ["hp", "taik", "asc", "ShipHp", null, true],
      ["fp", "houg", "asc", "ShipFire", null, true],
      ["tp", "raig", "asc", "ShipTorpedo", null, true],
      ["aa", "tyku", "asc", "ShipAntiAir", null, true],
      ["ar", "souk", "asc", "ShipArmor", null, true],
      ["as", "db_asw", "asc", "ShipAsw", null, true],
      ["ev", "db_evasion", "asc", "ShipEvasion", null, true],
      ["ls", "db_los", "asc", "ShipLos", null, true],
      ["lk", "luck", "asc", "ShipLuck", null, true],
      ["ys", "yasen", "asc", "ShipYasenFp", "../../assets/img/stats/yasen.png", true],
      ["ac", "carry", "asc", "ShipCarry", null, true],
      ["sp", "soku", "asc", "ShipSpeed", null, true],
      ["rn", "leng", "asc", "ShipLength", null, true],
      ["am", "bull_max", "desc", "ShipAmmo", "../../assets/img/client/ammo.png", false],
      ["fl", "fuel_max", "desc", "ShipFuel", "../../assets/img/client/fuel.png", false],
      ["sl", "slot_num", "asc", "ShipBaseSlot", "../../assets/img/client/gear.png", true],
      ["lv", "afterlv", "desc", "ShipRemodelLevel", "../../assets/img/stats/lv.png", true],
    ],
    /** Bar width of the highest value in the bar graph, in px. */
    BAR_MAX_WIDTH: 450,
  };
})();
