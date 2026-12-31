/* global KC3PanelApp */

KC3PanelApp.define("ship-image", {
  // `position`: tooltip position of jQuery UI, without it the tooltip is on the fleet module
  props: [
    "ship",
    "isEscort",
    "position",
  ],
  computed: {
    tip() {
      const position = {
        my: this.isEscort ? "left-100 top" : "left+50 top",
        at: "left top",
        of: ".module.fleet",
      };
      return {
        build: () => KC3PanelApp.tooltips.shipHtml(this.ship.rosterId),
        options: {
          position: Object.assign(position, this.position),
          items: "div",
          // The builder is on the icon, and the tooltip belongs to the box around it
          content: (response) => $.lazyTooltipContentRaw.call(this.$refs.icon, response),
          open: KC3Ship.onShipTooltipOpen,
        },
      };
    },
  },
});
