(() => {
  "use strict";
  /* global Vue, KC3Strategy2 */

  const Constants = KC3Strategy2.shipListConstants;
  const Utils = KC3Strategy2.shipListUtils;

  const VIEW_FIELDS = {
    equip: "equip",
    equipicons: "equipicons",
    pages: "page",
    scroll: "scroll",
    lock: "lock",
    class: "ctype",
    tooltip: "tooltip",
  };

  // Heavy tooltip content is built only when a row comes near the view,
  // one row at a time, and dropped when the list is rendered again.
  const rowBuildStates = new WeakMap();

  const rowBuildState = (listElem) => {
    let state = rowBuildStates.get(listElem);
    if (state) {
      return state;
    }
    state = {
      limiter: KC3QueueManager.newTooltipLimiter(1),
      builds: new Map(),
      observer: null,
    };
    if (typeof window.IntersectionObserver === "function") {
      state.observer = new window.IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) {
            continue;
          }
          state.observer.unobserve(entry.target);
          const builds = state.builds.get(entry.target);
          state.builds.delete(entry.target);
          if (!builds || !builds.length || !entry.target.isConnected) {
            continue;
          }
          KC3QueueManager.deferTooltip(() => builds.forEach((build) => build()), 5, state.limiter);
        }
      }, { rootMargin: "300px 0px" });
    }
    rowBuildStates.set(listElem, state);
    return state;
  };

  const resetRowTooltips = (listEl) => {
    if (!listEl) {
      return;
    }
    const listElem = listEl[0] || listEl;
    const state = rowBuildStates.get(listElem);
    if (!state) {
      return;
    }
    if (state.observer) state.observer.disconnect();
    if (state.limiter) KC3QueueManager.cancelTooltips(state.limiter);
    rowBuildStates.delete(listElem);
  };

  const addRowTooltipBuild = (listEl, rowEl, build) => {
    const listElem = listEl[0] || listEl;
    const rowElem = rowEl[0] || rowEl;
    // Skip rows of a render pass that was already replaced.
    if (!listElem.isConnected || !rowElem.isConnected) {
      return;
    }
    const state = rowBuildState(listElem);
    if (!state.observer) {
      KC3QueueManager.deferTooltip(build, 5, state.limiter);
      return;
    }
    let builds = state.builds.get(rowElem);
    if (!builds) {
      builds = [];
      state.builds.set(rowElem, builds);
      state.observer.observe(rowElem);
    }
    builds.push(build);
  };

  /**
   * Lazy tooltip setup for one ship row: name, class, type, sup stats, and equipment.
   * Both ship list tabs share this set.
   */
  const addRowTooltips = (listEl, rowEl) => {
    addRowTooltipBuild(listEl, rowEl, () => {
      $(".ship_name, .ship_class, .ship_type, .ship_hp, .ship_as, .ship_lk, .ship_equip", rowEl)
        .lazyInitTooltip({ content: $.lazyTooltipContent });
    });
  };

  KC3Strategy2.components.ShipList = KC3Strategy2.loadComponent(
    "components/ship-list/ship-list.html",
    {
      components: {
        "ship-filter": KC3Strategy2.components.ShipFilter,
        "ship-grid": KC3Strategy2.components.ShipGrid,
        "ship-row": KC3Strategy2.components.ShipRow,
      },
      props: {
        columns: { type: Object, required: true },
        filterLayout: { type: Array, required: true },
        initialSettings: { type: Object, default: () => ({}) },
        mode: { type: String, default: "ships" },
        lockPlans: { type: Array, default: null },
      },
      emits: [
        "change",
        "ready",
        "sally-click",
        "row-dragstart",
        "row-dragend",
      ],
      data() {
        const settings = this.initialSettings || {};
        const savedSorters = settings.sorters && settings.sorters.length
          ? settings.sorters
          : [
            {
              name: "lv",
              reverse: false,
            },
          ];
        const sorters = savedSorters.filter((sorter) => sorter && sorter.name);
        return {
          ships: [],
          exslotGears: Utils.buildExslotGears(),
          filters: Utils.normalizeFilters(settings.filters),
          view: Utils.normalizeView(settings.views),
          sorters,
          columnsOrder: Utils.mergeColumnsOrder(this.columns.order, settings.columnsOrder),
          multiKey: sorters.length > 1,
          showHiddenColumns: false,
          ready: false,
          rowReadyTimer: null,
          cancelLoad: null,
        };
      },
      computed: {
        /**
         * The page columns; the class column only when the class option is "Column".
         * @returns {object} columns with `order` and `hidden`
         */
        gridColumns() {
          if (this.view.ctype === "column") {
            return this.columns;
          }
          return Object.assign({}, this.columns, {
            order: this.columns.order.filter((name) => name !== "class"),
          });
        },
        /**
         * The place of each column, for `cellStyle` of the grid.
         * @returns {object} CSS variables
         */
        columnsStyle() {
          const style = {};
          Utils.fullColumnsOrder(this.columns.order, this.columnsOrder).forEach((name, index) => {
            style[`--column-${name}`] = index;
          });
          return style;
        },
        isColumnsOrderChanged() {
          return this.columnsOrder.join() !== Utils.movableColumns(this.columns.order).join();
        },
        activeFilterNames() {
          const names = [
            "stype",
          ];
          this.filterLayout.forEach((group) => {
            group.columns.forEach((column) => {
              column.forEach((name) => {
                const definition = KC3Strategy2.shipFilterConstants.FILTERS[name];
                if (definition && definition.kind !== "view") {
                  names.push(name);
                }
              });
            });
          });
          return names;
        },
        displayState() {
          return {
            equip: this.view.equip ? "yes" : "no",
            equipicons: this.view.equipicons ? "yes" : "no",
            lock: [
              "none",
              "yes",
              "no",
            ][this.view.lock],
            pages: this.view.page ? "yes" : "no",
            scroll: this.view.scroll ? "fix" : "none",
            class: this.view.ctype || "no",
            tooltip: this.view.tooltip ? "yes" : "no",
          };
        },
        lockPlanMap() {
          const map = {};
          (this.lockPlans || []).forEach((ids, tag) => {
            (ids || []).forEach((id) => {
              map[id] = tag;
            });
          });
          return map;
        },
        decoratedShips() {
          if (!this.lockPlans) {
            return this.ships;
          }
          return this.ships.map((ship) => {
            const lockPlan = this.lockPlanMap[ship.id];
            return lockPlan === undefined
              ? ship
              : Object.assign({}, ship, { lockPlan });
          });
        },
        filteredShips() {
          return this.decoratedShips.filter((ship) =>
            Utils.matchesFilters(
              this.filters,
              ship,
              this.decoratedShips,
              this.view,
              this.activeFilterNames
            ) && Utils.matchesNameLevel(ship, this.filters, this.view)
          );
        },
        allSortedShips() {
          return this.decoratedShips.slice()
            .sort(Utils.makeComparator(this.sorters, this.view, this.mode));
        },
        displayRows() {
          const visibleIds = new Set(this.filteredShips.map((ship) => ship.id));
          let index = 0;
          return this.allSortedShips.map((ship) => {
            const visible = visibleIds.has(ship.id);
            const row = {
              ship,
              visible,
              index: visible ? index : -1,
              draggable: this.rowDraggable(ship),
              classes: [
                this.rowClass(ship, visible ? index : -1),
                { ship_hidden: !visible },
              ],
            };
            if (visible) {
              index += 1;
            }
            return row;
          });
        },
        sortedShips() {
          return this.displayRows
            .filter((row) => row.visible)
            .map((row) => row.ship);
        },
        visibleCount() {
          return this.filteredShips.length;
        },
        sorterDescription() {
          const definitions = Utils.buildSorters(this.view);
          return this.sorters
            .filter((sorter) => definitions[sorter.name])
            .map((sorter) => {
              const definition = definitions[sorter.name];
              return KC3Meta.term(definition.desc) + KC3Meta.term(
                sorter.reverse ? "ShipListSortDescend" : "ShipListSortAscend"
              );
            })
            .join(" > ");
        },
      },
      watch: {
        sortedShips() {
          this.$nextTick(() => {
            this.refreshRows();
            this.measureHiddenColumns();
            this.adjustHeight();
          });
        },
        filters: {
          deep: true,
          handler() {
            this.emitChange();
          },
        },
        sorters: {
          deep: true,
          handler() {
            this.emitChange();
          },
        },
        view: {
          deep: true,
          handler() {
            this.emitChange();
          },
        },
        columnsOrder() {
          this.emitChange();
        },
        "view.tooltip"() {
          this.$nextTick(this.refreshRows);
        },
        "view.equipicons"() {
          this.$nextTick(this.refreshRows);
        },
        "view.ctype"() {
          this.$nextTick(this.refreshRows);
        },
        "view.scroll"() {
          this.$nextTick(this.adjustHeight);
        },
        "view.page"() {
          this.$nextTick(this.adjustHeight);
        },
      },
      mounted() {
        this.exslotGears = Utils.buildExslotGears();
        this.ready = true;
        this.cancelLoad = KC3Strategy2.utils.afterPaint(() => {
          if (this.$el && this.$el.isConnected) {
            this.loadShips();
          }
        });
      },
      beforeUnmount() {
        if (this.cancelLoad) {
          this.cancelLoad();
          this.cancelLoad = null;
        }
        if (this.rowReadyTimer) {
          clearTimeout(this.rowReadyTimer);
          this.rowReadyTimer = null;
        }
        const list = this.$el.querySelector(".ship_list");
        if (list) {
          resetRowTooltips(list);
        }
      },
      methods: {
        loadShips() {
          PlayerManager.loadFleets();
          KC3ShipManager.load();
          KC3GearManager.load();
          this.ships = Object.keys(KC3ShipManager.list)
            .map((key) => KC3ShipManager.list[key])
            // Exclude ship(s) that not exist in master to avoid render error
            .filter((shipObj) => KC3Master.ship(shipObj.masterId))
            .map((shipObj) => Utils.mapShip(shipObj, this.exslotGears));
        },
        onGridReady() {
          // Auto show hidden columns if page width wide enough
          if ($("#wrapper").width() >= 1200) {
            this.showHiddenColumns = true;
          }
          this.$nextTick(() => {
            this.refreshRows();
            this.measureHiddenColumns();
            this.adjustHeight();
            this.$emit("ready");
          });
        },
        onRowReady() {
          // Ships rows render in an async child, so the first grid pass can run
          // before any cell exists. Re-run once the batch has mounted.
          if (this.rowReadyTimer) {
            return;
          }
          this.rowReadyTimer = setTimeout(() => {
            this.rowReadyTimer = null;
            this.refreshRows();
            this.measureHiddenColumns();
            this.adjustHeight();
          }, 0);
        },
        getSettings() {
          const settings = {
            sorters: this.sorters.map((sorter) => ({
              name: sorter.name,
              reverse: sorter.reverse,
            })),
            filters: JSON.parse(JSON.stringify(this.filters)),
            views: Object.assign({}, this.view),
          };
          // No default order in the storage: a new version can change it
          if (this.isColumnsOrderChanged) {
            settings.columnsOrder = this.columnsOrder.slice();
          }
          return settings;
        },
        emitChange() {
          if (!this.ready) {
            return;
          }
          this.$emit("change", this.getSettings());
        },
        resetAll() {
          // Keep the type order, reset ignores it
          const stypeOrder = this.filters.stypeOrder;
          const filters = Utils.defaultFilters();
          filters.stypeOrder = stypeOrder;
          this.filters = filters;
          this.sorters = [
            {
              name: "lv",
              reverse: false,
            },
          ];
          this.multiKey = false;
          this.view = Object.assign({}, Constants.DEFAULT_VIEW);
        },
        /** @param {{name: string, target: string, isAfter: boolean}} move - see `Utils.moveColumn` */
        moveColumn({ name, target, isAfter }) {
          const order = Utils.moveColumn(this.columnsOrder, name, target, isAfter);
          if (order.join() !== this.columnsOrder.join()) {
            this.columnsOrder = order;
          }
        },
        resetColumns() {
          this.columnsOrder = Utils.movableColumns(this.columns.order);
        },
        toggleMultiKey() {
          this.multiKey = !this.multiKey;
          if (!this.multiKey && this.sorters.length > 1) {
            this.sorters = [
              Object.assign({}, this.sorters[0]),
            ];
          }
        },
        onSort(name) {
          const last = this.sorters[this.sorters.length - 1];
          if (last && last.name === name) {
            last.reverse = !last.reverse;
          } else if (this.multiKey) {
            const existing = this.sorters.find((sorter) => sorter.name === name);
            if (existing) {
              existing.reverse = !existing.reverse;
            } else {
              this.sorters.push({
                name,
                reverse: false,
              });
            }
          } else {
            this.sorters = [
              {
                name,
                reverse: false,
              },
            ];
          }
        },
        setView(change) {
          const view = Object.assign({}, this.view);
          switch (change.name) {
            case "equip":
              view.equip = change.value === "yes" ? 1 : 0;
              break;
            case "equipicons":
              view.equipicons = change.value === "yes";
              break;
            case "lock":
              view.lock = [
                "none",
                "yes",
                "no",
              ].indexOf(change.value);
              break;
            case "pages":
              view.page = change.value === "yes";
              break;
            case "scroll":
              view.scroll = change.value === "fix";
              break;
            case "class":
              view.ctype = change.value === "no" ? false : change.value;
              break;
            case "tooltip":
              view.tooltip = change.value === "yes";
              break;
          }
          // Change the keys in place: a new object is a new prop for every ship-row,
          // so all rows would render again for one view option.
          Object.assign(this.view, view);
        },
        resetViewRows(names) {
          const view = Object.assign({}, this.view);
          names.forEach((name) => {
            const field = VIEW_FIELDS[name];
            if (field && Constants.DEFAULT_VIEW[field] !== undefined) {
              view[field] = Constants.DEFAULT_VIEW[field];
            }
          });
          Object.assign(this.view, view);
        },
        toggleHiddenColumns() {
          this.showHiddenColumns = !this.showHiddenColumns;
          this.$nextTick(() => {
            this.measureHiddenColumns();
            this.adjustHeight();
          });
        },
        adjustHeight() {
          const wrapper = this.$el.querySelector(".page_padding");
          const list = this.$el.querySelector(".ship_list");
          if (!wrapper || !list) {
            return;
          }
          wrapper.style.setProperty("--shipListOffsetTop", `${$(list).offset().top}px`);
        },
        measureHiddenColumns() {
          const wrapper = this.$el.querySelector(".page_padding");
          if (!wrapper || !this.showHiddenColumns) {
            return;
          }
          const firstRow = wrapper.querySelector(".ship_list .ship_item");
          let total = 0;
          if (firstRow) {
            firstRow.querySelectorAll(".ship_field.hidden").forEach((field) => {
              total += $(field).outerWidth() + 1;
            });
          }
          wrapper.style.setProperty("--hiddenColumnsWidth", `${total}px`);
        },
        refreshRows() {
          const list = this.$el.querySelector(".ship_list");
          if (!list) {
            return;
          }
          resetRowTooltips(list);
          // One lookup map per pass: find() per row reads the reactive array rows x ships times.
          const shipsById = new Map(Vue.toRaw(this.ships).map((ship) => [ship.id, ship]));
          list.querySelectorAll(".ship_item:not(.ship_hidden)")
            .forEach((row) => this.setupRow(row, list, shipsById));
          this.applyNameTitles(list);
        },
        applyNameTitles(list) {
          const names = [...list.querySelectorAll(".ship_item:not(.ship_hidden) .ship_name")];
          if (!names.length) {
            return;
          }
          if (this.mode === "locking") {
            names.forEach((name) => name.setAttribute("title", name.textContent));
            return;
          }
          // Every name cell has the same width, so measure text with canvas.
          // Reading scrollWidth per row would force a layout of each row, since
          // .ship_item uses content-visibility: auto.
          const sample = names[0];
          const width = sample.clientWidth;
          const context = document.createElement("canvas").getContext("2d");
          if (!width || !context) {
            return;
          }
          const style = window.getComputedStyle(sample);
          context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
          names.forEach((name) => {
            if (context.measureText(name.textContent).width > width) {
              name.setAttribute("title", name.textContent);
            }
          });
        },
        setupRow(row, list, shipsById) {
          const ship = shipsById.get(Number(row.dataset.shipId));
          if (!ship) {
            return;
          }
          const icon = row.querySelector(".ship_img .ship_icon");
          const $icon = $(icon);
          $icon.tooltipIfAny("destroy");
          if (this.view.tooltip) {
            const shipObj = KC3ShipManager.get(ship.id);
            if (shipObj.exists()) {
              const template = this.$refs.tooltipTemplate;
              // Like the other row tooltips: the widget is set up when the row comes
              // near the view, and the heavy HTML is built only when the tooltip opens.
              // A closure, not $.lazyTooltipContentRaw: with items "div" jQuery UI calls
              // content on the parent div of the icon img, not on the img.
              addRowTooltipBuild(list, row, () => {
                $icon.tooltip({
                  position: {
                    my: "left top",
                    at: "left+25 bottom",
                  },
                  items: "div",
                  content: () => shipObj.htmlTooltip($(template).clone()).prop("outerHTML"),
                  open: KC3Ship.onShipTooltipOpen,
                });
              });
            }
          }
          row.querySelectorAll(".ship_equip_icon[data-gear-id]").forEach((cell) => {
            const gearId = Number(cell.dataset.gearId);
            if (!gearId) {
              return;
            }
            const gear = KC3GearManager.get(gearId);
            if (gear.isDummy()) {
              return;
            }
            const img = cell.querySelector("img");
            if (!img) {
              return;
            }
            addRowTooltipBuild(list, row, () => {
              img.tooltipBuild = () => gear.htmlTooltip(Number(cell.dataset.slotSize), ship.ship);
              img.setAttribute("titlealt", "");
              img.style.display = "inline";
            });
          });
          addRowTooltips(list, row);
        },
        statIcon(name) {
          return KC3Meta.statIcon(name);
        },
        rowClass(ship, index) {
          return {
            even: index % 2 === 0,
            odd: index % 2 !== 0,
            "remodel-max": !ship.remodel,
            "remodel-able": !!ship.remodel,
            "modernization-max": !!ship.statmax,
            "modernization-able": !ship.statmax,
          };
        },
        rowDraggable(ship) {
          return this.mode === "locking" && ship.sally === 0;
        },
      },
    }
  );
})();
