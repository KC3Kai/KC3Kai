(() => {
  "use strict";
  /* global Vue, KC3Strategy2, ConfigManager, KC3Database, KC3QueueManager, KC3ImageBuilder, KC3Meta */

  const Constants = KC3Strategy2.sortieLogConstants;
  const Utils = KC3Strategy2.sortieLogUtils;

  KC3Strategy2.components.SortieLogs = KC3Strategy2.loadComponent(
    "components/sortie-logs/sortie-logs.html",
    {
      components: {
        "sortie-log-settings": KC3Strategy2.components.SortieLogSettings,
        "sortie-log-maps": KC3Strategy2.components.SortieLogMaps,
        "sortie-log-controls": KC3Strategy2.components.SortieLogControls,
        "sortie-log-entry": KC3Strategy2.components.SortieLogEntry,
        "world-selector-event": KC3Strategy2.components.WorldSelectorEvent,
        "world-selector-maps": KC3Strategy2.components.WorldSelectorMaps,
      },
      props: {
        mode: { type: String, required: true },
      },
      data() {
        return {
          settings: Utils.normalizeSettings(localStorage.getObject(Constants.STORAGE_KEY)),
          maps: {},
          worlds: [],
          selectedWorld: 0,
          selectedMap: 0,
          /** Highest gauge among the selected map runs, noted by the last count */
          maxGauge: 0,
          page: 1,
          itemsPerPage: KC3Strategy2.constants.PAGE_SIZE_DEFAULT,
          pageSizes: KC3Strategy2.constants.PAGE_SIZES_MAPS,
          totalCount: 0,
          loading: false,
          sorties: [],
          listKey: 0,
          batch: {
            sortie_roster: false,
            sortie_nodes: false,
            sortie_stat: false,
            node_enemy: true,
            node_conds: true,
            node_planes: true,
          },
          enterCount: 0,
          cancelLoad: null,
          ledgerLimiter: null,
        };
      },
      computed: {
        isEvent() {
          return this.mode === "events";
        },
        /** This page's part of the settings: "event" or "regular" */
        settingsKey() {
          return this.isEvent ? "event" : "regular";
        },
        /** Gauge phase to keep, 0 = all; saved with the page's world and map */
        gaugeNum() {
          return this.settings[this.settingsKey].gauge || 0;
        },
        totalPages() {
          return Math.ceil(this.totalCount / this.itemsPerPage);
        },
        /**
         * Gauge count of the selected map, 0 without a map. The most of: the map record
         * (current maps only), the known gauge lists, the max gauge in its runs (old events).
         */
        gaugeCount() {
          if (this.selectedMap <= 0) {
            return 0;
          }
          const mapId = String(this.selectedWorld) + this.selectedMap;
          const map = this.maps["m" + mapId] || {};
          return Math.max(
            map.gaugeNum || 0,
            (KC3Meta.gauge(mapId) || []).length,
            Object.keys(KC3Meta.eventGauge(mapId) || {}).length,
            this.maxGauge
          );
        },
      },
      created() {
        // Ledger tooltip per sortie id, kept across list reloads; not reactive
        this.ledgerTips = new Map();
        ConfigManager.load();
        this.itemsPerPage = Number(ConfigManager.sr_items_per_page) || KC3Strategy2.constants.PAGE_SIZE_DEFAULT;
        this.maps = localStorage.getObject("maps") || {};
        this.worlds = Utils.eventWorlds(this.maps);
        const selection = Utils.applyRouteParams(
          KC3Strategy2.utils.parseRoute().params,
          this.mode,
          this.settings,
          this.worlds
        );
        // The saved phase belongs to the saved map: drop it when the route picks another one
        const saved = this.settings[this.settingsKey];
        if (selection.world !== saved.world || selection.map !== saved.map) {
          saved.gauge = 0;
        }
        this.selectedWorld = selection.world;
        this.selectedMap = selection.map;
        this.page = selection.page;
        this.rememberSelection();
      },
      mounted() {
        // Styled tooltips like the classic sortie list, made on first hover
        KC3Strategy2.utils.lazyTooltips(this.$el);
        this.ledgerLimiter = KC3QueueManager.newTooltipLimiter(Constants.LEDGER_LIMIT);
        this.ledgerPending = [];
        this.cancelLoad = KC3Strategy2.utils.afterPaint(() => this.loadList());
      },
      beforeUnmount() {
        if (this.cancelLoad) {
          this.cancelLoad();
          this.cancelLoad = null;
        }
        if (this.ledgerLimiter) {
          KC3QueueManager.cancelTooltips(this.ledgerLimiter);
          this.ledgerLimiter = null;
        }
      },
      methods: {
        /**
         * Queue a ledger load. Loads asked in the same tick go to the limiter in page order:
         * Vue mounts a replaced keyed list from the last entry up.
         * @param {Element} el - the sortie map label
         * @param {Function} run - the load
         */
        queueLedger(el, run) {
          this.ledgerPending.push({ el, run });
          if (this.ledgerPending.length > 1) {
            return;
          }
          Promise.resolve().then(() => {
            const pending = this.ledgerPending.splice(0);
            if (!this.ledgerLimiter) {
              return;
            }
            pending
              .sort((a, b) => (a.el.compareDocumentPosition(b.el) & window.Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
              .forEach((item) => this.ledgerLimiter.schedule(item.run));
          });
        },
        saveSettings() {
          localStorage.setObject(Constants.STORAGE_KEY, this.settings);
        },
        loadList() {
          this.maps = localStorage.getObject("maps") || {};
          this.worlds = Utils.eventWorlds(this.maps);
          this.loadCount();
        },
        filter() {
          return (sortie) => Utils.filterSortie(sortie, this.settings, this.mode);
        },
        rememberSelection() {
          const saved = this.settings[this.settingsKey];
          saved.world = this.selectedWorld;
          saved.map = this.selectedMap;
          this.saveSettings();
        },
        loadCount() {
          const request = this.enterCount + 1;
          this.enterCount = request;
          this.loading = true;
          const filter = this.filter();
          let maxGauge = 0;
          let query;
          if (this.selectedWorld === 0) {
            query = KC3Database.count_normal_sorties(filter);
          } else if (this.selectedMap === 0) {
            query = KC3Database.count_world(this.selectedWorld, filter);
          } else {
            // The count reads every run of the map anyway: note the max gauge on the way (no extra query)
            query = KC3Database.count_map(this.selectedWorld, this.selectedMap, (sortie) => {
              maxGauge = Math.max(maxGauge, Utils.sortieGauge(sortie, this.mode));
              return filter(sortie);
            });
          }
          query.then((count) => {
            if (request !== this.enterCount) {
              return;
            }
            this.maxGauge = maxGauge;
            this.totalCount = count;
            if (this.totalPages === 0) {
              this.sorties = [];
              this.page = 1;
              this.loading = false;
              this.syncRoute();
              return;
            }
            this.loadPage(Utils.normalizePage(this.page, this.totalPages));
          });
        },
        loadPage(page) {
          const request = this.enterCount + 1;
          this.enterCount = request;
          this.loading = true;
          this.page = Utils.normalizePage(page, this.totalPages);
          const filter = this.filter();
          let query;
          if (this.selectedWorld === 0) {
            query = KC3Database.get_normal_sorties(filter, this.page, this.itemsPerPage);
          } else if (this.selectedMap === 0) {
            query = KC3Database.get_world(
              this.selectedWorld,
              filter,
              this.page,
              this.itemsPerPage
            );
          } else {
            query = KC3Database.get_map(
              this.selectedWorld,
              this.selectedMap,
              filter,
              this.page,
              this.itemsPerPage
            );
          }
          return query.then((list) => {
            if (request !== this.enterCount) {
              return;
            }
            // Drop the loads still waiting for the old entries
            if (this.ledgerLimiter) {
              KC3QueueManager.cancelTooltips(this.ledgerLimiter);
              this.ledgerLimiter = KC3QueueManager.newTooltipLimiter(Constants.LEDGER_LIMIT);
            }
            this.sorties = Object.keys(list).map((key) => Vue.markRaw(list[key]));
            this.listKey += 1;
            this.loading = false;
            this.syncRoute();
          });
        },
        syncRoute() {
          const params = {};
          if (this.selectedWorld > 0) {
            params.world = this.selectedWorld;
          }
          if (this.selectedMap > 0) {
            params.map = this.selectedMap;
          }
          if (this.page > 1) {
            params.p = this.page;
          }
          const url = new URL(window.location.href);
          url.search = "";
          url.hash = KC3Strategy2.utils.hashRoute(this.mode, params);
          window.history.replaceState(null, "", url.href);
        },
        setPage(page) {
          this.loadPage(page);
        },
        setItemsPerPage(size) {
          this.itemsPerPage = Number(size) || KC3Strategy2.constants.PAGE_SIZE_DEFAULT;
          this.page = 1;
          ConfigManager.load();
          ConfigManager.sr_items_per_page = this.itemsPerPage;
          ConfigManager.save();
          this.loadCount();
        },
        onToggle({ key, value }) {
          this.settings[key] = value;
          if (key === "evalShipState") {
            ConfigManager.load();
            ConfigManager.sr_show_new_shipstate = value;
            ConfigManager.save();
          }
          this.saveSettings();
          if (key === "loadLedger" && !value) {
            return;
          }
          this.loadCount();
        },
        onClearMode(value) {
          this.settings.clearMode = value;
          this.saveSettings();
          this.loadCount();
        },
        /**
         * Keep only the runs on one gauge phase.
         * @param {number} gaugeNum - 0 = all
         */
        onGauge(gaugeNum) {
          this.settings[this.settingsKey].gauge = gaugeNum;
          this.page = 1;
          this.saveSettings();
          this.loadCount();
        },

        onWorld(world) {
          this.selectedWorld = Number(world) || 0;
          this.selectedMap = 0;
          this.settings[this.settingsKey].gauge = 0;
          this.page = 1;
          this.rememberSelection();
          this.loadCount();
        },
        onMap(map) {
          this.selectedMap = Number(map) || 0;
          this.settings[this.settingsKey].gauge = 0;
          this.page = 1;
          this.rememberSelection();
          this.loadCount();
        },
        onBatchToggle({ target, active }) {
          this.batch[target] = active;
        },
        onViewFleet({ sortieId, newTab }) {
          const params = {
            view: "history",
            id: sortieId,
          };
          if (newTab) {
            KC3Strategy2.utils.openPage("fleet", params);
            return;
          }
          window.location.hash = KC3Strategy2.utils.hashRoute("fleet", params);
        },
        onOpenShip(masterId) {
          KC3Strategy2.utils.gotoPage("mstship", { id: masterId });
        },
        onOpenGear(gearId) {
          KC3Strategy2.utils.gotoPage("mstgear", { id: gearId });
        },
        onReplay({ sortieId, event }) {
          KC3Strategy2.sortieReplay.exportBattleImg(sortieId, event, this.maps);
        },
        onExport({ kind, sortieId }) {
          if (kind === "imagebuilder") {
            KC3ImageBuilder.exportSortie(sortieId);
          } else if (kind === "kccalc") {
            KC3ImageBuilder.exportSortie(sortieId, "kcweb", "aircalc", true);
          } else if (kind === "jervis") {
            KC3ImageBuilder.exportSortie(sortieId, "jervis", "fleethub", true);
          }
        },
      },
    }
  );
})();
