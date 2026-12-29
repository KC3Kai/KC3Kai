/* global KC3PanelApp */

KC3PanelApp.define("airbase-list", {
  props: [
    "bases",
  ],
  data: () => ({
    isLongName: !!ConfigManager.pan_lbas_long_name,
  }),
  methods: {
    /** Full plane names or plane counts; the list opens with the last choice. */
    toggleName() {
      ConfigManager.toggleLbasLongName();
      this.isLongName = ConfigManager.pan_lbas_long_name;
    },
  },
});
