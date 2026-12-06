(() => {
  "use strict";
  /* global KC3Strategy2 */

  KC3Strategy2.pages = KC3Strategy2.pages || {};
  KC3Strategy2.pages.resources = {
    term: "TabSubMenuResources",
    view: KC3Strategy2.components.Resources,
    props: {
      graphItems: {
        name: [
          "fuel",
          "ammo",
          "steel",
          "baux",
        ],
        full: [
          "ResourcesFuelLabel",
          "ResourcesAmmoLabel",
          "ResourcesSteelLabel",
          "ResourcesBauxiteLabel",
        ],
        dbkey: [
          "rsc1",
          "rsc2",
          "rsc3",
          "rsc4",
        ],
        colorhex: [
          "AAFFAA",
          "999900",
          "999999",
          "FF9933",
        ],
        icons: [
          "fuel",
          "ammo",
          "steel",
          "bauxite",
        ],
      },
    },
  };
})();
