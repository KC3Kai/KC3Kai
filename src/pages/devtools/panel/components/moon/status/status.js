/* global KC3PanelApp */

(() => {
  "use strict";

  /** Shown while no fleet has a Nosaki timer */
  const SPARKLE_IDLE = { icon: "/assets/img/ui/foodsup-x.png", text: "00:00:00", color: "" };

  KC3PanelApp.define("moon-status", Object.assign({}, KC3PanelApp.statusOptions, {
    computed: Object.assign({}, KC3PanelApp.statusOptions.computed, {
      sparkle() {
        return this.store.sparkleTimer || SPARKLE_IDLE;
      },
    }),
  }));
})();
