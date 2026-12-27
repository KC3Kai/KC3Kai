/* global KC3PanelApp */

KC3PanelApp.define("battle-map-info", {
  props: [
    "sortie",
  ],
  computed: {
    gauge() {
      return this.sortie.gauge;
    },
    minimapTip() {
      const minimap = this.gauge.minimap;
      return minimap && {
        build: () => minimap,
        options: {
          position: { my: "left top", at: "left bottom+2", of: ".module.activity .sortie_nodes" },
        },
      };
    },
  },
});
