/* global KC3PanelApp */

KC3PanelApp.define("planner-requirements", {
  computed: {
    plan() {
      return this.store.planner;
    },
  },
});
