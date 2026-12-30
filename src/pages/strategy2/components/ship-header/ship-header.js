(() => {
  "use strict";
  /* global KC3Strategy2 */

  /** Not `text/plain`: the lock boxes read a ship id from that type. */
  const COLUMN_DRAG_TYPE = "application/x-kc3-column";

  /** The header row. Not a part of the grid: a drag must not check all ship rows. */
  KC3Strategy2.components.ShipHeader = KC3Strategy2.loadComponent(
    "components/ship-header/ship-header.html",
    {
      props: {
        sorters: { type: Array, required: true },
        cellStyle: { type: Function, required: true },
        cellClass: { type: Function, required: true },
      },
      emits: [
        "sort",
        "column-move",
      ],
      data: () => ({
        /** Dragged column, "" without a drag. */
        dragColumn: "",
        /** Column under the dragged one, "" without a target. */
        dropColumn: "",
        isDropAfter: false,
      }),
      methods: {
        isSorted(name) {
          return this.sorters.some((sorter) => sorter.name === name);
        },
        statIcon(name) {
          return KC3Meta.statIcon(name);
        },

        // #region DRAG A COLUMN

        /**
         * @param {string} name - column name
         * @returns {object} attributes of a header cell that the user can drag
         */
        columnAttrs(name) {
          return {
            draggable: true,
            "data-column": name,
          };
        },
        /**
         * The line at the new place.
         * @param {string} name - column name
         * @returns {object} classes of a header cell
         */
        dropClass(name) {
          const isTarget = this.dropColumn === name && this.dragColumn !== name;
          return {
            drop_before: isTarget && !this.isDropAfter,
            drop_after: isTarget && this.isDropAfter,
          };
        },
        /** Chrome drags selected text instead of the cell: remove the selection before a drag. */
        clearSelection() {
          window.getSelection().removeAllRanges();
        },
        onDragStart(event) {
          const cell = event.target.closest("[data-column]");
          if (!cell) {
            return;
          }
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData(COLUMN_DRAG_TYPE, cell.dataset.column);
          this.dragColumn = cell.dataset.column;
        },
        onDragOver(event) {
          if (!this.dragColumn) {
            return;
          }
          const cell = event.target.closest("[data-column]");
          if (cell) {
            const rect = cell.getBoundingClientRect();
            this.dropColumn = cell.dataset.column;
            this.isDropAfter = event.clientX > rect.left + rect.width / 2;
          }
          if (!this.dropColumn) {
            return;
          }
          event.preventDefault();
          event.dataTransfer.dropEffect = "move";
        },
        onDragLeave(event) {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            this.dropColumn = "";
          }
        },
        onDrop(event) {
          if (!this.dragColumn || !this.dropColumn) {
            return;
          }
          event.preventDefault();
          this.$emit("column-move", {
            name: this.dragColumn,
            target: this.dropColumn,
            isAfter: this.isDropAfter,
          });
          this.onDragEnd();
        },
        onDragEnd() {
          this.dragColumn = "";
          this.dropColumn = "";
        },

        // #endregion
      },
    }
  );
})();
