(() => {
  "use strict";
  /* global KC3Strategy2, KC3Meta */

  const Constants = KC3Strategy2.sortieLogConstants;
  const VISIBLE_PAGES = 9;

  KC3Strategy2.components.SortieLogControls = KC3Strategy2.loadComponent(
    "components/sortie-log-controls/sortie-log-controls.html",
    {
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
        visiblePages() {
          if (this.totalPages <= VISIBLE_PAGES) {
            return Array.from({ length: this.totalPages }, (unused, index) => index + 1);
          }
          const half = Math.floor(VISIBLE_PAGES / 2);
          const start = Math.max(
            1,
            Math.min(this.page - half, this.totalPages - VISIBLE_PAGES + 1)
          );
          return Array.from({ length: VISIBLE_PAGES }, (unused, index) => start + index);
        },
      },
      methods: {
        go(page) {
          if (this.loading || page < 1 || page > this.totalPages || page === this.page) {
            return;
          }
          this.$emit("page", page);
        },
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
