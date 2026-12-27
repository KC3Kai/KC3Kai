/* global KC3PanelApp */

KC3PanelApp.define("admiral-level", {
  methods: {
    nextMode() {
      ConfigManager.scrollHQExpInfo();
      KC3PanelApp.handlers.HQ();
    },
  },
});
