/* global KC3PanelApp */

KC3PanelApp.define("planner", {
  computed: {
    plan() {
      return this.store.planner;
    },
  },
});
