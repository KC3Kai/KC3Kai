(() => {
  "use strict";
  /* global KC3Strategy2 */

  const FILTERS = KC3Strategy2.shipFilterConstants.FILTERS;
  const GROUP_TITLES = {
    status: "ShipListGroupStatus",
    equipment: "ShipListGroupEquipment",
    display: "ShipListGroupDisplay",
  };

  const cloneFilterState = (state) => {
    const cloned = Object.assign({}, state);
    cloned.stype = Object.assign({}, state.stype);
    cloned.levelrange = state.levelrange.slice();
    return cloned;
  };

  const copyWith = (state, name, value) => {
    const cloned = cloneFilterState(state);
    cloned[name] = value;
    return cloned;
  };

  KC3Strategy2.components.ShipFilter = KC3Strategy2.loadComponent(
    "components/ship-filter/ship-filter.html",
    {
      components: {
        "order-type-select": KC3Strategy2.components.OrderTypeSelect,
      },
      props: {
        layout: { type: Array, required: true },
        modelValue: { type: Object, required: true },
        display: { type: Object, required: true },
        visibleCount: { type: Number, default: 0 },
        exslotGears: { type: Object, default: () => ({}) },
        showColumnToggle: { type: Boolean, default: false },
      },
      emits: [
        "update:modelValue",
        "view-change",
        "view-reset",
        "fold",
        "toggle-columns",
      ],
      data: () => ({
        folded: false,
      }),
      computed: {
        cards() {
          return this.layout.map((group) => ({
            group: group.group,
            title: GROUP_TITLES[group.group] || group.group,
            columns: group.columns.map((column) => column.map((name) => this.filterOf(name))),
          }));
        },
        orderedTypes() {
          const stypes = this.modelValue.stypeOrder === "ingame"
            ? KC3Meta.gameSortedStypes()
            : KC3Meta.sortedStypes();
          return stypes.filter((stype) => stype.id && stype.order < 999);
        },
        nameError() {
          const value = this.modelValue.showname;
          if (!value) {
            return false;
          }
          try {
            new RegExp(value, "iu");
            return false;
          } catch (e) {
            return true;
          }
        },
        levelErrors() {
          return this.modelValue.levelrange.map((value) => {
            if (value === "") {
              return false;
            }
            const level = Number(value);
            return !Number.isInteger(level) || level < 1 || level > KC3Ship.getMaxLevel();
          });
        },
      },
      methods: {
        filterOf(name) {
          const definition = FILTERS[name];
          console.assert(definition, "unknown ship filter", name);
          return Object.assign({ id: name }, definition);
        },
        selected(filter, option) {
          const source = filter.kind === "view" ? this.display : this.modelValue;
          return source[filter.id] === option.value;
        },
        optionTitle(filter, option) {
          if (option.title) {
            return KC3Meta.term(option.title);
          }
          if (option.type2id !== undefined) {
            return KC3Meta.gearTypeName(2, option.type2id);
          }
          if (option.type3id !== undefined) {
            return KC3Meta.gearTypeName(3, option.type3id);
          }
          if (option.gearid !== undefined) {
            const ids = typeof option.gearid === "string" && this.exslotGears[option.gearid]
              ? this.exslotGears[option.gearid]
              : [].concat(option.gearid);
            return ids.map((id) => KC3Meta.gearNameById(id)).join(", ");
          }
          return null;
        },
        optionText(option) {
          return option.text || KC3Meta.term(option.term);
        },
        selectOption(filter, option) {
          if (filter.kind === "view") {
            this.$emit("view-change", { name: filter.id, value: option.value });
            return;
          }
          this.$emit("update:modelValue", copyWith(this.modelValue, filter.id, option.value));
        },
        resetGroup(card) {
          let filters = cloneFilterState(this.modelValue);
          const viewNames = [];
          card.columns.forEach((column) => {
            column.forEach((filter) => {
              if (filter.kind === "view") {
                viewNames.push(filter.id);
                return;
              }
              const defaultValue = filter.options[0].value;
              filters[filter.id] = defaultValue;
            });
          });
          this.$emit("update:modelValue", filters);
          if (viewNames.length) {
            this.$emit("view-reset", viewNames);
          }
        },
        typeChecked(id) {
          return !!this.modelValue.stype[id];
        },
        allFilterTypes() {
          return KC3Strategy2.shipListUtils.filterStypes();
        },
        setAllTypes(value) {
          const filters = cloneFilterState(this.modelValue);
          this.allFilterTypes().forEach((stype) => {
            filters.stype[stype] = value;
          });
          this.$emit("update:modelValue", filters);
        },
        toggleType(stype, event) {
          const filters = cloneFilterState(this.modelValue);
          if (event && event.altKey) {
            // Only select this ship type if Alt key held
            this.allFilterTypes().forEach((id) => {
              filters.stype[id] = false;
            });
            filters.stype[stype.id] = true;
          } else {
            filters.stype[stype.id] = !filters.stype[stype.id];
          }
          this.$emit("update:modelValue", filters);
        },
        invertTypes() {
          const filters = cloneFilterState(this.modelValue);
          this.allFilterTypes().forEach((stype) => {
            filters.stype[stype] = !filters.stype[stype];
          });
          this.$emit("update:modelValue", filters);
        },
        setStypeOrder(value) {
          this.$emit("update:modelValue", copyWith(this.modelValue, "stypeOrder", value));
        },
        setName(value) {
          this.$emit("update:modelValue", copyWith(this.modelValue, "showname", value));
        },
        setLevel(index, value) {
          const levelrange = this.modelValue.levelrange.slice();
          levelrange[index] = value;
          this.$emit("update:modelValue", copyWith(this.modelValue, "levelrange", levelrange));
        },
        toggleFold() {
          this.folded = !this.folded;
          this.$nextTick(() => this.$emit("fold"));
        },
      },
    }
  );
})();
