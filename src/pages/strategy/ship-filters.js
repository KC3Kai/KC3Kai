(function () {
  "use strict";

  /*
    Shared filter panel for the ship list and the locking planner.
    The owner tab provides the root element, the card layout, the saved filter
    values, and the callbacks that apply the filters to its own ship list.
  */
  class KC3ShipFilterPanel {

    constructor(owner, options) {
      this.owner = owner;
      this.root = options.root;
      this.layout = options.layout || [];
      this.savedFilters = options.savedFilters || {};
      this.exslotGears = options.exslotGears || {};
      this.onFilterChange = options.onFilterChange || (() => {});
      this.onInputFilter = options.onInputFilter || (() => {});
      this.onStypeOrderChange = options.onStypeOrderChange || this.onFilterChange;
      this.onReset = options.onReset || null;
      this.onFold = options.onFold || (() => {});
      this.onResetRow = options.onResetRow || (() => {});
      this.getShipList = options.getShipList || (() => []);
      this.getEquipMode = options.getEquipMode || (() => 0);
      this.getViewValue = options.getViewValue || (() => "");
      this.setViewValue = options.setViewValue || (() => {});
      this.stypeOrder = this.savedFilters.stypeOrder === "ingame" ? "ingame" : "default";
      this.filterStates = {};
      this.stypes = [];
      this.showNameFilter = this.savedFilters.showname || "";
      this.shipLevelFilter = this.savedFilters.levelrange || [
        "",
        "",
      ];
      this.nameInput = this.root.find(".show_name_filter .name_criteria");
      this.levelStartInput = this.root.find(".ship_level_filter .level_start_input");
      this.levelEndInput = this.root.find(".ship_level_filter .level_end_input");
    }

    init() {
      this.buildCards();
      this.addShipTypes();
      this.attachGearTooltips();
      this.prepareFilters();
      this.bindViewRows();
      this.bindCardResets();
      this.bindInputs();
      this.bindFold();
      this.refreshViewChoices();
    }

    /* Move the filter rows into the columns and cards from the layout. */
    buildCards() {
      const mass = this.root.find(".filters .massSelect");
      const rows = mass.find(".filter_row");
      rows.each((_, row) => {
        $(row).data("group", $(row).closest(".filter_card").data("group"));
      });
      // detach keeps the click handlers bound to the options
      rows.detach();
      this.layout.forEach(group => {
        const card = mass.find(".filter_card[data-group='" + group.group + "']");
        const columns = card.find(".filter_columns").empty();
        group.columns.forEach(column => {
          const col = $("<div/>").addClass("filter_column").appendTo(columns);
          column.forEach(filterName => {
            col.append(rows.filter("[data-filter='" + filterName + "']"));
          });
        });
      });
      // Append any row missing from the layout to its original card,
      // so a wrong id never hides a filter.
      rows.each((_, row) => {
        const filterRow = $(row);
        if (!filterRow.parent().is(".filter_column")) {
          mass.find(".filter_card[data-group='" + filterRow.data("group") + "'] .filter_columns")
            .append(filterRow);
        }
      });
      // Apply the card order from the layout; Ship Type stays last.
      this.layout.forEach(group => {
        mass.append(mass.find(".filter_card[data-group='" + group.group + "']"));
      });
      mass.append(mass.find(".filter_card.typecard"));
    }

    addShipTypes() {
      const grid = this.root.find(".filters .ship_types");
      $.each(this.orderedStypes(), (_, stype) => {
        if (stype.id && stype.order < 999) {
          const item = this.root.find(".factory .ship_filter_type").clone().appendTo(grid);
          item.data("id", stype.id);
          $(".filter_name", item).text(stype.name);
        }
      });
      // Cap at 11 columns on wide screens; narrower screens use every column that fits.
      const typeCount = grid.children().length;
      if (typeCount) {
        const typeCols = Math.min(typeCount, 11);
        grid.css("max-width", (typeCols * 80 + (typeCols - 1) * 4) + "px");
      }
      this.addStypeOrderSelect(grid);
    }

    /* Ship types in the order chosen by the stypeOrder setting. */
    orderedStypes() {
      return this.stypeOrder === "ingame"
        ? KC3Meta.gameSortedStypes()
        : KC3Meta.sortedStypes();
    }

    /* Re-append the type checkboxes in the chosen order, keeping their state. */
    applyStypeOrder() {
      const grid = this.root.find(".filters .ship_types");
      this.orderedStypes().forEach(stype => {
        grid.children(".ship_filter_type")
          .filter((_, item) => $(item).data("id") === stype.id)
          .appendTo(grid);
      });
    }

    addStypeOrderSelect(grid) {
      const select = $("<select/>")
        .addClass("stype_order")
        .attr("aria-label", KC3Meta.term("ShipListShipTypeLabel"));
      [
        ["default", "ShipListSTypeOrderDefault"],
        ["ingame", "ShipListSTypeOrderIngame"],
      ].forEach(([value, term]) => {
        $("<option/>").val(value).text(KC3Meta.term(term)).appendTo(select);
      });
      select.val(this.stypeOrder).on("change", () => {
        this.stypeOrder = select.val();
        this.applyStypeOrder();
        this.onStypeOrderChange();
      });
      grid.closest(".filter_card").find(".filter_card_head .filter_group_title").after(select);
    }

    attachGearTooltips() {
      const mass = this.root.find(".filters .massSelect");
      mass.find("[type2id]").each((_, elm) => {
        $(elm).attr("title", KC3Meta.gearTypeName(2, $(elm).attr("type2id")));
      });
      mass.find("[type3id]").each((_, elm) => {
        $(elm).attr("title", KC3Meta.gearTypeName(3, $(elm).attr("type3id")));
      });
      mass.find("[gearid]").each((_, elm) => {
        const ids = $(elm).attr("gearid");
        $(elm).attr("title", ids.substr(0, 1) === "{"
          ? (this.exslotGears[ids.slice(1, -1)] || []).map(id => KC3Meta.gearNameById(id)).join(", ")
          : ids.substr(0, 1) === "["
            ? JSON.parse(ids).map(id => KC3Meta.gearNameById(id)).join(", ")
            : KC3Meta.gearNameById(parseInt(ids)) + (ids.substr(-1) === "." ? "..." : ""));
      });
    }

    defineFilter(filterName, defValue, optionNames, testShip, findView, onToggle) {
      const resolvedFindView = findView || ((name, option) =>
        this.root.find(".filters .massSelect ." + name + "_" + option));
      const resolvedOnToggle = onToggle || this.mutualExclusiveOnToggle;
      const options = [];
      optionNames.forEach((optionName, index) => {
        const view = resolvedFindView(filterName, optionName);
        console.assert(
          view.length === 1,
          "expecting exactly one result of findView on " + filterName + "," + optionName,
          "but " + view.length + " found"
        );
        const option = {
          name: optionName,
          view: view,
        };
        view.on("click", (event) => {
          const filterState = this.filterStates[filterName];
          resolvedOnToggle.call(this, index, filterState, false, event);
        });
        options.push(option);
      });
      const filterState = {
        curValue: null,
        options: options,
        testShip: (ship) => testShip(filterState.curValue, ship),
      };
      this.filterStates[filterName] = filterState;
      resolvedOnToggle.call(this, defValue, filterState, true);
    }

    /* Default toggle callback for mutually exclusive options. */
    mutualExclusiveOnToggle(selectedInd, filterState, initializing) {
      if (filterState.curValue === selectedInd) {
        return;
      }
      filterState.curValue = selectedInd;
      filterState.options.forEach((option, index) => {
        option.view.toggleClass("on", index === selectedInd);
      });
      if (!initializing) this.onFilterChange();
    }

    refreshTypeChecks(filterState) {
      filterState.options.forEach(option => {
        if (typeof option.name === "number") {
          option.view.find(".filter_check").toggle(!!filterState.curValue[option.name]);
        }
      });
    }

    setAllShipTypes(filterState, value) {
      this.stypes.forEach(stype => {
        filterState.curValue[stype] = value;
      });
      this.refreshTypeChecks(filterState);
    }

    prepareFilters() {
      const savedFilters = this.savedFilters;

      this.defineFilter(
        "marriage",
        savedFilters.marriage || 0,
        [
          "in",
          "on",
          "ex",
        ],
        (curVal, ship) => (curVal === 0)
          || (curVal === 1 && ship.isMarried)
          || (curVal === 2 && !ship.isMarried)
      );

      this.defineFilter(
        "remodel",
        savedFilters.remodel || 0,
        [
          "all",
          "max",
          "nomax",
        ],
        (curVal, ship) => (curVal === 0)
          || (curVal === 1 && ship.remodel)
          || (curVal === 2 && !ship.remodel)
      );

      this.defineFilter(
        "modernization",
        savedFilters.modernization || 0,
        [
          "all",
          "max",
          "nomax",
          "extra",
        ],
        (curVal, ship) => (curVal === 0)
          || (curVal === 1 && ship.statmax)
          || (curVal === 2 && !ship.statmax)
          || (curVal === 3 && ship.statspmod)
      );

      this.defineFilter(
        "heartlock",
        savedFilters.heartlock || 0,
        [
          "all",
          "yes",
          "no",
        ],
        (curVal, ship) => (curVal === 0)
          || (curVal === 1 && ship.locked === 1)
          || (curVal === 2 && ship.locked === 0)
      );

      this.defineFilter(
        "speed",
        savedFilters.speed || 0,
        [
          "all",
          "slow",
          "fast",
          "faster",
          "fastest",
        ],
        (curVal, ship) => {
          const speed = [
            ship.isp,
            ship.sp,
          ][this.getEquipMode()];
          return (curVal === 0)
            || (curVal === 1 && speed > 0 && speed < 10)
            || (curVal === 2 && speed >= 10 && speed < 15)
            || (curVal === 3 && speed >= 15 && speed < 20)
            || (curVal === 4 && speed >= 20);
        }
      );

      this.defineFilter(
        "fleet",
        savedFilters.fleet || 0,
        [
          "all",
          "yes",
          "no",
        ],
        (curVal, ship) => (curVal === 0)
          || (curVal === 1 && ship.fleet)
          || (curVal === 2 && !ship.fleet)
      );

      this.defineFilter(
        "hp_4n",
        savedFilters.hp_4n || 0,
        [
          "all",
          "n0",
          "n1",
          "n2",
          "n3",
        ],
        (curVal, ship) => {
          // max HP class, the same value used by overkillTaihaRate
          return (curVal === 0)
            || ((ship.hp[0] % 4) === (curVal - 1));
        }
      );

      this.defineFilter(
        "hp_mod",
        savedFilters.hp_mod || 0,
        [
          "all",
          "yes",
          "no",
          "max",
        ],
        (curVal, ship) => {
          // extra max HP from HP modernization, marriage bonus excluded
          const mod = ship.hp[0] - ship.hp[3];
          return (curVal === 0)
            || (curVal === 1 && mod > 0)
            || (curVal === 2 && mod === 0)
            || (curVal === 3 && mod >= KC3Ship.getMaxHpModernize());
        }
      );

      this.defineFilter(
        "asw_mod",
        savedFilters.asw_mod || 0,
        [
          "all",
          "yes",
          "no",
          "max",
        ],
        (curVal, ship) => {
          // extra ASW from ASW modernization
          const mod = ship.as[0] - ship.as[2];
          return (curVal === 0)
            || (curVal === 1 && mod > 0)
            || (curVal === 2 && mod === 0)
            || (curVal === 3 && mod >= KC3Ship.getMaxAswModernize());
        }
      );

      this.defineFilter(
        "sparkle",
        savedFilters.sparkle || 0,
        [
          "all",
          "yes",
          "no",
        ],
        (curVal, ship) => (curVal === 0)
          || (curVal === 1 && ship.morale >= 50)
          || (curVal === 2 && ship.morale < 50)
      );

      this.defineFilter(
        "opatk",
        savedFilters.opatk || 0,
        [
          "all",
          "yes1",
          "yes2",
          "both",
        ],
        (curVal, ship) => (curVal === 0)
          || (curVal === 1 && ship.canOAsw)
          || (curVal === 2 && ship.canOTorp)
          || (curVal === 3 && ship.canOAsw && ship.canOTorp)
      );

      this.defineFilter(
        "daihatsu",
        savedFilters.daihatsu || 0,
        [
          "all",
          "dlc",
          "dlconly",
          "tank",
          "tankonly",
          "both",
          "either",
          "neither",
        ],
        (curVal, ship) => (curVal === 0)
          || (curVal === 1 && ship.canEquipDaihatsu)
          || (curVal === 2 && ship.canEquipDaihatsu && !ship.canEquipTank)
          || (curVal === 3 && ship.canEquipTank)
          || (curVal === 4 && !ship.canEquipDaihatsu && ship.canEquipTank)
          || (curVal === 5 && ship.canEquipDaihatsu && ship.canEquipTank)
          || (curVal === 6 && (ship.canEquipDaihatsu || ship.canEquipTank))
          || (curVal === 7 && !(ship.canEquipDaihatsu || ship.canEquipTank))
      );

      this.defineFilter(
        "spgear",
        savedFilters.spgear || 0,
        [
          "all",
          "fcf",
          "spf",
          "spb",
          "lfb",
          "bulge",
          "minisub",
        ],
        (curVal, ship) => (curVal === 0)
          || (curVal === 1 && ship.canEquipFCF)
          || (curVal === 2 && ship.canEquipSPF)
          || (curVal === 3 && ship.canEquipSPB)
          || (curVal === 4 && ship.canEquipLFB)
          || (curVal === 5 && ship.canEquipBulge)
          || (curVal === 6 && ship.canEquipMinisub)
      );

      this.defineFilter(
        "exspgear",
        savedFilters.exspgear || 0,
        [
          "all",
          "secgun",
          "radar",
          "dcharge",
          "landing",
          "etsfcf",
          "boiler",
          "exids",
        ],
        (curVal, ship) => (curVal === 0)
          || (curVal === 1 && ship.canExslotEquipSecGun)
          || (curVal === 2 && ship.canExslotEquipRadar)
          || (curVal === 3 && ship.canExslotEquipDcharge)
          || (curVal === 4 && ship.canExslotEquipLanding)
          || (curVal === 5 && ship.canExslotEquipEtsFcf)
          || (curVal === 6 && ship.canExslotEquipBoiler)
          || (curVal === 7 && ship.canExslotEquipSpec)
      );

      this.defineFilter(
        "exslot",
        savedFilters.exslot || 0,
        [
          "all",
          "yes",
          "no",
        ],
        (curVal, ship) => (curVal === 0)
          || (curVal === 1 && (ship.exSlot > 0 || ship.exSlot === -1))
          || (curVal === 2 && ship.exSlot === 0)
      );

      this.defineFilter(
        "range",
        savedFilters.range || 0,
        [
          "all",
          "short",
          "medium",
          "long",
          "verylong",
        ],
        (curVal, ship) => (curVal === 0)
          || (curVal === [
            ship.irange,
            ship.range,
          ][this.getEquipMode()])
      );

      if (this.root.find(".taglocked_all").length) {
        this.defineFilter(
          "taglocked",
          savedFilters.taglocked || 0,
          [
            "all",
            "hide",
          ],
          (curVal, ship) => (curVal === 0)
            || (curVal === 1 && !ship.sally)
        );
      }

      if (this.root.find(".dupe_all").length) {
        this.defineFilter(
          "dupe",
          savedFilters.dupe || 0,
          [
            "all",
            "yes",
            "no",
          ],
          (curVal, ship) => {
            if (curVal === 0) {
              return true;
            }
            const dupeShips = this.getShipList().filter(other =>
              RemodelDb.originOf(ship.bid) === RemodelDb.originOf(other.bid)
                && other.id !== ship.id
            );
            return (curVal === 1 && dupeShips.length > 0)
              || (curVal === 2 && dupeShips.length === 0);
          }
        );
      }

      const stypes = Object.keys(KC3Meta.allStypes())
        .map(id => parseInt(id, 10))
        .filter(id => [
          12,
          15,
        ].indexOf(id) < 0)
        .sort((a, b) => a - b);
      console.assert(stypes[0] === 0, "stype array should start with element 0");
      // remove initial "0", which is invalid
      stypes.shift();
      this.stypes = stypes;
      const stypeDefValue = [];
      stypes.forEach(stype => {
        stypeDefValue[stype] = true;
      });

      this.defineFilter(
        "stype",
        savedFilters.stype || stypeDefValue,
        stypes.concat([
          "all",
          "none",
          "invert",
        ]),
        (curVal, ship) => curVal[ship.stype],
        (filterName, option) => {
          if (typeof option === "number") {
            // this is a ship type toggle
            return this.root.find(".filters .ship_types .ship_filter_type")
              .filter(function () {
                return $(this).data("id") == option;
              });
          }
          // one of: all / none / invert
          return this.root.find(".filters .massSelect ." + option);
        },
        (selectedInd, filterState, initializing, event) => {
          if (initializing) {
            // at this point we should set the initial value
            filterState.curValue = selectedInd;
            this.refreshTypeChecks(filterState);
            return;
          }
          const selected = filterState.options[selectedInd];
          if (typeof selected.name === "number") {
            if (event && event.altKey) {
              // only select this ship type if Alt key held
              this.setAllShipTypes(filterState, false);
              filterState.curValue[selected.name] = true;
            } else {
              // this is a ship type toggle
              filterState.curValue[selected.name] = !filterState.curValue[selected.name];
            }
          } else if (selected.name === "invert") {
            this.stypes.forEach(stype => {
              filterState.curValue[stype] = !filterState.curValue[stype];
            });
          } else {
            this.setAllShipTypes(filterState, selected.name === "all");
          }
          this.refreshTypeChecks(filterState);
          this.onFilterChange();
        }
      );
    }

    /* Mark the selected option of the view rows (Equip Stats, Equip Icons, Lock Icons). */
    refreshViewChoices() {
      [
        "equip",
        "equipicons",
        "lock",
      ].forEach(name => {
        const row = this.root.find(".filters .filter_row[data-filter='" + name + "']");
        if (!row.length) {
          return;
        }
        const current = this.getViewValue(name);
        row.find(".filter_row_options .hover").each((_, option) => {
          $(option).toggleClass("on", this.viewOption(name, $(option)) === current);
        });
      });
    }

    viewOption(name, option) {
      const prefix = name + "_";
      const classes = (option.attr("class") || "").split(/\s+/);
      const found = classes.find(cls => cls.indexOf(prefix) === 0);
      return found ? found.slice(prefix.length) : "";
    }

    bindViewRows() {
      [
        "equip",
        "equipicons",
        "lock",
      ].forEach(name => {
        const row = this.root.find(".filters .filter_row[data-filter='" + name + "']");
        if (!row.length) {
          return;
        }
        row.find(".filter_row_options .hover").on("click", (event) => {
          const option = this.viewOption(name, $(event.currentTarget));
          this.setViewValue(name, option);
          this.refreshViewChoices();
          this.onFilterChange();
        });
      });
    }

    bindCardResets() {
      this.root.find(".filters .filter_card .filter_group_reset").on("click", (event) => {
        event.stopPropagation();
        this.resetGroup($(event.currentTarget).closest(".filter_card").data("group"));
      });
    }

    resetGroupValues(groupName) {
      const group = this.layout.find(item => item.group === groupName);
      if (!group) {
        return;
      }
      [].concat.apply([], group.columns).forEach(filterName => {
        const filterState = this.filterStates[filterName];
        if (filterState) {
          if (filterName === "stype") {
            const value = [];
            this.stypes.forEach(stype => {
              value[stype] = true;
            });
            filterState.curValue = value;
            this.refreshTypeChecks(filterState);
          } else {
            // every filter of the groups defaults to its first option
            filterState.curValue = 0;
            filterState.options.forEach((option, index) => {
              option.view.toggleClass("on", index === 0);
            });
          }
          return;
        }
        this.onResetRow(filterName);
      });
    }

    /* Reset every filter of one card to its default value. */
    resetGroup(groupName) {
      this.resetGroupValues(groupName);
      this.refreshViewChoices();
      if (this.onReset) {
        this.onReset(groupName);
      } else {
        this.onFilterChange();
      }
    }

    /* Reset all filters, views, and name and level inputs to their defaults. */
    resetAll() {
      this.layout.forEach(group => {
        this.resetGroupValues(group.group);
      });
      // the ship type card is not part of the layout groups
      const stypeState = this.filterStates.stype;
      if (stypeState) {
        const value = [];
        this.stypes.forEach(stype => {
          value[stype] = true;
        });
        stypeState.curValue = value;
        this.refreshTypeChecks(stypeState);
      }
      this.showNameFilter = "";
      this.shipLevelFilter = [
        "",
        "",
      ];
      this.nameInput.val("").removeClass("error");
      this.levelStartInput.val("").removeClass("error");
      this.levelEndInput.val("").removeClass("error");
      this.applyInputFilters();
      this.refreshViewChoices();
    }

    bindInputs() {
      this.nameInput.on("keyup", () => {
        const value = this.nameInput.val();
        if (value === this.showNameFilter) {
          return;
        }
        this.showNameFilter = value;
        this.applyInputFilters();
        this.onInputFilter();
      }).on("focus", () => {
        this.nameInput.select();
      }).val(this.showNameFilter);

      const validateLevel = value => {
        const level = Number(value);
        return value === "" || (!isNaN(level) && Number.isInteger(level)
          && level > 0 && level <= KC3Ship.getMaxLevel());
      };
      const onLevelInput = () => {
        const values = [
          this.levelStartInput.val(),
          this.levelEndInput.val(),
        ];
        if (values[0] === this.shipLevelFilter[0]
          && values[1] === this.shipLevelFilter[1]) return;
        this.shipLevelFilter = values;
        this.applyInputFilters();
        this.onInputFilter();
      };
      this.levelStartInput.on("keyup", () => {
        const valid = validateLevel(this.levelStartInput.val());
        this.levelStartInput.toggleClass("error", !valid);
        if (valid) onLevelInput();
      }).on("focus", () => {
        this.levelStartInput.select();
      }).val(this.shipLevelFilter[0]);
      this.levelEndInput.on("keyup", () => {
        const valid = validateLevel(this.levelEndInput.val());
        this.levelEndInput.toggleClass("error", !valid);
        if (valid) onLevelInput();
      }).on("focus", () => {
        this.levelEndInput.select();
      }).val(this.shipLevelFilter[1]);
    }

    /* Hide rendered rows that do not match the name and level inputs. */
    applyInputFilters() {
      const nameCriteria = this.nameInput.val();
      const levelStart = this.levelStartInput.val();
      const levelEnd = this.levelEndInput.val();
      if (!nameCriteria.length && !levelStart.length && !levelEnd.length) {
        this.root.find(".ship_list .ship_item").removeClass("hidden_by_name");
        this.nameInput.removeClass("error");
        this.updateVisibleCount();
        return;
      }
      let nameToSearch = nameCriteria;
      let isValidRegex = false;
      if (nameCriteria.length) {
        try {
          nameToSearch = new RegExp(nameCriteria, "iu");
          isValidRegex = true;
        } catch (e) {
          isValidRegex = false;
        }
        this.nameInput.toggleClass("error", !isValidRegex);
      }
      this.root.find(".ship_list .ship_item").each((_, row) => {
        const shipRow = $(row);
        const nameElm = shipRow.find(".ship_name");
        const names = [
          nameElm.text() || "",
          nameElm.data("ship-name"),
          nameElm.data("jpname") || "",
          nameElm.data("jpname-kana") || "",
          nameElm.data("jpname-romaji") || "",
          // nameElm.data("full-name") || "",
          // The class column is searched only when it is shown
          this.root.hasClass("show_class_column") ? shipRow.find(".ship_class").text() : "",
        ].filter(value => typeof value === "string" && value.length);
        const shipLevel = Number(shipRow.find(".ship_lv").data("level"));
        const hiddenByName = nameCriteria.length
          && !names.some(name => isValidRegex
            ? nameToSearch.test(name)
            : name.includes(nameToSearch));
        const hiddenByLevel = !shipLevel.inside(levelStart, levelEnd);
        shipRow.toggleClass("hidden_by_name", hiddenByName || hiddenByLevel);
      });
      this.updateVisibleCount();
    }

    updateVisibleCount() {
      const count = this.root.find(".ship_list .ship_item")
        .not(".hidden_by_name").length;
      this.root.find(".filters_label .ship_count_value").text(count);
    }

    bindFold() {
      this.root.find(".filters_label").on("click", () => {
        const main = this.root.find(".filters .filters_main");
        main.slideToggle(300, () => {
          const visible = main.is(":visible");
          this.root.find(".filters_label .fold_button")
            .toggleClass("glyph_minus", visible)
            .toggleClass("glyph_plus", !visible);
          this.onFold();
        });
      });
    }

    executeFilters(ship) {
      for (const key in this.filterStates) {
        if (!this.filterStates[key].testShip(ship)) {
          return false;
        }
      }
      return true;
    }

    getSavedFilters() {
      const filters = {};
      for (const key in this.filterStates) {
        filters[key] = this.filterStates[key].curValue;
      }
      filters.stypeOrder = this.stypeOrder;
      filters.showname = this.showNameFilter;
      filters.levelrange = this.shipLevelFilter;
      return filters;
    }

  }

  window.KC3ShipFilterPanel = KC3ShipFilterPanel;

})();
