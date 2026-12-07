(() => {
  "use strict";
  /* global KC3Strategy2 */

  KC3Strategy2.components.ShipGrid = KC3Strategy2.loadComponent(
    "components/ship-grid/ship-grid.html",
    {
      props: {
        rows: { type: Array, required: true },
        columns: { type: Object, required: true },
        sorters: { type: Array, required: true },
        view: { type: Object, required: true },
      },
      emits: [
        "sort",
        "ready",
        "row-dragstart",
        "row-dragend",
      ],
      data: () => ({
        scrollLeft: 0,
        dragImage: null,
      }),
      mounted() {
        this.$emit("ready");
      },
      computed: {
        orderMap() {
          const map = {};
          (this.columns.order || []).forEach((name, index) => {
            map[name] = index;
          });
          return map;
        },
        hiddenColumns() {
          return new Set(this.columns.hidden || []);
        },
        headerStyle() {
          // Keep the header row in sync with the list horizontal scroll
          return {
            transform: `translateX(${-this.scrollLeft}px)`,
          };
        },
      },
      methods: {
        cellStyle(name) {
          const order = this.orderMap[name];
          if (order === undefined) {
            return {
              order: (this.columns.order || []).length + 1,
              display: "none",
            };
          }
          return {
            order,
          };
        },
        cellClass(name) {
          return {
            hidden: this.hiddenColumns.has(name),
          };
        },
        isSorted(name) {
          return this.sorters.some((sorter) => sorter.name === name);
        },
        sort(name) {
          this.$emit("sort", name);
        },
        statIcon(name) {
          return KC3Meta.statIcon(name);
        },
        pageLabel(index) {
          return KC3Meta.term("ShipListPageNoPattern").format(Math.ceil((index + 1) / 10));
        },
        onScroll(event) {
          this.scrollLeft = event.target.scrollLeft;
        },
        onRowDragStart(event, row) {
          if (!row.draggable) {
            return;
          }
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData("text/plain", String(row.ship.id));
          const icon = event.currentTarget.querySelector(".ship_img .ship_icon");
          if (icon) {
            // The list icon is 20px; draw a 28px copy like the classic room.
            // A canvas is ready at once, a cloned img can still be loading
            // when Chrome snapshots the preview.
            this.removeDragImage();
            if (icon.complete && icon.naturalWidth) {
              const image = document.createElement("canvas");
              image.className = "ship_icon_dragged";
              image.width = 28;
              image.height = 28;
              const context = image.getContext("2d");
              const scale = Math.max(28 / icon.naturalWidth, 28 / icon.naturalHeight);
              const width = icon.naturalWidth * scale;
              const height = icon.naturalHeight * scale;
              context.drawImage(icon, (28 - width) / 2, (28 - height) / 2, width, height);
              document.body.appendChild(image);
              this.dragImage = image;
              event.dataTransfer.setDragImage(image, 18, 18);
            } else {
              event.dataTransfer.setDragImage(icon, 18, 18);
            }
          }
          this.$emit("row-dragstart", row.ship);
        },
        onRowDragEnd() {
          this.removeDragImage();
          this.$emit("row-dragend");
        },
        removeDragImage() {
          if (this.dragImage) {
            this.dragImage.remove();
            this.dragImage = null;
          }
        },
      },
    }
  );
})();
