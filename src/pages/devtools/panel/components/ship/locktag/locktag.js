/* global KC3PanelApp */

KC3PanelApp.define("ship-locktag", {
  props: [
    "tag",
  ],
  computed: {
    color() {
      const palette = KC3Meta.eventLockingTagColors(this.theme.isMoon ? ConfigManager.sr_theme : "legacy");
      return palette[this.tag.tagId - 1] || "#aaa";
    },
  },
});
