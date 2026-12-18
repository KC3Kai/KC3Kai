var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.blueprintsConstants = (() => {
  "use strict";

  return {
    /**
     * Owned amount of a remodel material that is a consumable: useitem id to `PlayerManager.consumables` key.
     * @type {Object<number, string>}
     */
    OWNED_CONSUMABLES: {
      58: "blueprints",
      65: "protoCatapult",
      75: "newArtilleryMaterial",
      77: "newAviationMaterial",
      94: "newArmamentMaterial",
      100: "overseaTechMaterial",
      104: "arsenalMaterial",
      78: "actionReport",
    },
    /**
     * Owned amount of a remodel material that is a gear mapped to a virtual useitem:
     * useitem id to gear master id and the minimum stars, see `KC3Meta.useItemName`.
     * @type {Object<number, {mstId: number, stars: (number|undefined)}>}
     */
    OWNED_GEARS: {
      // New Model Boiler, mapped to 701 (former 899/902)
      701: { mstId: 87 },
      // skilled lookouts +10
      702: { mstId: 129, stars: 10 },
      // Type 21 air radar +4
      703: { mstId: 30, stars: 4 },
      // Type 22 surface radar +4
      704: { mstId: 28, stars: 4 },
      // submarine radar & waterproof telescope
      705: { mstId: 210 },
      // Type 0 small recon seaplane +4
      706: { mstId: 522, stars: 4 },
      // Type 13 air radar +8
      707: { mstId: 27, stars: 8 },
      // 25mm triple autocannon +2
      708: { mstId: 40, stars: 2 },
      // 12.7cm twin gun Model C Kai Ni +4
      709: { mstId: 266, stars: 4 },
    },
  };
})();
