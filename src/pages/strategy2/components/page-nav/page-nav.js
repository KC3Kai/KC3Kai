(() => {
  "use strict";
  /* global KC3Strategy2 */

  /** Page links shown around the current page, as the classic twbsPagination `visiblePages`. */
  const VISIBLE_PAGES = 9;

  /**
   * Page links (First, Prev, numbers, Next, Last) with the classic twbsPagination markup.
   * The template is only the `ul`: the parent keeps its own `page_panel` wrapper,
   * so classic theme selectors such as `.page_panel ul.pagination` still match.
   * Emits `page` with the 1-based page number, only for a page in range that is not the current one.
   */
  KC3Strategy2.components.PageNav = KC3Strategy2.loadComponent(
    "components/page-nav/page-nav.html",
    {
      props: {
        page: {
          type: Number,
          required: true,
        },
        totalPages: {
          type: Number,
          required: true,
        },
        /** Ignore clicks, for example while a page loads. */
        disabled: Boolean,
      },
      emits: ["page"],
      computed: {
        /** The page numbers to show, centered on the current page where possible. */
        visiblePages() {
          if (this.totalPages <= VISIBLE_PAGES) {
            return Array.from({ length: this.totalPages }, (unused, index) => index + 1);
          }
          const start = Math.max(
            1,
            Math.min(this.page - Math.floor(VISIBLE_PAGES / 2), this.totalPages - VISIBLE_PAGES + 1)
          );
          return Array.from({ length: VISIBLE_PAGES }, (unused, index) => start + index);
        },
      },
      methods: {
        go(page) {
          if (this.disabled || page < 1 || page > this.totalPages || page === this.page) {
            return;
          }
          this.$emit("page", page);
        },
      },
    }
  );
})();
