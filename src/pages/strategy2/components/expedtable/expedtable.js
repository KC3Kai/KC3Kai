(() => {
  "use strict";
  /* global KC3Strategy2 */

  const RESOURCES = [
    "fuel",
    "ammo",
    "steel",
    "bauxite",
  ];
  const SORTERS = [
    {
      method: "id",
      name: "#",
    },
    {
      method: "time",
      name: "Time",
    },
    {
      method: "fuel",
      resource: true,
    },
    {
      method: "ammo",
      resource: true,
    },
    {
      method: "steel",
      resource: true,
    },
    {
      method: "bauxite",
      resource: true,
    },
  ];
  const STYPE_TEXTS = [
    "DD",
    "CL",
    "CVLike",
    "SSLike",
    "CA",
    "BBV",
    "AS",
    "CT",
    "AV",
  ];
  const WIN_ITEMS = {
    1: "bucket",
    2: "ibuild",
    3: "devmat",
    4: "screws",
    10: "box1",
    11: "box2",
    12: "box3",
  };
  // generated from generateCostGrouping() of the classic room
  const EXPED_COST_GROUPING = [
    { ammo: 0, fuel: 50, expeds: [2, 4, 5, 7, 9, 11, 12, 14, 31] },
    { ammo: 80, fuel: 80, expeds: [23, 26, 27, 28, 35, 36, 37, 38] },
    { ammo: 40, fuel: 50, expeds: [13, 15, 16, 19, 20] },
    { ammo: 95, fuel: 90, expeds: [105, 114, 133, 142] },
    { ammo: 70, fuel: 80, expeds: [21, 22, 40] },
    { ammo: 80, fuel: 50, expeds: [25, 33, 34] },
    { ammo: 20, fuel: 50, expeds: [8, 18, 101] },
    { ammo: 90, fuel: 90, expeds: [39, 132] },
    { ammo: 65, fuel: 80, expeds: [42, 111] },
    { ammo: 20, fuel: 30, expeds: [3, 6] },
    { ammo: 0, fuel: 30, expeds: [1, 10] },
    { ammo: 95, fuel: 95, expeds: [115] },
    { ammo: 85, fuel: 95, expeds: [141] },
    { ammo: 90, fuel: 85, expeds: [43] },
    { ammo: 95, fuel: 75, expeds: [46] },
    { ammo: 85, fuel: 85, expeds: [113] },
    { ammo: 70, fuel: 90, expeds: [30] },
    { ammo: 75, fuel: 80, expeds: [104] },
    { ammo: 60, fuel: 90, expeds: [24] },
    { ammo: 80, fuel: 65, expeds: [112] },
    { ammo: 60, fuel: 75, expeds: [103] },
    { ammo: 40, fuel: 90, expeds: [29] },
    { ammo: 50, fuel: 75, expeds: [131] },
    { ammo: 40, fuel: 80, expeds: [44] },
    { ammo: 30, fuel: 90, expeds: [32] },
    { ammo: 50, fuel: 50, expeds: [41] },
    { ammo: 40, fuel: 60, expeds: [45] },
    { ammo: 35, fuel: 65, expeds: [102] },
    { ammo: 40, fuel: 30, expeds: [17] },
    { ammo: 15, fuel: 45, expeds: [110] },
    { ammo: 0, fuel: 35, expeds: [100] },
  ];

  // #region HELPERS

  const prettyFloat = (n, precision = 2, positiveSign = false) => {
    const fixed = n.toFixed(precision);
    const str = String(n);
    // we want "0" to be "+0"
    const pre = (positiveSign && n >= 0) ? "+" : "";
    return pre + ((str.length <= fixed.length) ? str : fixed);
  };

  /** Static info of one expedition: resources, time and reward items. */
  const buildExpedInfo = (eId) => {
    const expedInfo = Expedition.getExpedInfo(eId);
    const masterInfo = KC3Master._raw.mission[eId];
    const winItem = (winItemArr) => (winItemArr[0] !== 0
      ? {
        icon: WIN_ITEMS[winItemArr[0]]
          ? "../../assets/img/client/" + WIN_ITEMS[winItemArr[0]] + ".png"
          : KC3Meta.useitemIcon(winItemArr[0]),
        text: "x" + winItemArr[1],
      }
      : null);
    // total expedition time always ends with ":00" in HH:MM:SS representation,
    // so we can cut that out as we've done in exped scorer
    const timeText = /(.*):00$/.exec(String(60 * masterInfo.api_time).toHHMMSS())[1];
    return {
      id: eId,
      name: expedInfo.name,
      resource: expedInfo.resource,
      time: masterInfo.api_time,
      timeText,
      item1: winItem(masterInfo.api_win_item1),
      item2: winItem(masterInfo.api_win_item2),
    };
  };

  /** Edit form state from a config, filling the other option as much as we can. */
  const configToDraft = (config, eId) => {
    const draft = {
      modType: config.modifier.type,
      gs: false,
      dht: 0,
      customMod: "",
      costType: config.cost.type === "costmodel" ? "normal" : "custom",
      wildcard: "None",
      count: 0,
      fuel: "",
      ammo: "",
    };
    if (config.modifier.type === "normal") {
      draft.gs = config.modifier.gs;
      draft.dht = config.modifier.daihatsu;
      draft.customMod = prettyFloat(Expedition.modifierToNumber(config.modifier));
    } else {
      draft.customMod = config.modifier.value;
      // now let's guess what could be the corresponding setting for normal config
      const guessedGS = config.modifier.value >= 1.5;
      const valBeforeGS = guessedGS ? config.modifier.value / 1.5 : config.modifier.value;
      draft.gs = guessedGS;
      draft.dht = Expedition.saturate(Math.floor((valBeforeGS - 1) / 0.05), 0, 4);
    }
    if (config.cost.type === "costmodel") {
      draft.wildcard = config.cost.wildcard === false ? "None" : config.cost.wildcard;
      draft.count = config.cost.count;
      const actualCost = Expedition.computeActualCost(config.cost, eId);
      draft.fuel = actualCost.fuel;
      draft.ammo = actualCost.ammo;
    } else {
      draft.fuel = config.cost.fuel;
      draft.ammo = config.cost.ammo;
      // it's hard to guess info from cost.
      // so let's just set everything to default:
      // - if user requires great success, we set wildcard to DD with 6 ships.
      // - otherwise, None with no ship.
      const guessedGS = config.modifier.type === "normal"
        ? config.modifier.gs
        : config.modifier.value >= 1.5;
      draft.wildcard = guessedGS ? "DD" : "None";
      draft.count = guessedGS ? 6 : 0;
    }
    return draft;
  };

  /** Config from the edit form; normalized values are written back to the form. */
  const draftToConfig = (draft) => {
    const modifier = { type: draft.modType };
    if (modifier.type === "normal") {
      modifier.gs = draft.gs;
      modifier.daihatsu = parseInt(draft.dht, 10);
    } else {
      // parse value, and then limit its range to 0.5 ~ 4.0.
      // a more practical range would be 1.0 ~ 1.95(=1.5*1.30)
      // but let's assume user knows what he is done and be more permissive.
      modifier.value = Expedition.saturate(parseFloat(draft.customMod) || 1.0, 0.5, 4.0);
      // update user input to prevent UI out-of-sync due to normalization
      draft.customMod = modifier.value;
    }
    const cost = {};
    if (draft.costType === "normal") {
      cost.type = "costmodel";
      cost.wildcard = draft.wildcard;
      if (cost.wildcard === "None") {
        cost.wildcard = false;
        // force count to be 0, no matter what user sets.
        cost.count = 0;
      } else {
        cost.count = parseInt(draft.count, 10);
      }
    } else {
      cost.type = "custom";
      const normalize = (raw) => {
        raw = parseInt(raw, 10) || 0;
        // in case user decides to put down a negative value
        raw = Math.abs(raw);
        // limit cost range to 0~1000, sounds like a permissive range
        return Expedition.saturate(raw, 0, 1000);
      };
      cost.fuel = normalize(draft.fuel);
      cost.ammo = normalize(draft.ammo);
      // update user input to prevent UI out-of-sync due to normalization
      draft.fuel = cost.fuel;
      draft.ammo = cost.ammo;
    }
    return { modifier, cost };
  };

  // #endregion

  KC3Strategy2.components.Expedtable = KC3Strategy2.loadComponent(
    "components/expedtable/expedtable.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
        "bs-slider": KC3Strategy2.components.BsSlider,
      },
      data() {
        const expedConfig = Expedition.loadExpedConfig();
        return {
          expedConfig,
          // view strategy: total, basic income
          denomMode: "total",
          incomeMode: "basic",
          forceGeneral: false,
          // sort by exped id by default
          sort: {
            method: "id",
            ascending: false,
          },
          order: expedConfig === false ? [] : Expedition.allExpedIds.slice(),
          // edit forms by expedition id, kept while the config does not change
          drafts: {},
          expanded: {},
          costFuel: 80,
          costAmmo: 80,
          costPreset: "title",
          // slider ticks 0, 10, ..., 100
          costTicks: Array.from({ length: 11 }, (_, index) => index * 10),
          resetMode: "recommended",
          resetGuess: true,
          configGenerated: false,
          sorters: SORTERS,
          costGrouping: EXPED_COST_GROUPING,
        };
      },
      computed: {
        isEditing() {
          return Object.values(this.expanded).some((value) => value);
        },
        expedInfos() {
          const infos = {};
          if (this.expedConfig !== false) {
            Expedition.allExpedIds.forEach((eId) => {
              infos[eId] = buildExpedInfo(eId);
            });
          }
          return infos;
        },
        /** View values of every row; they change with a config or a view mode. */
        rowViews() {
          const views = {};
          if (this.expedConfig === false) return views;
          Expedition.allExpedIds.forEach((eId) => {
            views[eId] = this.buildExpedView(eId);
          });
          return views;
        },
        rows() {
          return this.order.map((eId) => ({
            info: this.expedInfos[eId],
            view: this.rowViews[eId],
          }));
        },
        costRows() {
          const ExpedSType = PS["KanColle.Expedition.New.SType"];
          const ExpedCostModel = PS["KanColle.Expedition.New.CostModel"];
          const Maybe = PS["Data.Maybe"];
          const fromJust = PS["Partial.Unsafe"].unsafePartial(Maybe.fromJust);
          const actualCost = (maxCostArr, which, percent) => maxCostArr
            .map((x) => Math.floor(x[which] * percent / 100))
            .reduce((x, y) => x + y, 0);
          return STYPE_TEXTS.map((stype) => ({
            stype,
            text: stype === "CVLike" ? "CV(*)" : stype === "SSLike" ? "SS(*)" : stype,
            title: stype === "CVLike" ? "CV / CVL / AV / CVB" : stype === "SSLike" ? "SS / SSV" : null,
            cells: Expedition.enumFromTo(1, 6).map((num) => {
              const costResult = ExpedCostModel.normalCostModel(ExpedSType[stype].value)(num);
              if (!Maybe.isJust(costResult)) return null;
              const maxCostArr = fromJust(costResult);
              return {
                fuel: actualCost(maxCostArr, "fuel", this.costFuel),
                ammo: actualCost(maxCostArr, "ammo", this.costAmmo),
              };
            }),
          }));
        },
      },
      methods: {

        // #region EXPEDITION VIEW

        /**
         * View values of one row; changes due to the change of a config or a view mode.
         * @param {number} eId - expedition id
         */
        buildExpedView(eId) {
          const config = this.expedConfig[eId];
          const expedInfo = this.expedInfos[eId];
          const modViewByGeneral = this.forceGeneral || config.modifier.type !== "normal";
          const costViewByGeneral = this.forceGeneral
            || config.cost.type !== "costmodel"
            || (config.cost.type === "costmodel" && config.cost.wildcard === false);
          const generalModifier = Expedition.modifierToNumber(config.modifier);
          const gainPercent = (generalModifier - 1.0) * 100;
          const computedCost = Expedition.computeActualCost(config.cost, eId);
          const processResource = (basicValue, resourceName) => {
            const grossValue = Math.floor(basicValue * generalModifier);
            const netValue = typeof computedCost[resourceName] !== "undefined"
              ? grossValue - computedCost[resourceName]
              : grossValue;
            const subTotal = this.incomeMode === "basic" ? basicValue
              : this.incomeMode === "gross" ? grossValue : netValue;
            return this.denomMode === "total" ? subTotal
              : (subTotal * 60.0) / expedInfo.time;
          };
          // for recording final resource value
          const actual = {};
          const texts = {};
          RESOURCES.forEach((name) => {
            actual[name] = processResource(expedInfo.resource[name], name);
            texts[name] = this.denomMode === "total" ? String(actual[name]) : prettyFloat(actual[name]);
          });
          return {
            modViewByGeneral,
            gainText: prettyFloat(gainPercent, 2, true) + "%",
            gsIcon: config.modifier.gs ? "../../assets/img/ui/btn-gs.png" : "../../assets/img/ui/btn-xgs.png",
            dhtTimes: "x" + config.modifier.daihatsu,
            costViewByGeneral,
            costFuel: String(-computedCost.fuel),
            costAmmo: String(-computedCost.ammo),
            limit: "≥" + config.cost.count,
            wildcard: "(*=" + config.cost.wildcard + ")",
            actual,
            texts,
          };
        },
        setDenomMode(mode) {
          if (this.denomMode === mode) return;
          this.denomMode = mode;
          // deselect some sorters because a view change might affect sorting result of them.
          this.deselectResourceSorters();
        },
        setIncomeMode(mode) {
          if (this.incomeMode === mode) return;
          this.incomeMode = mode;
          this.deselectResourceSorters();
        },

        // #endregion

        // #region SORTERS

        // Sorter behavior:
        // - mutually exclusive, with expedition id being default
        // - any config change invalidates sorting method,
        //   so we will clear all sorter active states, unless the already
        //   selected one is "sort by id" or "sort by time"
        // - won't redo sorting after user has changed some config,
        //   by doing so we keep every exped row in its before-editing place
        //   so it can be conveniently edited again.
        sortBy(method) {
          if (this.sort && this.sort.method === method) {
            // reverse current list instead of actual sorting
            this.sort.ascending = !this.sort.ascending;
            this.order.reverse();
            return;
          }
          let getter;
          if (method === "id") {
            getter = (eId) => eId;
          } else if (method === "time") {
            getter = (eId) => this.expedInfos[eId].time;
          } else {
            // must be one of the resources, descending order.
            getter = (eId) => -this.rowViews[eId].actual[method];
          }
          this.sort = { method, ascending: false };
          // tie break by id for an idempotent result.
          this.order.sort((a, b) => getter(a) - getter(b) || a - b);
        },
        deselectResourceSorters() {
          if (this.sort && SORTERS.find((sorter) => sorter.method === this.sort.method).resource) {
            this.sort = null;
          }
        },

        // #endregion

        // #region CONFIG EDITING

        toggleEdit(eId) {
          if (!this.expanded[eId]) {
            // we prevent resetting the form every time if nothing has been changed
            if (!this.drafts[eId]) {
              this.drafts[eId] = configToDraft(this.expedConfig[eId], eId);
            }
            this.expanded[eId] = true;
            return;
          }
          // collapsing: construct new config from the form.
          this.expanded[eId] = false;
          const newConfig = draftToConfig(this.drafts[eId]);
          if (!Expedition.eqConfig(this.expedConfig[eId], newConfig)) {
            this.expedConfig[eId] = newConfig;
            Expedition.saveExpedConfig(this.expedConfig);
            // deselect some sorters because a modifier config might affect sorting result of them.
            this.deselectResourceSorters();
            delete this.drafts[eId];
          }
        },

        // #endregion

        // #region COST MODEL AND RESET

        applyCostPreset() {
          if (this.costPreset === "title") return;
          const cost = EXPED_COST_GROUPING[this.costPreset];
          this.costFuel = cost.fuel;
          this.costAmmo = cost.ammo;
        },
        costPresetText(cost) {
          return "" + cost.fuel + "% Fuel, " + cost.ammo + "% Ammo, "
            + (cost.expeds.length > 1 ? "Expeditions" : "Expedition") + ": "
            + cost.expeds.map((eId) => Expedition.getExpedInfo(eId).name).join(",");
        },
        resetConfig() {
          // only require confirmation when it overwrites an existing config
          if (Expedition.loadExpedConfig() !== false) {
            if (confirm("Please confirm resetting, the change cannot be reverted!") !== true) {
              return;
            }
          }
          const baseConfig = this.resetMode === "recommended"
            ? Expedition.generateRecommendedConfig()
            : Expedition.generateNormalConfig();
          const onCompletion = () => {
            // show success message, then reload
            this.configGenerated = true;
            KC3Strategy2.utils.gotoPage("expedtable");
          };
          if (this.resetGuess) {
            Expedition.asyncGenerateConfigFromHistory((config) => {
              Expedition.saveExpedConfig(config);
              onCompletion();
            }, baseConfig);
          } else {
            Expedition.saveExpedConfig(baseConfig);
            onCompletion();
          }
        },

        // #endregion
      },
    }
  );
})();
