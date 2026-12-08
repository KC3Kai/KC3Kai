(() => {
  "use strict";
  /* global KC3Strategy2 */

  const ITEMS_PER_PAGE = 20;
  const VISIBLE_PAGES = 9;
  // The world boxes, in the classic order
  const WORLDS = [
    1,
    2,
    3,
    7,
    4,
    5,
  ];
  // see private function used by `main.js#ExpeditionResultModel.prototype._createItemModel`
  const USEITEM_SMALL_ICONS = {
    1: "bucket", // flag value
    2: "ibuild", // flag value
    3: "devmat", // flag value
    4: "screws", // master id
    5: "coin", // flag value, its master id is 44
    10: "box1", // master id
    11: "box2", // master id
    12: "box3", // master id
    59: "irako", // master id
  };

  // #region FILTER BOXES

  /**
   * Build more details from expedition master data.
   * @param {Object} m - Mission master data.
   */
  const buildExpedTooltip = (m) => {
    const info = PS["KanColle.Expedition.New.Info"].findRawInfo(m.api_id);
    return [
      "[{0}] ".format(m.api_id) + m.api_name,
      m.api_details,
      KC3Meta.term("ExpedPastExpedDifficulty").format(m.api_difficulty),
      KC3Meta.term("ExpedPastExpedResetType").format(m.api_reset_type),
      KC3Meta.term("ExpedPastExpedDamageType").format(m.api_damage_type),
      KC3Meta.term("ExpedPastExpedCostPercentage").format(m.api_use_fuel * 100, m.api_use_bull * 100),
      KC3Meta.term("ExpedPastExpedRewardsLevel").format(m.api_win_mat_level)
        + (m.api_win_item1[0] > 0
          ? ["\n\t", KC3Meta.useItemName(m.api_win_item1[0]), ": ", m.api_win_item1[1]].join("")
          : "")
        + (m.api_win_item2[0] > 0
          ? [", ", KC3Meta.useItemName(m.api_win_item2[0]), ": ", m.api_win_item2[1]].join("")
          : ""),
      KC3Meta.term("ExpedPastExpedFleetShips").format(m.api_deck_num)
        + (m.api_sample_fleet || []).filter((t) => !!t).map((t) => KC3Meta.stype(t)).join(", "),
      (info.kc3_gs_all_sparkle ? KC3Meta.term("ExpedPastExpedGsAllSparkled") : ""),
      (info.kc3_gs_drum_count ? KC3Meta.term("ExpedPastExpedGsSparkleDrums").format(info.kc3_gs_drum_count) : ""),
      (info.kc3_gs_flagship_level ? KC3Meta.term("ExpedPastExpedGsSparkleLevel") : ""),
      (m.api_reset_type && Array.isArray(info.kc3_unlocked_by)
        ? KC3Meta.term("ExpedPastExpedUnlockBy").format(info.kc3_unlocked_by.map((id) => KC3Master.missionDispNo(id)).join(","))
        : ""),
    ].filter((v) => !!v).join("\n");
  };

  const expedTime = (minutes) => (minutes * 60).toString().toHHMMSS().substring(0, 5);

  /** All expedition checkboxes, from the master data or, if it is missing, the PureScript list. */
  const buildExpeds = () => {
    if (KC3Master.available) {
      return Object.values(KC3Master.all_missions())
        // Event expeditions have the event world (eg, 38, 39, ...)
        .filter((m) => m.api_maparea_id < 10)
        .map((m) => ({
          id: m.api_id,
          world: m.api_maparea_id,
          disp: m.api_disp_no,
          // Support fleet expeditions (33, 34) cannot be cancelled
          retflag: !m.api_return_flag ? "*" : "",
          time: expedTime(m.api_time),
          monthly: m.api_reset_type == 1,
          combat: m.api_damage_type > 0,
          title: buildExpedTooltip(m),
        }));
    }
    // In case missing raw data
    return PS["KanColle.Expedition"].allExpeditions.map((e) => ({
      id: e.id,
      world: e.world,
      disp: e.name,
      time: expedTime(e.cost.time),
    }));
  };

  // #endregion

  // #region LIST ROWS

  /**
   * Map one expedition record to the row it shows.
   * @param {Object} exped - Record of the expedition table.
   * @param {string} locale
   */
  const mapRow = (exped, locale) => {
    const expedDate = new Date(exped.time * 1000);
    const data = exped.data;
    // WARN: `.fleet` might be `{}` for old bad data
    const fleet = Object.values(exped.fleet || {});
    let drums = 0;
    fleet.forEach((ship) => {
      Object.values(ship.equip || {}).forEach((gearId) => {
        if (gearId === 75) {
          drums += 1;
        }
      });
    });
    const resultName = ["fail", "fail", "success", "gs"][data.api_clear_result + 1];
    return {
      id: exped.id,
      date: expedDate.format("mmm dd", false, locale),
      time: expedDate.format("hh:MM tt"),
      infoTitle: "#{0}\n{1}".format(exped.id, expedDate.format("yyyy-mm-dd HH:MM:ss")),
      number: KC3Master.missionDispNo(exped.mission),
      admiralXP: exped.admiralXP,
      ships: fleet.map((ship, index) => ({
        icon: KC3Meta.shipIcon(ship.mst_id),
        exp: exped.shipXP[index],
        sparkled: ship.morale > 49,
      })),
      drums,
      // A failed expedition has -1 here: its cells stay blank, not faded
      resources: Array.isArray(data.api_get_material)
        ? data.api_get_material.map((amount) => ({
          text: amount > 0 ? amount : "",
          empty: amount <= 0,
        }))
        : [{}, {}, {}, {}],
      resultIcon: `../../../../assets/img/client/exped_${resultName}.png`,
      resultTitle: KC3Meta.term("MissionActivity{0}".format(data.api_clear_result + 1)),
      // Reward item1 and item2
      items: (data.api_useitem_flag || []).map((flag, index) => {
        if (flag <= 0) {
          return null;
        }
        const getItem = data["api_get_item" + (index + 1)];
        const useitemId = flag === 4 ? getItem.api_useitem_id : flag;
        const useitemCount = getItem.api_useitem_count;
        return {
          icon: USEITEM_SMALL_ICONS[useitemId]
            ? `/assets/img/client/${USEITEM_SMALL_ICONS[useitemId]}.png`
            : KC3Meta.useitemIcon(useitemId),
          title: KC3Meta.useItemName(useitemId === 5 ? 44 : useitemId),
          count: useitemCount > 1 ? useitemCount : "",
        };
      }),
    };
  };

  // #endregion

  KC3Strategy2.components.Expedpast = KC3Strategy2.loadComponent(
    "components/expedpast/expedpast.html",
    {
      data: () => ({
        helpVisible: false,
        worldBoxes: [],
        expedFilters: [],
        fleetFilters: [
          2,
          3,
          4,
        ],
        typeSelect: 1,
        sparkleAmount: 0,
        page: 1,
        // Bumped when the records are loaded; the records themselves are not reactive
        loaded: 0,
      }),
      created() {
        // All records of this HQ, newest first
        this.records = [];
        this.locale = KC3Translation.getLocale();
        const expeds = buildExpeds();
        this.expedFilters = expeds.map((exped) => exped.id);
        this.worldBoxes = WORLDS.map((world) => ({
          world,
          label: KC3Meta.term("ExpedPastWorldLabel").format(world),
          title: KC3Meta.worldToDesc(world),
          expeds: expeds.filter((exped) => exped.world == world),
        }));
      },
      mounted() {
        this.$nextTick(() => $(this.$refs.filters).find(".expedText[title]").lazyInitTooltip());
        this.cancelLoad = KC3Strategy2.utils.afterPaint(() => this.load());
      },
      beforeUnmount() {
        this.cancelLoad();
        this.isUnmounted = true;
        $(this.$el).hideChildrenTooltips();
      },
      computed: {
        /** Records that match the filters, newest first. */
        filtered() {
          if (!this.loaded) {
            return [];
          }
          const target = this.sparkleAmount;
          const sparkled = [
            (sparkles) => sparkles > target,
            (sparkles) => sparkles >= target,
            (sparkles) => sparkles == target,
          ][this.typeSelect];
          return this.records.filter((exped) => {
            const fleetArr = Array.isArray(exped.fleet) ? exped.fleet : [];
            return this.expedFilters.includes(exped.mission)
              && this.fleetFilters.includes(exped.fleetN)
              && sparkled(fleetArr.reduce((sp, sh) => (sh.morale > 49 ? sp + 1 : sp), 0));
          });
        },
        totalPages() {
          return Math.ceil(this.filtered.length / ITEMS_PER_PAGE);
        },
        visiblePages() {
          if (this.totalPages <= VISIBLE_PAGES) {
            return Array.from({ length: this.totalPages }, (unused, index) => index + 1);
          }
          const start = Math.max(
            1,
            Math.min(this.page - Math.floor(VISIBLE_PAGES / 2), this.totalPages - VISIBLE_PAGES + 1)
          );
          return Array.from({ length: VISIBLE_PAGES }, (unused, index) => start + index);
        },
        countLine() {
          const [gs, ns] = this.filtered.reduce((tuple, exped) => {
            if (exped.data.api_clear_result == 2) tuple[0] += 1;
            if (exped.data.api_clear_result > 0) tuple[1] += 1;
            return tuple;
          }, [0, 0]);
          return KC3Meta.term("ExpedPastPagingInfoLine").format(
            KC3Meta.formatNumber(this.totalPages),
            KC3Meta.formatNumber(this.filtered.length),
            KC3Meta.formatNumber(gs),
            KC3Meta.formatNumber(ns),
            ((gs / ns * 100) || 0).toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
          );
        },
        rows() {
          const start = (this.page - 1) * ITEMS_PER_PAGE;
          return this.filtered
            .slice(start, start + ITEMS_PER_PAGE)
            .map((exped) => mapRow(exped, this.locale));
        },
      },
      watch: {
        // A filter change shows the first page again, like the classic pager reset
        filtered() {
          this.page = 1;
        },
      },
      methods: {
        /** One bulk read; the filters and pages then work on the records in memory. */
        load() {
          KC3Database.con.expedition
            .where("hq").equals(KC3Database.index)
            .toArray()
            .then((records) => {
              if (this.isUnmounted) {
                return;
              }
              this.records = records.reverse();
              this.loaded += 1;
            });
        },
        isWorldChecked(box) {
          return box.expeds.every((exped) => this.expedFilters.includes(exped.id));
        },
        // The click handlers set the clicked box from the new state at the end: an Alt-click
        // can leave it the opposite of its bound value, and Vue does not patch a value that did not change

        /** Expedition number filter. Alt-click selects this one only. */
        clickExped(id, event) {
          if (event.altKey) {
            this.expedFilters = [id];
          } else if (event.target.checked) {
            this.expedFilters = this.expedFilters.concat([id]);
          } else {
            this.expedFilters = this.expedFilters.filter((value) => value !== id);
          }
          event.target.checked = this.expedFilters.includes(id);
        },
        /** World toggle: checks or clears all its expeditions. Alt-click selects this world only. */
        clickWorld(box, event) {
          const ids = box.expeds.map((exped) => exped.id);
          if (event.altKey) {
            this.expedFilters = ids;
          } else if (event.target.checked) {
            this.expedFilters = this.expedFilters
              .filter((value) => !ids.includes(value))
              .concat(ids);
          } else {
            this.expedFilters = this.expedFilters.filter((value) => !ids.includes(value));
          }
          event.target.checked = this.isWorldChecked(box);
        },
        /** Fleet number filter. Alt-click selects this fleet only. */
        clickFleet(fleet, event) {
          if (event.altKey) {
            this.fleetFilters = [fleet];
          } else if (event.target.checked) {
            this.fleetFilters = this.fleetFilters.concat([fleet]);
          } else {
            this.fleetFilters = this.fleetFilters.filter((value) => value !== fleet);
          }
          event.target.checked = this.fleetFilters.includes(fleet);
        },
        go(pageNumber) {
          if (pageNumber < 1 || pageNumber > this.totalPages || pageNumber === this.page) {
            return;
          }
          this.page = pageNumber;
        },
        /** Open the fleet of this expedition in the fleet manager; Ctrl or Cmd opens a new tab. */
        openFleet(id, event) {
          const params = {
            view: "exped",
            id,
          };
          if (event.metaKey || event.ctrlKey) {
            KC3Strategy2.utils.openPage("fleet", params);
          } else {
            KC3Strategy2.utils.gotoPage("fleet", params);
          }
        },
      },
    }
  );
})();
