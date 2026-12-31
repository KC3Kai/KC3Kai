/* global KC3PanelApp */

KC3PanelApp.define("battle-item", {
  props: [
    "item",
  ],
  data: () => ({
    failedIcon: "",
  }),
  computed: {
    hasIcon() {
      return !!this.item.icon && this.item.icon !== this.failedIcon;
    },
  },
});
