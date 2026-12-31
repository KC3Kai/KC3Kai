/* global KC3PanelApp */

/** The prediction bar is always there, so it can slide to its new length. */
KC3PanelApp.define("moon-hp-box", {
  props: [
    "hp",
    "repairId",
  ],
  computed: {
    bars() {
      return this.store.options.barClasses;
    },
    predictionState() {
      const { state, isPredicted, afterState } = this.hp;
      if (isPredicted) {
        return afterState;
      }
      return ["hp_fcf", "hp_repairing"].includes(state) ? "" : state;
    },
  },
});
