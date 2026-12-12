(function () {

  class KC3ShipListGrid {

    constructor(tabName) {
      this.tabName = tabName;
      this.shipListDiv = null;
      this.shipRowTemplateDiv = null;
      this.showListRowCallback = null;
      this.shipList = [];
      this.sorters = [{ name: "lv", reverse: false }];
      this.sorterDefinitions = {};
      this.filterDefinitions = {};
      this.pageNo = false;
      this.heartLockMode = 0;
      this.isRibbonShown = true;
      this.isLoading = false;
      this.isAutoWidthName = false;
    }

    registerShipListHeaderEvent(shipHeaderDiv) {
      if (!shipHeaderDiv || !shipHeaderDiv.length) {
        console.assert(false, "ship list header element not found");
        return;
      }
      const self = this;
      shipHeaderDiv.off("click").on("click", function () {
        const sorter = self.getLastSorter();
        const sorterName = $(this).data("type");
        if (sorterName === sorter.name) {
          self.reverseLastSorter();
        } else {
          self.setSorter(sorterName);
        }
        self.showListGrid();
      });
    }

    showListGrid() {
      if (this.isLoading) {
        console.debug("Ignored this refresh, still loading from", this.loadStartTime);
        return false;
      }
      console.assert(this.shipListDiv, "ship list element must be defined");
      console.assert(this.shipListDiv.length, "ship list element not found");
      console.assert(this.shipRowTemplateDiv, "ship row template element must be defined");
      console.assert(this.shipRowTemplateDiv.length, "ship row template element not found");
      const isWiderPage = ConfigManager.sr_auto_width && $("#wrapper").width() >= 1000;
      this.isLoading = true;
      this.loadStartTime = Date.now();
      // Trigger pre-show event
      this.shipListDiv.trigger("preShow");
      KC3ShipListGrid.resetRowTooltips(this.shipListDiv);
      // Clear old list
      this.shipListDiv.hide().html("");
      const delayMillis = 0;
      setTimeout(() => {
        // Do list filtering
        const filteredShipList = this.shipList.filter(ship => this.executeFilters(ship));
        // Do list sorting
        filteredShipList.sort(this.makeComparator());
        // Fill up rows of grid
        const oddEvenClass = (index) => {
          return index % 2 === 0 ? "even" : "odd";
        };
        for (let shipIdx in filteredShipList) {
          if (shipIdx % 10 === 0) {
            $("<div />").addClass("ingame_page").text(
              KC3Meta.term("ShipListPageNoPattern").format(Math.ceil((1 + Number(shipIdx)) / 10))
            ).appendTo(this.shipListDiv);
          }
          const ship = filteredShipList[shipIdx];
          const shipRow = this.shipRowTemplateDiv.clone().appendTo(this.shipListDiv);
          const fullName = KC3Meta.term("ShipListFullNamePattern")
            .format(KC3Meta.ctypeName(ship.ctype), ship.name);
          const isFullUsed = ConfigManager.info_ship_class_name && (isWiderPage && this.isAutoWidthName);

          shipRow.toggleClass(oddEvenClass.bind(this, shipIdx));
          $(".ship_id", shipRow).text(ship.id);
          $(".ship_img .ship_icon", shipRow)
            .attr("src", KC3Ship.shipIcon(ship.masterId))
            .attr("alt", ship.masterId)
            .click(this.shipClickFunc);
          $(".ship_name", shipRow).text(isFullUsed ? fullName : ship.name)
            .toggleClass("ship_kekkon-color", ship.level >= 100)
            .attr("data-ship-name", ship.name)
            .attr("data-full-name", fullName)
            .attr("data-jpname", ship.jpName || "")
            .attr("data-jpname-kana", ship.jpNameKana || "")
            .attr("data-jpname-romaji", ship.jpNameRomaji || "");
          const shipTypeAlt = ConfigManager.info_stype_cve && ship.isCve;
          const shipType = KC3Meta.stype(ship.stype, shipTypeAlt);
          const shipTypeBase = KC3Meta.stype(ship.stype);
          const shipTypeSp = KC3Meta.shipTypeNameSp(ship.masterId, ship.stype, shipTypeAlt);
          $(".ship_type", shipRow).text(shipType)
            .attr("title", shipTypeBase === shipTypeSp
              ? shipTypeBase
              : "{0} ({1})".format(shipTypeBase, shipTypeSp));
          $(".ship_lv .value", shipRow).text(ship.level)
            .addClass(ship.levelClass);
          $(".ship_lv", shipRow).attr("data-level", ship.level);
          $(".ship_lock img", shipRow).attr("src",
            "../../assets/img/client/heartlock{0}.png".format(!ship.locked ? "-x" : "")
          );
          if (this.heartLockMode === 1 && ship.locked) {
            $(".ship_lock img", shipRow).toggleDisplay(true, "inline");
          } else if (this.heartLockMode === 2 && !ship.locked) {
            $(".ship_lock img", shipRow).toggleDisplay(true, "inline");
          } else {
            $(".ship_lock", shipRow).toggleDisplay(false);
          }
          if (this.isRibbonShown && ship.ribbon > 0) {
            $(".ship_ribbon", shipRow).addClass("r-" + ship.ribbon).toggleDisplay(true, "block");
          } else {
            $(".ship_ribbon", shipRow).toggleDisplay(false);
          }

          // Invoke more rendering of ship row
          if (typeof this.showListRowCallback === "function") {
            this.showListRowCallback.call(this, ship, shipRow);
          }
        }
        this.shipListDiv.show(0, () => {
          if (this.isLoading) {
            $(".ship_name", this.shipListDiv).each(function () {
              if (KC3StrategyTabs.isTextEllipsis(this)) {
                $(this).attr("title", $(this).text());
              }
            });
            this.shipListDiv.createChildrenTooltips();
          }
        });
        $(".ingame_page").toggleDisplay(this.pageNo);
        // Trigger post-show event
        this.shipListDiv.trigger("postShow", { shipList: filteredShipList });
        this.isLoading = false;
        console.debug("Showing", this.tabName, "list took",
          (Date.now() - this.loadStartTime) - delayMillis, "milliseconds");
      }, delayMillis);
      return true;
    }

    shipClickFunc(event) {
      KC3StrategyTabs.gotoTab("mstship", $(this).attr("alt") || $(this).data("id"));
    }

    gearClickFunc(event) {
      KC3StrategyTabs.gotoTab("mstgear", $(this).attr("alt") || $(this).data("id"));
    }

    prepareShipList(isReload,
      mapShipDataCallback = this.defaultShipDataMapping,
      initShipFilter = ((shipObj) => true)) {
      if (!isReload && this.shipList.length > 0) {
        return false;
      }
      this.shipList.length = 0;
      for (let key in KC3ShipManager.list) {
        const shipObj = KC3ShipManager.list[key];
        // Exclude ship(s) that not exist in master to avoid render error
        if (!KC3Master.ship(shipObj.masterId)) {
          continue;
        }
        if (initShipFilter(shipObj)) {
          const shipData = mapShipDataCallback.call(this, shipObj);
          this.shipList.push(shipData);
        }
      }
      return true;
    }

    defaultShipDataMapping(shipObj) {
      const shipMaster = shipObj.master();
      const mappedObj = {
        id: shipObj.rosterId,
        masterId: shipObj.masterId,
        stype: shipMaster.api_stype,
        isCve: shipObj.isEscortLightCarrier(),
        ctype: shipMaster.api_ctype,
        nation: KC3Meta.countryNameByCtype(shipMaster.api_ctype),
        sortno: shipMaster.api_sortno,
        sortId: shipMaster.api_sort_id,
        name: shipObj.name(),
        jpName: shipMaster.api_name,
        jpNameKana: shipMaster.api_yomi,
        jpNameRomaji: wanakana.toRomaji(shipMaster.api_yomi),
        level: shipObj.level,
        levelClass: shipObj.levelClass(),
        morale: shipObj.morale,
        equip: shipObj.items,
        slots: shipObj.slots,
        locked: shipObj.lock,
        speed: shipObj.speed,
        range: shipObj.range,
        ribbon: KC3StrategyConfig.debug.ribbon || shipObj.ribbonType(),
        spEffects: shipObj.statsSp(),
        fleet: shipObj.onFleet()
      };
      return mappedObj;
    }

    defaultSorterDefinitions() {
      const define = this.defineSimpleSorter.bind(this);
      define("id", KC3Meta.term("ShipListGridTitleId"), ship => ship.id);
      define("masterId", KC3Meta.term("ShipListGridTitleMasterId"), ship => ship.masterId);
      define("name", KC3Meta.term("ShipListGridTitleName"), ship => ship.name);
      define("type", KC3Meta.term("ShipListGridTitleSType"), ship => ship.stype);
      define("ctype", KC3Meta.term("ShipListGridTitleSClass"), ship => ship.ctype);
      define("lv", KC3Meta.term("ShipListGridTitleLevel"), ship => -ship.level);
      define("sortno", KC3Meta.term("ShipListGridTitleSortNo"), ship => ship.sortId);
      define("morale", KC3Meta.term("ShipMorale"), ship => -ship.morale);
      define("nation", KC3Meta.term("ShipListGridTitleNation"), ship => ship.nation);
    }

    defineSimpleFilter(filterName, optionValues, defaultIndex, testShipFunc) {
      const filterDef = {
        optionValues: optionValues,
        currentIndex: defaultIndex === undefined ? null : defaultIndex,
        testShip: (ship) => testShipFunc(filterDef, ship)
      };
      this.filterDefinitions[filterName] = filterDef;
    }

    executeFilters(ship) {
      for (let key in this.filterDefinitions) {
        var filter = this.filterDefinitions[key].testShip;
        if (!filter(ship)) return false;
      }
      return true;
    }

    getLastSorter() {
      return this.sorters[this.sorters.length - 1];
    }

    reverseLastSorter() {
      var sorter = this.getLastSorter();
      sorter.reverse = !sorter.reverse;
    }

    setSorter(name) {
      var sorter = this.sorterDefinitions[name];
      console.assert(sorter, `sorter '${name}' should have been registered`);
      this.sorters = [{ name: sorter.name, reverse: false }];
    }

    defineSorter(name, desc, comparator) {
      this.sorterDefinitions[name] = {
        name: name,
        desc: desc,
        comparator: comparator
      };
    }

    defineSimpleSorter(name, desc, getter) {
      this.defineSorter(
        name, desc,
        (l, r) => {
          const vl = getter.call(this, l);
          const vr = getter.call(this, r);
          return typeof vl === "string" ? vl.localeCompare(vr) : vl - vr;
        }
      );
    }

    makeComparator() {
      const reversed = (comparator) => ((l, r) => -comparator(l, r));
      const compose = (prevComparator, nextComparator) =>
        ((l, r) => prevComparator(l, r) || nextComparator(l, r));
      const lastSorterReverse = this.getLastSorter().reverse;
      const mergedSorters = this.sorters.concat([{
        name: "sortno",
        reverse: lastSorterReverse
      }]);
      if (this.sorters.every(sd => sd.name !== "id")) {
        mergedSorters.push({
          name: "id",
          reverse: lastSorterReverse
        });
      }
      return mergedSorters
        .map(sorterDef => {
          const sorter = this.sorterDefinitions[sorterDef.name];
          return sorterDef.reverse
            ? reversed(sorter.comparator)
            : sorter.comparator;
        })
        .reduce(compose);
    }

  }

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

  KC3ShipListGrid.resetRowTooltips = function (listEl) {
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

  KC3ShipListGrid.addRowTooltipBuild = function (listEl, rowEl, build) {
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
  KC3ShipListGrid.addRowTooltips = function (listEl, rowEl) {
    KC3ShipListGrid.addRowTooltipBuild(listEl, rowEl, () => {
      $(".ship_name, .ship_class, .ship_type, .ship_hp, .ship_as, .ship_lk, .ship_equip", rowEl)
        .lazyInitTooltip({ content: $.lazyTooltipContent });
    });
  };

  /**
   * Apply column order and visibility for one tab.
   * `layout.order` lists column ids. `layout.hidden` marks columns
   * that the "more columns" toggle can show.
   */
  KC3ShipListGrid.applyColumnLayout = function (root, layout) {
    const order = layout.order || [];
    const hidden = new Set(layout.hidden || []);
    $(root).find(".ship_header .ship_item, .factory .ship_item").each((_, item) => {
      const container = $(item);
      const fields = container.children(".ship_field");
      const used = new Set();
      order.forEach((column, index) => {
        const field = fields.filter(".ship_" + column).first();
        if (!field.length) {
          return;
        }
        used.add(field[0]);
        field.css("order", index);
        field.toggleClass("hidden", hidden.has(column));
      });
      fields.each((__, field) => {
        if (!used.has(field)) {
          $(field).css("display", "none");
        }
      });
      container.children(".clear").css("order", order.length + 1);
    });
  };

  /**
   * Render one stat cell in a ship list row.
   * `valuesTuple` layout depends on `isSup`:
   * - isSup: [current, max, base]
   * - otherwise: [max, naked with mod, with equipment]
   */
  KC3ShipListGrid.modernizableStat = function (
    rowElm, statAbbr, valuesTuple, equipMode,
    equipStatIndex = 2, noEquipStatIndex = 1, isSup = false
  ) {
    const statElm = $(".ship_" + statAbbr, rowElm);
    $(".stat_value", statElm).text(
      valuesTuple[
      equipStatIndex > 0
        ? (equipMode
          ? equipStatIndex
          : noEquipStatIndex)
        : noEquipStatIndex
      ]
    );

    if (isSup) {
      if (valuesTuple[0] >= valuesTuple[1]) {
        statElm.addClass("max");
      }
      if (valuesTuple[0] > valuesTuple[2]) {
        const extra = valuesTuple[0] - valuesTuple[2];
        $(".sup", statElm).text(extra);
        statElm.attr("titlealt", `${valuesTuple[0]} (${valuesTuple[2]}+${extra})`);
      } else {
        $(".sup", statElm).toggleDisplay(false);
        statElm.removeAttr("titlealt");
      }
    } else {
      if (valuesTuple[0] <= valuesTuple[1]) {
        $(".stat_left", statElm).toggleDisplay(false);
        statElm.addClass("max");
      } else {
        $(".stat_left", statElm)
          .text("+" + (valuesTuple[0] - valuesTuple[1]))
          .toggleDisplay(true);
      }
    }
  };

  window.KC3ShipListGrid = KC3ShipListGrid;

})();
