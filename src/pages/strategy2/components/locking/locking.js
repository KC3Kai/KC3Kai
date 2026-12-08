(() => {
  "use strict";
  /* global KC3Strategy2 */

  const parseSettings = () => {
    let saved = {};
    try {
      saved = JSON.parse(localStorage.srLocking || "{}");
    } catch (e) {
      saved = {};
    }
    const savedViews = saved.views || {};
    const views = Object.assign({
      equip: 0,
      equipicons: true,
      lock: 2,
    }, savedViews);
    views.equip = views.equip ? 1 : 0;
    views.equipicons = savedViews.version >= 2 ? !!views.equipicons : true;
    if (typeof views.lock !== "number") {
      views.lock = 2;
    }
    views.scroll = !!ConfigManager.sr_locking_fscroll;
    return {
      filters: saved.filters || {},
      views,
      lockTab: [
        "all",
        "mo",
        "eo",
      ].includes(savedViews.locktab) ? savedViews.locktab : "all",
    };
  };

  KC3Strategy2.components.Locking = KC3Strategy2.loadComponent(
    "components/locking/locking.html",
    {
      components: {
        "ship-list": KC3Strategy2.components.ShipList,
      },
      props: {
        columns: { type: Object, required: true },
        filterLayout: { type: Array, required: true },
      },
      data() {
        const settings = parseSettings();
        return {
          helpVisible: false,
          settings: {
            filters: settings.filters,
            views: settings.views,
          },
          lockTab: settings.lockTab,
          lockLimit: 2,
          moLocks: [],
          eoLocks: [],
          lockPlans: [],
          showShipLevel: true,
          scrollFixed: !!ConfigManager.sr_locking_fscroll,
          dragDropped: false,
        };
      },
      computed: {
        showLockTabs() {
          return this.moLocks.length > 0 && this.eoLocks.length > 0;
        },
        lockColors() {
          const colors = KC3Meta.eventLockingTagColors(ConfigManager.sr_theme);
          const style = {};
          colors.forEach((color, index) => {
            style[`--lockColor${index + 1}`] = color;
          });
          return style;
        },
      },
      created() {
        ConfigManager.load();
        // Amount of locking tags depends on MO/EO settings of each event,
        // order and colors of tag texture see: main.js#BannerPlate.prototype._getTexture,
        // texture sample: http://203.104.209.71/kcs2/img/common/common_event.png
        // and please update `lockingTagConfigs` and `lockingTagColors` by themes in `fud_quarterly.json` file.
        // NOTE: texture ID and our color ID is 0-based index, but API property `sally` is 1-based.
        // SIDENOTE1: tag conds checking can be found in EventSortieCondition.prototype._check
        // SIDENOTE2: relationships between map gauge, boss edges and bgm ids can be found in BattleScene.TaskInit.prototype._showHpGauge /.prototype._playBGM
        const configs = KC3Meta.eventLockingTagConfigs();
        this.lockLimit = ConfigManager.sr_locktag_max || configs.maxTagAmount || 2;
        this.moLocks = ConfigManager.sr_locktag_mo || configs.moTagIds || [];
        this.eoLocks = ConfigManager.sr_locktag_eo || configs.eoTagIds || [];
        if (!this.showLockTabs) {
          this.lockTab = "all";
        }
        this.loadPlans();
      },
      methods: {
        loadPlans() {
          let plans = [];
          if (localStorage.lock_plan !== undefined) {
            try {
              plans = JSON.parse(localStorage.lock_plan);
            } catch (e) {
              plans = [];
            }
          }
          while (plans.length < this.lockLimit) {
            plans.push([]);
          }
          plans.length = this.lockLimit;
          this.lockPlans = plans;
        },
        savePlans() {
          localStorage.lock_plan = JSON.stringify(this.lockPlans);
          this.$nextTick(this.adjustHeight);
        },
        toggleHelp() {
          this.helpVisible = !this.helpVisible;
        },
        saveSettings(settings) {
          const views = {
            version: 2,
            equip: settings.views.equip ? 1 : 0,
            equipicons: !!settings.views.equipicons,
            lock: settings.views.lock,
            locktab: this.lockTab,
          };
          localStorage.srLocking = JSON.stringify({
            filters: settings.filters,
            views,
          });
        },
        onListReady() {
          this.$nextTick(this.adjustHeight);
        },
        adjustHeight() {
          const list = this.$el.querySelector(".ship_list");
          const header = this.$el.querySelector(".planner_header");
          if (!list || !header) {
            return;
          }
          // Sticky positions measured from the viewport:
          // header sticks below the top menu, list header and filters stick below the header
          const menuHeight = $("body").hasClass("menu_top") ? ($("#menu").outerHeight() || 0) : 0;
          const headerHeight = $(header).outerHeight() || 0;
          this.$el.style.setProperty("--plannerStickyTop", `${menuHeight}px`);
          this.$el.style.setProperty("--plannerBodyTop", `${menuHeight + headerHeight}px`);
          const padding = this.$el.querySelector(".page_padding");
          if (padding) {
            padding.style.setProperty("--shipListOffsetTop", `${$(list).offset().top}px`);
          }
        },
        switchLockTab(tab) {
          if (this.lockTab === tab) {
            return;
          }
          this.lockTab = tab;
          this.saveSettings(this.$refs.list.getSettings());
          this.$nextTick(this.adjustHeight);
        },
        toggleFixedScroll() {
          this.scrollFixed = !this.scrollFixed;
          ConfigManager.sr_locking_fscroll = this.scrollFixed;
          ConfigManager.save();
          this.$refs.list.setView({
            name: "scroll",
            value: this.scrollFixed ? "fix" : "none",
          });
          this.$nextTick(this.adjustHeight);
        },
        resetFilters() {
          this.$refs.list.resetAll();
          this.$refs.list.setView({
            name: "lock",
            value: "no",
          });
          this.$refs.list.setView({
            name: "scroll",
            value: this.scrollFixed ? "fix" : "none",
          });
          this.saveSettings(this.$refs.list.getSettings());
          this.$nextTick(this.adjustHeight);
        },
        clearAllPlans() {
          if (!confirm(KC3Meta.term("LockingPlannerClearLocksConfirm"))) {
            return;
          }
          localStorage.removeItem("lock_plan");
          this.lockPlans = this.lockPlans.map(() => []);
          this.$nextTick(this.adjustHeight);
        },
        boxVisible(index) {
          if (this.lockTab === "all") {
            return true;
          }
          if (this.lockTab === "mo") {
            return this.moLocks.includes(index) || this.eoLocks.length === 0;
          }
          return this.eoLocks.includes(index) || this.moLocks.length === 0;
        },
        boxClass(index) {
          return {
            lock_mo: this.moLocks.includes(index) || this.eoLocks.length === 0,
            lock_eo: this.eoLocks.includes(index) || this.moLocks.length === 0,
          };
        },
        lockTagTitle(index) {
          return `#${index + 1}: ${KC3Meta.term(`EventLockingTagName${index + 1}`)}`;
        },
        boxShipTitle(ship) {
          return `${ship.name} ${KC3Meta.stype(ship.stype)} Lv.${ship.level} (#${ship.id})`;
        },
        shipIcon(ship) {
          return KC3Meta.shipIcon(ship.bid);
        },
        lockBoxShips(index, allShips) {
          const ships = allShips
            .filter((ship) => ship.sally === index + 1 || (!ship.sally && ship.lockPlan === index))
            .slice()
            .sort((left, right) =>
              left.sortId - right.sortId || right.level - left.level || left.id - right.id
            );
          return {
            ships,
            planned: ships.filter((ship) => !ship.sally).length,
            total: ships.length,
          };
        },
        addToBox(shipId, index) {
          const plans = this.lockPlans.map((ids) => ids.filter((id) => id !== shipId));
          plans[index].push(shipId);
          this.lockPlans = plans;
          this.savePlans();
        },
        removePlan(ship) {
          const plans = this.lockPlans.map((ids) => ids.filter((id) => id !== ship.id));
          this.lockPlans = plans;
          this.savePlans();
        },
        cycleLock(ship) {
          if (ship.sally) {
            return;
          }
          let index = ship.lockPlan !== undefined ? ship.lockPlan : -1;
          index += 1;
          if (index >= this.lockLimit) {
            this.removePlan(ship);
            return;
          }
          this.addToBox(ship.id, index);
        },
        onPlannerDragOver(event) {
          if (!event.dataTransfer.types.includes("text/plain")) {
            return;
          }
          event.preventDefault();
          // Without an explicit effect the cursor shows as disabled.
          event.dataTransfer.dropEffect = "move";
        },
        dropToBox(event, index) {
          event.preventDefault();
          const shipId = Number(event.dataTransfer.getData("text/plain"));
          if (!shipId) {
            return;
          }
          this.dragDropped = true;
          this.addToBox(shipId, index);
        },
        onBoxDragStart(event, ship) {
          if (ship.sally) {
            event.preventDefault();
            return;
          }
          this.dragDropped = false;
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData("text/plain", String(ship.id));
          const img = event.currentTarget.querySelector("img");
          if (img) {
            event.dataTransfer.setDragImage(img, 14, 14);
          }
        },
        onBoxDragEnd(event, ship) {
          if (!this.dragDropped) {
            this.removePlan(ship);
          }
          this.dragDropped = false;
        },
        onRowDragStart() {
          this.dragDropped = false;
        },
        onRowDragEnd() {
          this.dragDropped = false;
        },
      },
    }
  );
})();
