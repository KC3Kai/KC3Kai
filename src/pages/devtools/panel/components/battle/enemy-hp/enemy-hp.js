/* global KC3PanelApp */

KC3PanelApp.define("battle-enemy-hp", {
  // `isVertical`: the bar goes up at the side of the ship, not along the bottom
  props: {
    hp: Object,
    number: Number,
    isVertical: Boolean,
  },
  computed: {
    barStyle() {
      const { ratio, color } = this.hp;
      const size = `${ratio * 100}%`;
      return this.isVertical
        ? { background: color, height: size, position: "relative", top: `${(1 - ratio) * 100}%` }
        : { background: color, width: size };
    },
  },
});
