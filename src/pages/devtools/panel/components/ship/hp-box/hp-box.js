/* global KC3PanelApp */

KC3PanelApp.define("ship-hp-box", {
  // `length`: full bar in px; without it the bar fills its container
  props: [
    "hp",
    "length",
    "repairId",
  ],
  methods: {
    width(ratio, unit) {
      return this.length ? this.length * ratio + "px" : ratio * 100 + unit;
    },
  },
});
