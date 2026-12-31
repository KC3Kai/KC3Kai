/* global KC3PanelApp */

(() => {
  "use strict";

  /** Groups of the list: icon of the button, and `index` in `pan_moon_consumables` */
  const GROUPS = [
    {
      name: "rsc",
      index: 0,
      icon: 31,
      boxes: [
        { name: "fuel", icon: "client/fuel" },
        { name: "steel", icon: "client/steel" },
        { name: "ammo", icon: "client/ammo" },
        { name: "bauxite", icon: "client/bauxite" },
      ],
    },
    {
      name: "basics",
      index: 1,
      icon: 1,
      boxes: [
        { name: "buckets", icon: "client/bucket" },
        { name: "torch", icon: "client/ibuild" },
        { name: "devmats", icon: "client/devmat" },
      ],
    },
    {
      name: "remodel",
      index: 2,
      icon: 58,
      boxes: [
        { name: "medals", itemId: 57 },
        { name: "blueprints", itemId: 58 },
        { name: "actionReport", itemId: 78 },
        { name: "protoCatapult", itemId: 65 },
      ],
    },
    {
      name: "screws",
      index: 6,
      icon: 4,
      boxes: [
        { name: "screws", itemId: 4 },
        { name: "medals", itemId: 57 },
        { name: "presents", itemId: 60 },
        { name: "sumScrews", isSum: true, isSmall: true },
        { name: "arsenalMaterial", itemId: 104 },
      ],
    },
    {
      name: "catalysts",
      index: 7,
      icon: 77,
      boxes: [
        { name: "newArmamentMaterial", itemId: 94 },
        { name: "newArtilleryMaterial", itemId: 75 },
        { name: "newAviationMaterial", itemId: 77 },
        { name: "newRocketDevMaterial", itemId: 92 },
        { name: "skilledCrew", itemId: 70 },
        { name: "nightSkilledCrew", itemId: 101 },
        { name: "actionReport", itemId: 78 },
        { name: "newAircraftBlueprint", itemId: 74 },
        { name: "overseaTechMaterial", itemId: 100 },
        { name: "nEngine", itemId: 71 },
        { name: "hangarExpansion", itemId: 105 },
      ],
    },
    {
      name: "ex_slot",
      index: 4,
      icon: 64,
      boxes: [
        { name: "reinforceExpansion", itemId: 64 },
        { name: "repairTeam", itemId: 50 },
        { name: "repairGoddess", itemId: 51 },
        { name: "ration", itemId: 66 },
        { name: "rationSpecial", itemId: 76 },
        { name: "mackerelCan", itemId: 69 },
      ],
    },
    {
      name: "special",
      index: 3,
      icon: 54,
      boxes: [
        { name: "mamiya", itemId: 54 },
        { name: "irako", itemId: 59 },
        { name: "airUnitRation", itemId: 102 },
        { name: "presents", itemId: 60 },
        { name: "resupplier", itemId: 67 },
        { name: "emergencyRepair", itemId: 91 },
        { name: "submarineSupplyMaterial", itemId: 95 },
        { name: "blueRibbon", itemId: 98 },
        { name: "whiteRibbon", itemId: 99 },
        { name: "firstClassMedals", itemId: 61 },
      ],
    },
    {
      name: "furniture",
      index: 5,
      icon: 10,
      boxes: [
        { name: "furniture200", itemId: 10 },
        { name: "furniture400", itemId: 11 },
        { name: "furniture700", itemId: 12 },
        { name: "fcoin", icon: "client/coin" },
        { name: "sumFCoin", isSum: true },
        { name: "furnitureFairy", itemId: 52 },
      ],
    },
    {
      name: "event",
      index: 8,
      icon: 68,
      boxes: [
        { name: "mackerel", itemId: 68 },
        { name: "hishimochi", itemId: 62 },
        { name: "setsubunBeans", itemId: 90 },
        { name: "pumpkin", itemId: 96 },
        { name: "teruteruBouzu", itemId: 97 },
      ],
    },
  ];

  KC3PanelApp.define("moon-consumable-list", {
    computed: {
      groups: () => GROUPS,
    },
  });
})();
