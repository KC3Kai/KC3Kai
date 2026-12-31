/* global KC3PanelApp */

KC3PanelApp.define("admiral-rank", {
  methods: {
    nextMode() {
      ConfigManager.scrollRankPtsMode();
      KC3PanelApp.handlers.HQ();
    },
  },
});
