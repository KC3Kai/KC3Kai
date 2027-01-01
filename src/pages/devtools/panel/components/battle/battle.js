/* global KC3PanelApp */

KC3PanelApp.define("battle", {
  data: () => ({
    slideClass: "",
  }),
  computed: {
    /** The current node, or the past one that the user selected */
    battle() {
      return KC3PanelApp.battleHistory.view();
    },
    /** A new key makes new elements, so the slide starts and the HP bars do not move from the old battle */
    viewKey() {
      const { mode } = this.battle;
      if (!this.theme.hasAnimation) {
        return mode;
      }
      const { index, isAirRaid } = KC3PanelApp.battleHistory.shownStep();
      return [index, isAirRaid ? 0 : 1, mode].join("-");
    },
    /** Grows with the time: on one node the air raid is before the battle */
    viewPosition() {
      const { index, isAirRaid } = KC3PanelApp.battleHistory.shownStep();
      return index * 2 + (isAirRaid ? 0 : 1);
    },
  },
  watch: {
    viewPosition(position, oldPosition) {
      if (position > oldPosition) {
        this.slideClass = "slide_next";
        return;
      }
      // The live view goes back only when a new sortie starts
      this.slideClass = this.store.battleSelection ? "slide_previous" : "";
    },
  },
});
