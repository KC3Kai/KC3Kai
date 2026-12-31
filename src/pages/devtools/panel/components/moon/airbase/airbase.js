/* global KC3PanelApp */

KC3PanelApp.define("moon-airbase", {
  props: [
    "base",
  ],
  computed: {
    planeNames() {
      return this.base.planes
        .filter((plane) => plane.state)
        .map((plane) => plane.name)
        .join("\n");
    },
  },
});
