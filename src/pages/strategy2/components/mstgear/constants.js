var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.mstgearConstants = (() => {
  "use strict";

  return {
    /** Gear shown when the route has no id. */
    DEFAULT_GEAR_ID: 124,
    /** List rows rendered per frame, so the first paint is not blocked. */
    LIST_CHUNK_SIZE: 300,
    // see the same name in main.js to exclude loading some special types
    EXCLUDE_RES: {
      item_character: [
        42,
      ],
      item_up: [
        496,
      ],
      item_on: [],
    },
    // see the same name in main.js to include special item_up2 and item_on2
    ADD_IMAGE_SLOTS: [
      525,
      526,
    ],
    SCRAP: [
      "fuel",
      "ammo",
      "steel",
      "bauxite",
    ],
    /**
     * Stats in display order. `field` is the `api_` property;
     * `landIcon`/`landTerm` replace the icon and title for land-based fighters;
     * `planeOnly` stats show only for land-based aircraft;
     * `ids` names the `KC3GearManager` list a flag stat requires.
     */
    STATS: [
      { icon: "hp", field: "taik", term: "ShipHp" },
      { icon: "fp", field: "houg", term: "ShipFire" },
      { icon: "ar", field: "souk", term: "ShipArmor" },
      { icon: "tp", field: "raig", term: "ShipTorpedo" },
      { icon: "sp", field: "soku", term: "ShipSpeed" },
      { icon: "dv", field: "baku", term: "ShipBombing" },
      { icon: "aa", field: "tyku", term: "ShipAntiAir" },
      { icon: "as", field: "tais", term: "ShipAsw" },
      { icon: "ht", field: "houm", term: "ShipAccuracy", landIcon: "ib", landTerm: "ShipAccAntiBomber" },
      { icon: "ev", field: "houk", term: "ShipEvasion", landIcon: "if", landTerm: "ShipEvaInterception" },
      { icon: "ls", field: "saku", term: "ShipLos" },
      { icon: "rn", field: "leng", term: "ShipLength" },
      { icon: "or", field: "distance", term: "ShipRadius", planeOnly: true },
      { icon: "kk", field: "cost", term: "ShipDeployCost", planeOnly: true },
      // fake `distance` for almost planes
      { icon: "hk", field: "distance", term: "ShipGearEvadeAAFire", ids: "evadeAntiAirFireIds" },
      // fake `baku` for all dive bombers
      { icon: "rk", field: "baku", term: "ShipGearAntiLand", ids: "antiLandDiveBomberIds" },
      // fake `houm` for LB interceptors
      { icon: "rm", field: "houm", term: "ShipGearHighAltitude", ids: "highAltitudeInterceptorIds" },
      // fake `tais` for Depth Charges
      { icon: "dc", field: "tais", term: "ShipGearDepthCharge", ids: "aswDepthChargeIds" },
      // fake `tais` for Depth Charge Projectors
      { icon: "dp", field: "tais", term: "ShipGearDCProjector", ids: "aswDepthChargeProjectorIds" },
      // fake `tais` for ASW Armor Penetration
      { icon: "ap", field: "tais", term: "ShipGearSubArmorPen", ids: "aswArmorPenetrationIds" },
    ],
  };
})();
