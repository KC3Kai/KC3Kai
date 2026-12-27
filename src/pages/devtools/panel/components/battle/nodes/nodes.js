/* global KC3PanelApp */

KC3PanelApp.define("battle-nodes", {
  props: [
    "nodes",
    "isHidden",
  ],
  // The box has place for this number of nodes; the first ones move out if there are more
  data: () => ({
    NODES_SHOWN: 9,
  }),
  computed: {
    bossIndex() {
      return this.nodes.findLastIndex((node) => node.isBoss);
    },
  },
  methods: {
    nodeClasses(node = {}) {
      return [
        node.classes,
        {
          long_name: node.isLong,
          // The float themes have a boss box instead
          nc_boss: this.theme.isFluid && node.isBoss,
          special_cutin: node.isSpecialCutin,
          smoke_screen: node.isSmokeScreen,
        },
      ];
    },
  },
});
