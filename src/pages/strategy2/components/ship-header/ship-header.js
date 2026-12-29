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
            "data-column": name === "sortno" ? "name" : name,
          };
        },
        /**
         * The line at the new place. The name block has 2 header cells: the line is
         * before the name or after `sortno`.
         * @param {string} name - column name
         * @returns {object} classes of a header cell
         */
        dropClass(name) {
          const column = name === "sortno" ? "name" : name;
          const isTarget = this.dropColumn === column && this.dragColumn !== column;
          return {
            drop_before: isTarget && !this.isDropAfter && name !== "sortno",
            drop_after: isTarget && this.isDropAfter && name !== "name",
          };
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
            const column = cell.dataset.column;
            const rects = [...event.currentTarget.querySelectorAll(`[data-column="${column}"]`)]
              .map((element) => element.getBoundingClientRect());
            const middle = (rects[0].left + rects[rects.length - 1].right) / 2;
            this.dropColumn = column;
            this.isDropAfter = event.clientX > middle;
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
