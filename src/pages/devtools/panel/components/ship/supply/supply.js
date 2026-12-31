/* global KC3PanelApp */

KC3PanelApp.define("ship-supply", {
  props: [
    "ratio",
    "length",
  ],
  computed: {
    width() {
      const ratio = Math.min(this.ratio, 1);
      return this.length ? this.length * ratio + "px" : ratio * 100 + "%";
    },
  },
});
