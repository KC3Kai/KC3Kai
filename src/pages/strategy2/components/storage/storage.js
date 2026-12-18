(() => {
  "use strict";
  /* global KC3Strategy2, KC3Database */

  /**
   * Makes the state of one list section.
   * @param {Object} labels - title and column names of the section
   * @return {Object} section state
   */
  const makeSection = (labels) => Object.assign({
    rows: [],
    loading: false,
    total: null,
    quota: null,
    // Biggest first: rows (IndexedDB) or size (localStorage)
    sortBy: "size",
    sortDesc: true,
    filter: "",
  }, labels);

  KC3Strategy2.components.Storage = KC3Strategy2.loadComponent(
    "components/storage/storage.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
      },
      data: () => ({
        // Key order is the order of the groups on the page and in the contents bar
        sections: {
          idb: makeSection({
            id: "idb",
            title: "IndexedDB (KC3)",
            nameLabel: "Table",
            sizeLabel: "Rows",
            percentLabel: "% of all rows",
            unitLabel: "tables",
            // Counts load after the first paint
            loading: true,
          }),
          local: makeSection({
            id: "local",
            title: "localStorage",
            nameLabel: "Key",
            sizeLabel: "Size",
            percentLabel: "% quota",
            unitLabel: "keys",
          }),
        },
      }),
      mounted() {
        // localStorage reads are synchronous and fast
        this.loadLocalStorage();
        this.cancelLoad = KC3Strategy2.utils.afterPaint(() => this.loadIndexedDb());
      },
      beforeUnmount() {
        this.cancelLoad();
        this.destroyed = true;
      },
      methods: {

        // #region LOAD

        /** Reads the size of each localStorage key, as `Storage.prototype.usedSpace` counts it. */
        loadLocalStorage() {
          const section = this.sections.local;
          section.rows = Object.keys(localStorage).map((key) => ({
            name: key,
            size: key.length + localStorage.getItem(key).length,
          }));
          section.total = section.rows.reduce((sum, row) => sum + row.size, 0);
          section.quota = localStorage.quotaLength;
        },

        /**
         * Counts the rows of each IndexedDB table, and reads the origin usage.
         * A failed count shows "?"; a failed estimate shows "Origin: n/a".
         * @return {Promise} resolves when the section is set
         */
        loadIndexedDb() {
          const section = this.sections.idb;
          const tables = KC3Database.con.tables;
          const counts = Promise.allSettled(tables.map((table) => table.count()));
          const estimate = navigator.storage && navigator.storage.estimate
            ? navigator.storage.estimate().catch(() => null)
            : Promise.resolve(null);
          return Promise.all([counts, estimate]).then(([results, usage]) => {
            // The page can unmount before the counts resolve
            if (this.destroyed) {
              return;
            }
            section.rows = tables.map((table, index) => ({
              name: table.name,
              size: results[index].status === "fulfilled" ? results[index].value : null,
            }));
            if (usage) {
              section.total = usage.usage;
              section.quota = usage.quota;
            }
            section.loading = false;
          });
        },

        // #endregion

        // #region VIEW

        /**
         * Scrolls to a group; its `scroll-margin-top` stops it under the contents bar.
         * @param {string} id - section id, "idb" or "local"
         */
        jumpTo(id) {
          const group = this.$el.querySelector(".storage_" + id);
          if (group) {
            group.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        },

        /**
         * Filters the rows of a section by name, then sorts them.
         * @param {Object} section - section state
         * @return {Object[]} rows to show
         */
        viewRows(section) {
          // ponytail: plain substring, so RegExp characters match literally
          const filter = section.filter.trim().toLowerCase();
          const rows = filter
            ? section.rows.filter((row) => row.name.toLowerCase().includes(filter))
            : section.rows.slice();
          const byName = (a, b) => a.name.localeCompare(b.name);
          const compare = section.sortBy === "size"
            ? (a, b) => ((a.size || 0) - (b.size || 0)) || byName(a, b)
            : byName;
          rows.sort(compare);
          return section.sortDesc ? rows.reverse() : rows;
        },

        /**
         * Sorts by a column; a second click on the same column reverses the order.
         * @param {Object} section - section state
         * @param {string} column - "name" or "size"
         */
        toggleSort(section, column) {
          if (section.sortBy === column) {
            section.sortDesc = !section.sortDesc;
          } else {
            section.sortBy = column;
            section.sortDesc = false;
          }
        },

        /**
         * @param {Object} section - section state
         * @param {string} column - "name" or "size"
         * @return {string} sort arrow of the column, or ""
         */
        sortArrow(section, column) {
          if (section.sortBy !== column) {
            return "";
          }
          return section.sortDesc ? "▼" : "▲";
        },

        /**
         * @param {Object} section - section state
         * @param {Object} row - one row
         * @return {number} percent of the row: of the quota (localStorage) or of all rows (IndexedDB)
         */
        rowPercent(section, row) {
          const base = section.id === "local"
            ? section.quota
            : section.rows.reduce((sum, item) => sum + (item.size || 0), 0);
          return base ? (row.size || 0) / base * 100 : 0;
        },

        /**
         * @param {number} percent - a percent value
         * @return {string} the bar width, from 0% to 100%
         */
        barWidth(percent) {
          return Math.min(100, Math.max(0, percent)) + "%";
        },

        /**
         * @param {number} percent - a percent value
         * @return {string} percent with one decimal, rounded down as the Clear Data line
         */
        percentText(percent) {
          return (Math.floor(percent * 10) / 10).toFixed(1) + "%";
        },

        /**
         * @param {number} chars - a size in characters
         * @return {string} size in K (1,024 characters)
         */
        kiloText(chars) {
          return Math.floor(chars / 1024).toLocaleString() + "K";
        },

        /**
         * @param {?number} count - a row count, null when it failed
         * @return {string} the count with thousands separators, or "?"
         */
        countText(count) {
          return count === null ? "?" : count.toLocaleString();
        },

        /**
         * @param {Object} section - section state
         * @param {Object} row - one row
         * @return {string} the size text of a row
         */
        sizeText(section, row) {
          return section.id === "local" ? this.kiloText(row.size) : this.countText(row.size);
        },

        /**
         * @param {Object} section - section state
         * @return {string} the total text of the section header
         */
        totalText(section) {
          if (section.loading) {
            return "";
          }
          if (section.total === null || !section.quota) {
            return section.id === "local" ? "" : "Origin: n/a";
          }
          return section.id === "local"
            ? `Used ${this.kiloText(section.total)} / ${this.kiloText(section.quota)}`
            : `Origin ${this.bytesText(section.total)} / ${this.bytesText(section.quota)}`;
        },

        /**
         * @param {number} bytes - a size in bytes
         * @return {string} size in M or G with one decimal
         */
        bytesText(bytes) {
          const mega = bytes / 1024 / 1024;
          return mega >= 1024
            ? (mega / 1024).toFixed(1) + "G"
            : mega.toFixed(1) + "M";
        },

        // #endregion

      },
    }
  );
})();
