/* global KC3PanelApp */

/** With arrows, a longer sortie than this has them */
const NODES_WITHOUT_ARROWS = 10;

KC3PanelApp.define("battle-nodes", {
  mixins: [
    KC3PanelApp.strip,
  ],
  stripItems: ".sortie_node",
  stripTime: 120,
  props: [
    "nodes",
    "isHidden",
  ],
  // The box has place for this number of nodes; the first ones move out if there are more
  data: () => ({
    NODES_SHOWN: 9,
  }),
  computed: {
    hasArrows() {
      return this.theme.hasNodeArrows && !this.isHidden && this.nodes.length > NODES_WITHOUT_ARROWS;
    },
    bossIndex() {
      return this.nodes.findLastIndex((node) => node.isBoss);
    },
  },
  watch: {
    "nodes.length": {
      handler: "showNewest",
      flush: "post",
    },
    hasArrows: {
      handler: "showNewest",
      flush: "post",
    },
  },
  mounted() {
    if (this.hasArrows) {
      this.$refs.strip.scrollLeft = this.end();
    }
  },
  methods: {
    showNewest() {
      if (this.hasArrows) {
        this.slide(this.end());
      }
    },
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
