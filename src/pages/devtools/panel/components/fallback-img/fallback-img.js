/* global KC3PanelApp */

KC3PanelApp.define("fallback-img", {
  // The next source shows if one does not load; an empty image is always the last
  props: [
    "sources",
  ],
  data: () => ({
    index: 0,
  }),
  computed: {
    source() {
      return this.sources[this.index] || "/assets/img/ui/empty.png";
    },
  },
  watch: {
    sources(sources, before) {
      if (sources.join() !== before.join()) {
        this.index = 0;
      }
    },
  },
});
