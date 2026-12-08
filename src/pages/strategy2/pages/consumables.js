(() => {
  "use strict";
  /* global KC3Strategy2 */

  KC3Strategy2.pages = KC3Strategy2.pages || {};
  KC3Strategy2.pages.consumables = {
    term: "TabSubMenuConsumables",
    view: KC3Strategy2.components.Consumables,
    props: {
      graphItems: {
        name: [
          "bucket",
          "devmat",
          "screw",
          "torch",
        ],
        full: [
          "ConsumablesBucketLabel",
          "ConsumablesDevMatLabel",
          "ConsumablesScrewsLabel",
          "ConsumablesTorchLabel",
        ],
        dbkey: [
          "bucket",
          "devmat",
          "screw",
          "torch",
        ],
        colorhex: [
          "00CC00",
          "009999",
          "CCCCCC",
          "FFCC66",
        ],
        icons: [
          "bucket",
          "devmat",
          "screws",
          "ibuild",
        ],
      },
    },
  };
})();
