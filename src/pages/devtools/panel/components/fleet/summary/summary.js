/* global KC3PanelApp */

KC3PanelApp.define("fleet-summary", {
  computed: {
    tips: () => KC3PanelApp.fleetSummary.tips,
    formationIcon() {
      const { formation } = this.store.summary;
      return formation ? KC3Meta.formationIcon(formation) : null;
    },
  },
});
