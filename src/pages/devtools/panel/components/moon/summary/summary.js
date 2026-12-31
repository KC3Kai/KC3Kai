/* global KC3PanelApp */

KC3PanelApp.define("moon-summary", {
  computed: {
    tips: () => KC3PanelApp.fleetSummary.tips,
    moon() {
      return this.store.moonSummary;
    },
    isCombined() {
      return this.store.selectedFleet === KC3PanelApp.fleetSelect.COMBINED;
    },
    formationIcon() {
      const { formation } = this.store.summary;
      return formation ? KC3Meta.formationIcon(formation) : null;
    },
  },
  methods: {
    /** The count of an event item; custom CSS can show these boxes. */
    itemText(id) {
      return this.store.consumables.page ? KC3PanelApp.useItemView(id).text : "";
    },
  },
});
