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
      beforeUnmount() {
        this.listenKeys(false);
      },
      methods: {
        /**
         * Listen to the page keys only while the mouse is over the pager,
         * so the keys still work as usual on the rest of the page.
         * @param {boolean} on - true on mouseenter, false on mouseleave
         */
        listenKeys(on) {
          // ponytail: not in data, the bound handler must stay the same object to remove it
          this.onKey = this.onKey || this.pageKey.bind(this);
          window[on ? "addEventListener" : "removeEventListener"]("keydown", this.onKey);
        },
        /** Left or A: previous page. Right or D: next page. Q: first page. E: last page. */
        pageKey(event) {
          if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey
            || event.target.closest("input, select, textarea, [contenteditable]")) {
            return;
          }
          const target = {
            ArrowLeft: this.page - 1,
            KeyA: this.page - 1,
            ArrowRight: this.page + 1,
            KeyD: this.page + 1,
            KeyQ: 1,
            KeyE: this.totalPages,
          }[event.code];
          if (!target) {
            return;
          }
          // Arrow keys would also scroll the page sideways
          event.preventDefault();
          this.go(target);
        },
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
