/* global KC3PanelApp */

/** The anti-air of the fleet and its formation, with a list of the possible formations. */
KC3PanelApp.define("fleet-formation", {
  data: () => ({
    isOpen: false,
  }),
  created() {
    // Without submenus: only the delay before it closes
    this.hoverMenu = HoverMenu.create({
      onClose: () => {
        this.isOpen = false;
      },
    });
  },
  unmounted() {
    this.hoverMenu.reset();
  },
  methods: {
    icon: (id) => (id ? KC3Meta.formationIcon(id) : null),

    /** With the name, because the row can cut it */
    tip() {
      return `${this.store.summary.formationText}\n${KC3PanelApp.fleetSummary.tips.antiAir()}`;
    },

    open() {
      this.hoverMenu.hold();
      this.isOpen = true;
    },

    leave() {
      this.hoverMenu.leave();
    },

    choose(id) {
      this.hoverMenu.reset();
      this.isOpen = false;
      KC3PanelApp.fleetSummary.setFormation(id);
    },
  },
});
