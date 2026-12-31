/* global KC3PanelApp */

KC3PanelApp.define("ship-repair", {
  props: [
    "rosterId",
  ],
  computed: {
    progress() {
      return this.store.repairs[this.rosterId] || { tick: 0, time: "--:--:--" };
    },
  },
});
