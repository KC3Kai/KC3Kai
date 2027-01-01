/* global KC3PanelApp */

KC3PanelApp.define("battle", {
  computed: {
    /** The current node, or the past one that the user selected */
    battle() {
      return KC3PanelApp.battleHistory.view();
    },
  },
});
