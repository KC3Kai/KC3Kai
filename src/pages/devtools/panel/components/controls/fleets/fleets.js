/* global KC3PanelApp */

(() => {
  "use strict";

  /** Image name by `PlayerManager.combinedFleet` */
  const COMBINED_IMAGES = [
    "rengo_none",
    "rengo_carrier",
    "rengo_surface",
    "rengo_transport",
  ];

  const COMBINED_IMAGES_MOONLIGHT = [
    "fleet_single2",
    "rengo2",
    "rengo_surface2",
    "rengo_transport2",
  ];

  KC3PanelApp.define("controls-fleets", {
    computed: {
      combinedImage() {
        const images = this.theme.isMoon ? COMBINED_IMAGES_MOONLIGHT : COMBINED_IMAGES;
        return `/assets/img/ui/${images[this.store.combinedType]}.png`;
      },
    },
    methods: {
      /**
       * @param {number} number - 1 to 4
       * @param {MouseEvent} event - with Alt: also check this fleet before a sortie
       */
      select(number, event) {
        if (event.altKey && ConfigManager.alert_pre_sortie !== number) {
          ConfigManager.loadIfNecessary();
          ConfigManager.alert_pre_sortie = number;
          ConfigManager.save();
        }
        KC3PanelApp.fleetSelect.select(number);
      },
    },
  });
})();
