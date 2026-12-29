/* global KC3PanelApp */

/** The worlds, and the expeditions of the open world. */
KC3PanelApp.define("planner-menu", {
  data: () => ({
    isOpen: false,
    openWorld: null,
  }),
  created() {
    this.hoverMenu = HoverMenu.create({
      getSubmenuRect: () =>
        this.$el.querySelector(".expPlan_world.open > .expPlan_entries").getBoundingClientRect(),
      onOpen: (world) => {
        this.openWorld = world;
      },
      onClose: () => {
        this.isOpen = false;
        this.openWorld = null;
      },
    });
  },
  unmounted() {
    this.hoverMenu.reset();
  },
  methods: {
    enter() {
      this.hoverMenu.hold();
      this.isOpen = true;
    },
  },
});
