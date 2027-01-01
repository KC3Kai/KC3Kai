/* global KC3PanelApp */

/** With arrows, a longer sortie than this has them */
const NODES_WITHOUT_ARROWS = 10;

/** Space in px beside the selected node, so the arrows do not cover its corners */
const NODE_SPACE = 6;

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
    /** Without a selection the live view shows, which is always the last node. */
    selectedIndex() {
      const selection = this.store.battleSelection;
      return selection ? selection.index : this.nodes.length - 1;
    },
  },
  watch: {
    selectedIndex: "glideMark",
    "nodes.length": {
      handler: "showNewest",
      flush: "post",
    },
    "store.battleSelection": {
      handler: "showSelected",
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
    /** The distance for the CSS animation: the new corners start at the place of the old ones, also if these still move. */
    glideMark() {
      const findMark = () => this.$refs.strip.querySelector(".node_selected");
      const oldMark = findMark();
      if (!oldMark) {
        return;
      }
      const { left } = oldMark.getBoundingClientRect();
      this.$nextTick(() => {
        const mark = findMark();
        if (mark) {
          mark.style.setProperty("--glide-from", `${left - mark.getBoundingClientRect().left}px`);
        }
      });
    },
    showNewest() {
      if (this.hasArrows) {
        this.slide(this.end());
      }
    },
    /** Move the strip only if the selected node is not fully visible: a click must not move it away. */
    showSelected(selection) {
      if (!this.hasArrows) {
        return;
      }
      if (!selection) {
        this.showNewest();
        return;
      }
      const { strip } = this.$refs;
      const node = this.items()[selection.index].getBoundingClientRect();
      const before = node.left - NODE_SPACE - strip.firstElementChild.getBoundingClientRect().right;
      const after = node.right + NODE_SPACE - strip.querySelector(".node_arrow_right").getBoundingClientRect().left;
      if (before < 0 || after > 0) {
        this.slide(strip.scrollLeft + (before < 0 ? before : after));
      }
    },
    /** The wheel moves the strip here, and must not change the shown node. */
    onNodesWheel(event) {
      event.stopPropagation();
      this.onWheel(event);
    },
    nodeTitle(node = {}) {
      return [
        node.title,
        node.raid ? KC3Meta.term("PanelCostNodeAirRaid") : "",
      ].filter((line) => !!line).join("\n") || null;
    },
    isSelected(index) {
      return index === this.selectedIndex;
    },
    historyClasses(index) {
      return {
        is_viewable: KC3PanelApp.battleHistory.isViewable(index),
        is_selected: this.isSelected(index),
        has_raid: !!(this.nodes[index] || {}).raid,
      };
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
