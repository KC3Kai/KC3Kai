(() => {
  "use strict";
  /* global KC3Strategy2 */

  const RANK_NAMES = ["F", "E", "D", "C", "B", "A", "S", "SS"];
  const DEFAULT_SETTINGS = {
    showGoalTemplates: true,
    showRecommended: true,
    showOtherShips: true,
    shipsOrderType: "id",
    shipsSortDirection: "up",
    shipsOrderSecondType: "",
    shipsSortSecondDirection: "up",
    closeToRemodelLevelDiff: 5,
  };
  const ORDER_TYPES = [
    ["id", "ExpcalcOrderByRadioId"],
    ["xpdiff", "ExpcalcOrderByRadioExpLeft"],
    ["name", "ExpcalcOrderByRadioName"],
    ["shiptype", "ExpcalcOrderByRadioShipType"],
    ["gameorder", "ExpcalcOrderByRadioIngameType"],
    ["level", "ExpcalcOrderByRadioLevel"],
    ["remodel", "ExpcalcOrderByRadioGoal"],
    ["lvldiff", "ExpcalcOrderByRadioLevelsToGoal"],
  ];
  const RANK_OPTIONS = [6, 5, 4, 3, 2, 1].map((value) => ({ value, name: RANK_NAMES[value] }));

  // #region HELPERS

  /**
   * Figure out a list of possible goal levels in ascending order.
   * A goal level might be remodel level or 99 (can be married) / 180 (full exp).
   * @returns {number|boolean} next goal level, false at the max level
   */
  const computeNextLevel = (masterId, currentLevel) => {
    const possibleNextLevels = RemodelDb.nextLevels(masterId) || [];
    [KC3Ship.getMarriedLevel() - 1, KC3Ship.getMaxLevel()].forEach((level) => {
      if (!possibleNextLevels.includes(level)) possibleNextLevels.push(level);
    });
    const next = possibleNextLevels.find((level) => level > currentLevel);
    return next === undefined ? false : next;
  };

  /** Ships sorter of one order type on displayed values. */
  const compareRows = (a, b, sortType, order) => {
    const isUp = order == "up" ? -1 : 1;
    switch (sortType) {
      case "id":
        return isUp * (b.rosterId - a.rosterId);
      case "name":
        return isUp * b.name.toUpperCase().localeCompare(a.name.toUpperCase());
      case "level":
        return isUp * (b.level - a.level);
      case "remodel":
        return isUp * ((b.targetLevel || 0) - (a.targetLevel || 0));
      case "lvldiff":
        return isUp * (((b.targetLevel || 0) - b.level) - ((a.targetLevel || 0) - a.level));
      case "xpdiff":
        return isUp * ((b.expLeft || 0) - (a.expLeft || 0));
      case "shiptype":
        return isUp * b.stype.localeCompare(a.stype);
      case "gameorder":
        // Using the in-game combined order priority to ship class,
        //   not the default one with 'Lv' icon.
        // This also used by our ship list page and showcase exporter.
        // Btw, order icon is always a 'down' arrow in-game,
        //   we adapt it as our default 'up' arrow, so following conditions are reversed.
        return isUp * (
          b.sortId - a.sortId
          || a.level - b.level
          || a.rosterId - b.rosterId
        );
      default:
        return 0;
    }
  };

  // #endregion

  KC3Strategy2.components.Expcalc = KC3Strategy2.loadComponent(
    "components/expcalc/expcalc.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
      },
      data: () => ({
        settings: KC3Strategy2.utils.loadSettings("srExpcalc", DEFAULT_SETTINGS),
        orderTypes: ORDER_TYPES,
        rankOptions: RANK_OPTIONS,
        rankNames: RANK_NAMES,
        loaded: false,
        // Bumped when goals change, the rows read it
        goalsVersion: 0,
        editing: {},
        templates: [],
        highlight: { mode: "", stypeIds: [] },
        levelDiffInput: "",
      }),
      computed: {
        rows() {
          if (!this.loaded) {
            return { goals: [], recommend: [], other: [] };
          }
          this.goalsVersion; // eslint-disable-line no-unused-expressions
          const sections = { goals: [], recommend: [], other: [] };
          this.lockedShips.forEach((ship) => {
            const row = {
              rosterId: ship.rosterId,
              masterId: ship.masterId,
              icon: KC3Meta.shipIcon(ship.masterId),
              title: ship.name() + " (#" + ship.rosterId + ")",
              name: ship.name(),
              stype: ship.stype(),
              level: ship.level,
              sortId: ship.master().api_sort_id,
              stypeId: ship.master().api_stype,
            };
            const grindData = this.goals["s" + ship.rosterId];
            if (grindData !== undefined) {
              const shipGoal = KC3Calc.getShipLevelingGoal(ship, grindData, this.goals);
              Object.assign(row, {
                active: true,
                targetLevel: shipGoal.targetLevel,
                expLeft: shipGoal.expLeft,
                goaled: shipGoal.expLeft <= 0,
                grindMap: shipGoal.grindMap,
                baseExp: shipGoal.baseExp,
                isMvp: shipGoal.isMvp,
                isFlagship: shipGoal.isFlagship,
                battleRank: shipGoal.battleRank,
                battlesLeft: shipGoal.battlesLeft,
              });
              sections.goals.push(row);
              return;
            }
            // If next remodel lvl is greater than current, add to recommendations
            const goalLevel = computeNextLevel(ship.masterId, ship.level);
            if (goalLevel === false) {
              return;
            }
            row.targetLevel = goalLevel;
            row.expLeft = KC3Meta.expShip(goalLevel)[1] - ship.exp[0];
            (goalLevel < KC3Ship.getMarriedLevel() - 1 ? sections.recommend : sections.other).push(row);
          });
          const settings = this.settings;
          const sorter = (a, b) => compareRows(a, b, settings.shipsOrderType, settings.shipsSortDirection)
            || compareRows(a, b, settings.shipsOrderSecondType, settings.shipsSortSecondDirection);
          Object.values(sections).forEach((list) => list.sort(sorter));
          return sections;
        },
        highlighted() {
          const result = {};
          const { mode, stypeIds } = this.highlight;
          if (!mode) {
            return result;
          }
          const rows = [].concat(this.rows.goals, this.rows.recommend, this.rows.other);
          rows.forEach((row) => {
            const ship = KC3ShipManager.get(row.rosterId);
            if (ship.isDummy()) return;
            if (mode === "stype") {
              if (stypeIds.includes(row.stypeId)) result[row.rosterId] = "highlight_stype";
            } else if (mode === "closeToRemodel") {
              const goalLevel = computeNextLevel(ship.masterId, ship.level);
              if (goalLevel === false || goalLevel >= KC3Ship.getMarriedLevel() - 1) return;
              if (goalLevel - ship.level <= this.settings.closeToRemodelLevelDiff) {
                result[row.rosterId] = "highlight_closeToRemodel";
              }
            } else if (mode === "canBeRemodelled") {
              const nextLevels = RemodelDb.nextLevels(ship.masterId);
              // If can be remodelled (without convert remodels)
              if (nextLevels !== false && nextLevels.length > 0
                && !RemodelDb.isFinalForm(ship.masterId)
                && nextLevels[0] <= ship.level) {
                result[row.rosterId] = "highlight_canBeRemodelled";
              }
            }
          });
          return result;
        },
      },
      watch: {
        settings: {
          deep: true,
          handler(settings) {
            localStorage.setObject("srExpcalc", settings);
          },
        },
      },
      mounted() {
        // Check for saved grind data
        this.goals = localStorage.getObject("goals") || {};
        this.templates = GoalTemplateManager.load().map((data) => this.templateItem(data));
        this.levelDiffInput = String(this.settings.closeToRemodelLevelDiff);
        this.cancelLoad = KC3Strategy2.utils.afterPaint(() => this.reload());
      },
      beforeUnmount() {
        this.cancelLoad();
      },
      methods: {
        /** Prepares latest ships data. */
        reload() {
          KC3ShipManager.load();
          // Clean grind data of non-exists ship(s)
          let isCleaned = false;
          Object.keys(this.goals).forEach((key) => {
            if (KC3ShipManager.get(key.slice(1)).isDummy()) {
              delete this.goals[key];
              isCleaned = true;
            }
          });
          if (isCleaned) this.save();
          this.lockedShips = Object.values(KC3ShipManager.list).filter((ship) => ship.lock);
          this.loaded = true;
        },
        save() {
          localStorage.setObject("goals", this.goals);
          this.goalsVersion += 1;
        },
        boolText(value) {
          return KC3Meta.term(value ? "ExpcalcIsYes" : "ExpcalcIsNo");
        },
        openShip(row) {
          KC3Strategy2.utils.gotoPage("mstship", { id: row.masterId });
        },

        // #region SECTIONS AND ORDER

        toggleSection(field) {
          this.settings[field] = !this.settings[field];
        },
        orderClass(type) {
          const settings = this.settings;
          if (settings.shipsOrderType === type) return ["active", settings.shipsSortDirection];
          if (settings.shipsOrderSecondType === type) return ["active", settings.shipsSortSecondDirection];
          return [];
        },
        changeOrder(type, event) {
          const settings = this.settings;
          const isUp = this.orderClass(type).includes("up");
          if (event.shiftKey && settings.shipsOrderType != type) {
            settings.shipsSortSecondDirection = isUp ? "down" : "up";
            settings.shipsOrderSecondType = type;
          } else {
            settings.shipsSortDirection = isUp ? "down" : "up";
            settings.shipsOrderType = type;
            settings.shipsOrderSecondType = "";
          }
        },

        // #endregion

        // #region HIGHLIGHTS

        setHighlight(mode, stypeIds = []) {
          this.highlight = { mode, stypeIds };
        },
        saveLevelDiff(event) {
          const newInput = parseInt(this.levelDiffInput, 10);
          if (!newInput) {
            // Restore option when the input isn't valid
            this.levelDiffInput = String(this.settings.closeToRemodelLevelDiff);
          } else {
            this.settings.closeToRemodelLevelDiff = newInput;
            this.setHighlight("closeToRemodel");
          }
          if (event && event.type === "keydown") {
            event.target.blur();
          }
        },

        // #endregion

        // #region SHIP GOALS

        /** Adds one ship to the goals with defaults from the first enabled matching template. */
        addGoal(row) {
          const ship = KC3ShipManager.get(row.rosterId);
          const goalLevel = computeNextLevel(ship.masterId, ship.level);
          // If we ever want to add any ship, that particular ship should have already
          // been listed (those locked but have not yet reached Lv max) in the first place.
          console.assert(goalLevel !== false, "targeting ship that has no goal?");
          // As much as possible use arrays nowadays to shrink JSON size,
          // we might run out of the 5MB localStorage allocated for our app
          let grindData = [
            /*0*/ goalLevel, // target level
            /*1*/ 1, // world
            /*2*/ 1, // map
            /*3*/ 1, // node
            /*4*/ 6, // E=1 D=2 C=3 B=4 A=5 S=6 SS=7
            /*5*/ 0, // flagship
            /*6*/ 0, // mvp
            /*7*/ 0, // base exp
          ];
          const template = this.templates.map((item) => item.data)
            .find((data) => data.enable && GoalTemplateManager.checkShipType(row.stypeId, data));
          if (template) {
            grindData = GoalTemplateManager.applyTemplate(grindData, template);
          }
          this.goals["s" + row.rosterId] = grindData;
          this.save();
        },
        editGoal(row) {
          const grindData = this.goals["s" + row.rosterId];
          this.editing[row.rosterId] = {
            target: grindData[0],
            rank: grindData[4],
            flagship: !!grindData[5],
            mvp: !!grindData[6],
            baseExp: grindData[7],
          };
        },
        saveGoal(row) {
          const form = this.editing[row.rosterId];
          const grindData = this.goals["s" + row.rosterId];
          this.goals["s" + row.rosterId] = [
            /*0*/ Math.max(1, parseInt(form.target, 10)) || grindData[0], // target level
            // ponytail: the map selector is hidden (classic CSS), keep the saved world and map
            /*1*/ grindData[1], // world
            /*2*/ grindData[2], // map
            /*3*/ 0, // node
            /*4*/ parseInt(form.rank, 10), // battle rank
            /*5*/ form.flagship ? 1 : 0, // flagship
            /*6*/ form.mvp ? 1 : 0, // mvp
            /*7*/ Math.max(1, parseInt(form.baseExp, 10) || 0), // base exp
          ];
          delete this.editing[row.rosterId];
          this.save();
        },
        removeGoal(row) {
          const ship = KC3ShipManager.get(row.rosterId);
          const nextLevel = computeNextLevel(ship.masterId, ship.level);
          const curGoal = this.goals["s" + row.rosterId];
          // When the ship can still be remodelled further and the current goal set is
          // fewer than that, we can ask user whether to update the goal level
          // instead of removing this goal.
          if (nextLevel < KC3Ship.getMarriedLevel() - 1
            && curGoal !== undefined
            && curGoal[0] < nextLevel) {
            if (confirm(KC3Meta.term("ExpcalcChangeGoalConfirm").format(ship.name(), row.rosterId, nextLevel))) {
              curGoal[0] = nextLevel;
              this.save();
              return;
            }
          }
          delete this.goals["s" + row.rosterId];
          delete this.editing[row.rosterId];
          this.save();
        },

        // #endregion

        // #region GOAL TEMPLATES

        templateItem(data) {
          this.templateKey = (this.templateKey || 0) + 1;
          return { key: this.templateKey, data, form: null };
        },
        saveTemplates() {
          GoalTemplateManager.save(this.templates.map((item) => item.data));
        },
        editTemplate(item) {
          item.form = {
            stype: GoalTemplateManager.showInputSType(item.data.stype),
            baseExp: item.data.baseExp,
            rank: item.data.rank,
            flagship: item.data.flagship,
            mvp: item.data.mvp,
          };
        },
        /** For saving modification, keeps the "enable" field. */
        saveTemplate(item) {
          const form = item.form;
          Object.assign(item.data, {
            stype: GoalTemplateManager.parseSType(form.stype),
            rank: parseInt(form.rank, 10),
            flagship: form.flagship,
            mvp: form.mvp,
            baseExp: parseInt(form.baseExp, 10),
          });
          item.form = null;
          this.saveTemplates();
        },
        removeTemplate(index) {
          this.templates.splice(index, 1);
          this.saveTemplates();
        },
        /** Swaps two neighbor templates, the second index may be out of the list. */
        swapTemplates(index1, index2) {
          if (index2 >= 0 && index2 < this.templates.length) {
            const moved = this.templates.splice(index1, 1)[0];
            this.templates.splice(index2, 0, moved);
            this.saveTemplates();
          }
        },
        toggleTemplate(item) {
          item.data.enable = !item.data.enable;
          this.saveTemplates();
        },
        newTemplate() {
          this.templates.push(this.templateItem(GoalTemplateManager.newTemplate()));
          this.saveTemplates();
        },
        highlightCoverage(item) {
          const stypes = item.data.stype;
          // If there's an "Any" filter, don't proceed because
          // we will end up highlighting everything
          if (stypes.includes("*")) {
            return;
          }
          this.setHighlight("stype", GoalTemplateManager.mapShipTypeAbbrs2Ids(stypes));
        },
        applyTemplate(item) {
          const template = item.data;
          const targetShips = this.rows.goals
            .filter((row) => GoalTemplateManager.checkShipType(row.stypeId, template));
          // Build a dialog for confirmation
          const shipsStr = targetShips.map((row) => `${row.name} Lv.${row.level} (#${row.rosterId})`).join("\n");
          if (!confirm(KC3Meta.term("ExpcalcApplyTemplateConfirm").format(shipsStr))) {
            return;
          }
          targetShips.forEach((row) => {
            this.goals["s" + row.rosterId] = GoalTemplateManager.applyTemplate(this.goals["s" + row.rosterId], template);
          });
          this.save();
        },
        templateStypeText(item) {
          return GoalTemplateManager.showSType(item.data.stype);
        },

        // #endregion
      },
    }
  );
})();
