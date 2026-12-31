/* global KC3PanelApp */

KC3PanelApp.define("moon-plane", {
  props: [
    "plane",
    "baseId",
  ],
  methods: {
    tip() {
      return KC3PanelApp.landBases.planeTip(this.baseId, this.plane);
    },
  },
});
