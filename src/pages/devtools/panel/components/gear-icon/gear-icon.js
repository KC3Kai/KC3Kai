/* global KC3PanelApp */

KC3PanelApp.define("gear-icon", {
  props: [
    "gear",
    "rosterId",
  ],
  methods: {
    tip() {
      const { gearId, planes } = this.gear;
      return gearId ? KC3PanelApp.tooltips.gearHtml(this.rosterId, gearId, planes) : "";
    },
  },
});
