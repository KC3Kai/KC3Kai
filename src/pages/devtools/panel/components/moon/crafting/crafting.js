/* global KC3PanelApp */

KC3PanelApp.define("moon-crafting", {
  props: [
    "view",
  ],
  computed: {
    gears() {
      return this.store.slots.gears;
    },
  },
});
