(() => {
  "use strict";
  /* global KC3Strategy2, KC3Meta */

  const Constants = KC3Strategy2.sortieLogConstants;

  KC3Strategy2.components.SortieLogControls = KC3Strategy2.loadComponent(
    "components/sortie-log-controls/sortie-log-controls.html",
    {
      components: {
        "page-nav": KC3Strategy2.components.PageNav,
      },
      props: {
        page: { type: Number, required: true },
        totalPages: { type: Number, required: true },
        totalCount: { type: Number, required: true },
        itemsPerPage: { type: Number, required: true },
        pageSizes: { type: Array, required: true },
        loading: { type: Boolean, required: true },
        batch: { type: Object, required: true },
        mode: { type: String, required: true },
      },
      emits: [
        "page",
        "page-size",
        "batch-toggle",
      ],
      computed: {
        batchToggles() {
          return this.mode === "maps"
            ? Constants.TOGGLES.filter((toggle) => toggle.target !== "sortie_stat")
            : Constants.TOGGLES;
        },
        countText() {
          return KC3Meta.term("BattleHistoryPagingInfoLine")
            .format(this.totalPages, this.totalCount);
        },
      },
      methods: {
        onPageSize(event) {
          this.$emit("page-size", Number(event.target.value));
        },
        optionIndex(size) {
          return this.pageSizes.indexOf(size) + 1;
        },
      },
    }
  );
})();
