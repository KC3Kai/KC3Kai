/* global KC3PanelApp */

(() => {
  "use strict";

  /** Boxes of the themes that are alike: all pages of Natsuiro */
  const PAGES = {
    1: [
      { name: "buckets", icon: "client/bucket" },
      { name: "ships", icon: "client/ship" },
      { name: "torch", icon: "client/ibuild" },
      { name: "gear", icon: "client/gear" },
      { name: "devmats", icon: "client/devmat", classes: "column3 narrower" },
      { name: "screws", icon: "client/screws", classes: "column3 narrower" },
      { name: "fcoin", icon: "client/coin", classes: "column3 wider" },
    ],
    2: [
      { name: "buckets", icon: "client/bucket" },
      { name: "devmats", icon: "client/devmat" },
      { name: "fuel", icon: "client/fuel" },
      { name: "steel", icon: "client/steel" },
      { name: "ammo", icon: "client/ammo" },
      { name: "bauxite", icon: "client/bauxite" },
    ],
    3: [
      { name: "eventItemOrPresent", icon: "useitems/56" },
      { name: "medals", itemId: 57 },
      { name: "eventMedals", icon: "useitems/61" },
      { name: "repair", icon: "useitems/50" },
      { name: "emergencyRepair", itemId: 91 },
      { name: "supply", icon: "useitems/67" },
      { name: "reinforceExpansion", icon: "useitems/64" },
      { name: "furnitureFairy", itemId: 52 },
      { name: "morale", icon: "useitems/54" },
    ],
    4: [
      { name: "skilledCrew", itemId: 70 },
      { name: "protoCatapult", itemId: 65 },
      { name: "newTechMats", icon: "useitems/100" },
      { name: "newArtilleryMaterial", itemId: 75 },
      { name: "newAviationMaterial", itemId: 77 },
      { name: "newRocketDevMaterial", itemId: 92 },
      { name: "newArmamentMaterial", itemId: 94 },
      { name: "actionReport", itemId: 78 },
      { name: "allBlueprints", icon: "useitems/58" },
    ],
    5: [
      { name: "rice", itemId: 85 },
      { name: "umeboshi", itemId: 86 },
      { name: "nori", itemId: 87 },
      { name: "tea", itemId: 88 },
      { name: "dinnerTicket", itemId: 89 },
      { name: "hishimochi", itemId: 62 },
      { name: "mackerel", itemId: 68 },
      { name: "sardine", itemId: 93 },
      { name: "setsubunBeans", itemId: 90 },
    ],
  };

  /** Murasaki has room for more boxes: the page 4 items are not in sums */
  const PAGES_MURASAKI = Object.assign({}, PAGES, {
    1: PAGES[1].map(({ name, icon }) => ({
      name,
      icon,
      classes: ["ships", "gear"].includes(name) ? "wider" : "",
    })),
    3: PAGES[3].map((box) => (box.name === "reinforceExpansion" ? { name: box.name, itemId: 64 } : box)),
    4: [
      { name: "skilledCrew", itemId: 70 },
      { name: "protoCatapult", itemId: 65 },
      { name: "neEngines", itemId: 71 },
      { name: "overseasMats", itemId: 100 },
      { name: "arsenalResources", itemId: 104 },
      { name: "newArtilleryMaterial", itemId: 75 },
      { name: "newAviationMaterial", itemId: 77 },
      { name: "newRocketDevMaterial", itemId: 92 },
      { name: "newArmamentMaterial", itemId: 94 },
      { name: "actionReport", itemId: 78 },
      { name: "shipBlueprints", itemId: 58 },
      { name: "aircraftBlueprints", itemId: 74 },
    ],
  });

  /** Moonlight has one page, and more items in the consumables list */
  const PAGE_MOONLIGHT = PAGES[1]
    .filter(({ name }) => name !== "devmats")
    .map(({ name, icon }) => ({ name, icon }));

  KC3PanelApp.define("consumables", {
    computed: {
      hasPages() {
        return !this.theme.isMoon;
      },
      page() {
        return this.hasPages ? this.store.consumables.page || 1 : 1;
      },
      boxes() {
        if (!this.hasPages) {
          return PAGE_MOONLIGHT;
        }
        return (this.theme.isFluid ? PAGES_MURASAKI : PAGES)[this.page] || [];
      },
    },
  });
})();
