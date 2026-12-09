(() => {
  "use strict";
  /* global KC3Strategy2, KC3Meta, KC3Database */

  const Constants = KC3Strategy2.ledgerConstants;
  const Utils = KC3Strategy2.ledgerUtils;
  const DATE_FORMAT = "yyyy-mm-dd'T'HH:00:00";

  /**
   * Read a datetime-local string as UTC, like the classic `valueAsNumber`.
   * The ledger hour math adds the timezone offset itself.
   * @param {string} text - Wall-clock date text.
   * @returns {number} Milliseconds, or NaN.
   */
  const inputMs = (text) => Date.parse(text + "Z");

  const findDuration = (duration) => Constants.DURATIONS.find((entry) => entry.duration === duration)
    || Constants.DURATIONS[0];
  const findSortieFilter = (filter) => Constants.SORTIE_FILTERS.find((entry) => entry.value === filter)
    || Constants.SORTIE_FILTERS[0];

  /**
   * Read the saved selection. A bad field is `undefined`, so its default stays.
   * @returns {?{durationIndex: (number|undefined), rate: (number|undefined), scope: (boolean|undefined), filters: (number|undefined)}}
   */
  const readSettings = () => {
    let saved;
    try {
      saved = localStorage.getObject(Constants.SETTINGS_KEY);
    } catch (error) {
      return null;
    }
    if (!saved || typeof saved !== "object") {
      return null;
    }
    const isInteger = (value) => typeof value === "number" && Number.isInteger(value);
    return {
      durationIndex: isInteger(saved.duration) && Constants.DURATIONS[saved.duration]
        ? saved.duration
        : undefined,
      rate: typeof saved.rate === "number" && isFinite(saved.rate) ? saved.rate : undefined,
      scope: typeof saved.scope === "boolean" ? saved.scope : undefined,
      filters: isInteger(saved.filters) ? saved.filters : undefined,
    };
  };

  KC3Strategy2.components.Ledger = KC3Strategy2.loadComponent(
    "components/ledger/ledger.html",
    {
      data() {
        return {
          helpVisible: false,
          loading: true,
          // Time range
          duration: 1,
          scope: true,
          rate: 1,
          durationOptions: Constants.DURATIONS.map((option) => Object.assign({ visible: false }, option)),
          // Sortie grouping
          sortieFilter: 0,
          sortieWorld: 0,
          sortieMap: 0,
          sortiePeriod: "0",
          mapClearState: "",
          worldClearState: "",
          // Data filters
          filters: {},
          // Options
          worlds: [],
          eventPeriods: Constants.EVENT_PERIODS,
          eoPeriods: [],
          // Dates
          boundsLoaded: false,
          boundMinText: null,
          boundMaxText: null,
          dateSource: "",
          dateMaximum: "",
          // Results
          header: "",
          rows: [],
        };
      },
      computed: {
        icons() {
          return Constants.ICONS;
        },
        sortieFilters() {
          return Constants.SORTIE_FILTERS;
        },
        dbKinds() {
          // "overall" (DATA_TYPES[2]) is the summary row, not a filter, as in classic
          return Constants.DATA_TYPES[0];
        },
        msKinds() {
          return Constants.DATA_TYPES[1];
        },
        durationInfo() {
          return findDuration(this.duration);
        },
        rateMax() {
          switch (this.duration) {
            case 1:
              return 364;
            case 2:
              return 52;
            case 4:
              return 11;
            case 8:
              return 1;
            default:
              return 364;
          }
        },
        showDateGroup() {
          return this.duration !== 0;
        },
        showSortieGroup() {
          return this.duration === 0;
        },
        sortieGroupClasses() {
          return [
            findSortieFilter(Number(this.sortieFilter)).groupClass,
            this.mapClearState,
            this.worldClearState,
          ];
        },
        selectedWorldOption() {
          return this.worlds.find((world) => String(world.value) === String(this.sortieWorld))
            || {
              length: 0,
              clear: 0,
              max: 0,
              allClear: false,
            };
        },
        mapNumbers() {
          const limit = Math.min(this.selectedWorldOption.length, this.selectedWorldOption.max);
          const numbers = [];
          for (let index = 0; index <= limit; index++) {
            numbers.push({
              value: index,
              label: index || "All",
              clear: index <= this.selectedWorldOption.clear,
            });
          }
          return numbers;
        },
        mapIsClear() {
          return Number(this.sortieMap) <= this.selectedWorldOption.clear;
        },
        sortieWorldDisabled() {
          return this.loading || !this.sortieFilter;
        },
        sortieMapDisabled() {
          return this.loading || !this.sortieWorld;
        },
        periodDisabled() {
          return this.loading || this.sortieFilter <= 1;
        },
      },
      created() {
        this.internal = Utils.createState();
        this.mountToken = {};
      },
      mounted() {
        const maps = localStorage.getObject("maps");
        if (typeof maps === "undefined" || maps === null) {
          this.loading = false;
          return;
        }
        const state = this.internal;
        Utils.buildMapCaches(maps, state);
        this.worlds = Utils.buildWorldOptions(state, maps);
        this.filters = Object.assign({}, state.filters);
        this.restoreSettings();
        this.loadInitialData();
      },
      beforeUnmount() {
        this.mountToken = null;
      },
      methods: {
        properCase(kind) {
          return Utils.properCase(kind);
        },
        toggleHelp() {
          this.helpVisible = !this.helpVisible;
        },
        /** Apply the saved selection. The dates always start at the current hour. */
        restoreSettings() {
          const saved = readSettings();
          if (!saved) {
            return;
          }
          if (saved.filters !== undefined) {
            this.filters = Utils.maskToFilters(saved.filters);
          }
          if (saved.scope !== undefined) {
            this.scope = saved.scope;
          }
          if (saved.durationIndex !== undefined) {
            this.duration = Constants.DURATIONS[saved.durationIndex].duration;
          }
          if (saved.rate !== undefined) {
            this.rate = Math.floor(saved.rate);
          }
          this.clampRate();
        },
        /** Keep the length inside 1..rateMax of the current range. */
        clampRate() {
          this.rate = Math.min(this.rateMax, Math.max(1, this.rate));
        },
        /** Save the selection, without the dates and the sortie group. */
        saveSettings() {
          localStorage.setObject(Constants.SETTINGS_KEY, {
            duration: Constants.DURATIONS.indexOf(findDuration(this.duration)),
            rate: this.rate,
            scope: this.scope,
            filters: Utils.filtersToMask(this.filters),
          });
        },
        /**
         * Load the sortie map ranges once, on first use. They read every full
         * sortie record (seconds on a large history), and only the sortie
         * filters need them.
         * @returns {Promise}
         */
        loadSortieMaps() {
          this.sortieMapsPromise = this.sortieMapsPromise || new Promise((resolve) => {
            KC3Database.get_sortie_maps([0, Infinity], (newBuffer) => {
              Utils.createSortieRanges(newBuffer, this.internal);
              resolve();
            });
          });
          return this.sortieMapsPromise;
        },
        /** Load the ledger time bound, then refresh. */
        loadInitialData() {
          const boundPromise = new Promise((resolve) => {
            KC3Database.get_lodger_bound((furthestBound) => {
              const maximumLookout = Date.now();
              const validBound = [furthestBound].filter((data) => (
                typeof data === "number" || (typeof data === "object" && data instanceof Number && Number(data))
              ) && isFinite(data) && !isNaN(data));
              const minDate = validBound.length ? new Date(validBound[0]) : new Date();
              const totalDays = Math.hrdInt("floor", (maximumLookout - minDate) / 86.4, 6, 1);
              this.durationOptions = Constants.DURATIONS.map((option) => Object.assign({
                visible: totalDays >= option.requiredDays,
              }, option));
              // A saved range can be hidden when the history is too short
              const current = this.durationOptions.find((option) => option.duration === this.duration);
              if (!current || !current.visible) {
                this.duration = 1;
                this.clampRate();
              }

              // Configure EO period options from the oldest ledger hour
              const dr = [
                minDate,
                maximumLookout,
              ].map((date) => new Date(Math.qckInt("floor", date / 3.6, 6) * 3.6));
              const eoPeriods = [{
                value: "0",
                label: "All EO",
              }];
              while (dr[0] < dr[1]) {
                const label = dr[0].format("mmmm yyyy");
                eoPeriods.push({
                  value: Math.hrdInt("floor", Date.parse(label) / 3.6, 6, 1) - (new Date()).getTimezoneOffset() / 60,
                  label,
                });
                dr[0].shiftMonth(0, true);
              }
              this.eoPeriods = eoPeriods;
              this.boundMinText = minDate.format(DATE_FORMAT);
              this.boundMaxText = dateFormat(maximumLookout, DATE_FORMAT);
              this.dateSource = dateFormat(maximumLookout, DATE_FORMAT);
              this.boundsLoaded = true;
              this.updateDateMaximum();
              resolve();
            });
          });
          boundPromise.then(() => {
            if (!this.mountToken) {
              return;
            }
            this.refresh();
          });
        },
        /** Copy the UI values into the plain state object. */
        syncState() {
          const state = this.internal;
          state.timeRange = {
            duration: this.duration,
            scope: this.scope,
            rate: this.rate,
          };
          state.sortie.filter = Number(this.sortieFilter) || 0;
          state.sortie.world = Number(this.sortieWorld) || 0;
          state.sortie.map = Number(this.sortieMap) || 0;
          state.sortie.period = Number(this.sortiePeriod) || 0;
          Object.keys(this.filters).forEach((kind) => {
            state.filters[kind] = this.filters[kind];
          });
        },
        dateSourceMs() {
          if (!this.dateSource) {
            return null;
          }
          const value = inputMs(this.dateSource);
          return isNaN(value) ? null : value;
        },
        /** Recompute the read-only "travel back limit" date. */
        updateDateMaximum() {
          const sourceMs = this.dateSourceMs();
          if (sourceMs === null) {
            this.dateMaximum = "";
            return;
          }
          const maximum = Utils.calculateMaximumBacklookup({
            duration: this.duration,
            scope: this.scope,
            rate: this.rate,
          }, sourceMs);
          this.dateMaximum = maximum.format(DATE_FORMAT, true);
        },
        /**
         * Window requested by the date inputs, in Unix hours.
         * @returns {Array} `[older, newer]`.
         */
        computeLookupBound() {
          const sourceMs = this.dateSourceMs();
          let lower = this.dateMaximum ? inputMs(this.dateMaximum) : sourceMs;
          let upper = sourceMs;
          switch (true) {
            case !this.duration:
              lower = -Infinity;
              upper = +Infinity;
              break;
            case !this.scope: {
              const duration = findDuration(this.duration);
              const args = [this.rate];
              const next = new Date(lower);
              if (this.duration & 2) {
                args.unshift(null, 1);
              }
              upper = next[["shift", duration.key].join("")].apply(next, args).getTime() - 1;
              break;
            }
            default:
              break;
          }
          const GMT = (new Date()).getTimezoneOffset() * 60000;
          // Convert Unix timestamp into Unix hour
          return [
            lower,
            upper,
          ].map((value) => Math.hrdInt("floor", (value + GMT) / 3.6, 6, 1));
        },
        /** Fetch the visible ledger window when needed, then render. */
        refresh() {
          const state = this.internal;
          this.syncState();
          // Same conditions as the sortie checks in Utils.refreshCurrentBuffer
          const needsSortieMaps = (!state.timeRange.duration && Number(state.sortie.filter))
            || (state.sortie.filter == 3 && state.sortie.world);
          if (needsSortieMaps && !this.sortieMapsLoaded) {
            const token = this.mountToken;
            this.loading = true;
            this.loadSortieMaps().then(() => {
              if (token !== this.mountToken) {
                return;
              }
              this.sortieMapsLoaded = true;
              this.refresh();
            });
            return;
          }
          state.lookupBound = this.computeLookupBound();
          const requestedBound = state.lookupBound.slice();

          const render = () => {
            const dupeBuffer = state.totalBuffer.slice();
            const oldCompare = state.lookupBound.slice();
            const rangeCache = Range.apply(null, oldCompare);
            for (const index in state.lookupBound) {
              dupeBuffer.reverse();
              state.lookupBound[index] = (dupeBuffer.find((buffer) => rangeCache.inside(buffer.hour))
                || { hour: state.lookupBound[index] }).hour;
            }
            Utils.refreshCurrentBuffer(state);
            this.showList();
            this.loading = false;
          };

          if (
            state.fetchedHour
            && requestedBound[0] >= state.fetchedHour[0]
            && requestedBound[1] <= state.fetchedHour[1]
          ) {
            render();
            return;
          }

          this.loading = true;
          state.fetchedHour = requestedBound.slice();
          const token = this.mountToken;
          KC3Database.get_lodger_data(
            Range(0, Infinity, 0, 1),
            (newBuffer) => {
              if (token !== this.mountToken) {
                return;
              }
              try {
                Utils.loadLedgerBuffer(newBuffer, state);
                render();
              } catch (error) {
                state.fetchedHour = null;
                this.loading = false;
                console.error("Processing ledger data", error);
              }
            },
            (error) => {
              if (token !== this.mountToken) {
                return;
              }
              state.fetchedHour = null;
              this.loading = false;
              console.error("Fetching ledger data", error);
            },
            (isFinite(requestedBound[0]) && isFinite(requestedBound[1])) ? requestedBound : null
          );
        },
        /** Recompute only the in-memory rows, without another database read. */
        showList() {
          const result = Utils.refreshList(this.internal);
          this.header = result.header;
          this.rows = result.rows;
        },
        /** Rebuild rows after a data-type checkbox change. */
        refreshLocal() {
          this.syncState();
          Utils.refreshCurrentBuffer(this.internal);
          this.showList();
        },
        setFilter(kind, event) {
          this.filters[kind] = event.target.checked;
          this.saveSettings();
          this.refreshLocal();
        },
        resetSortieFilter() {
          this.sortieFilter = 0;
          this.sortieWorld = 0;
          this.sortieMap = 0;
          this.sortiePeriod = "0";
          this.mapClearState = "";
          this.worldClearState = "";
        },
        setDuration(value) {
          this.duration = value;
          if (value) {
            this.resetSortieFilter();
          }
          this.clampRate();
          this.saveSettings();
          this.updateDateMaximum();
          this.refresh();
        },
        setScope(value) {
          this.scope = value;
          this.saveSettings();
          this.updateDateMaximum();
          this.refresh();
        },
        onRateInput(event) {
          const value = Number(event.target.value);
          if (!isFinite(value) || value < 1) {
            event.target.value = this.rate;
            return;
          }
          this.rate = value;
          this.updateDateMaximum();
        },
        onRateChange(event) {
          const value = Number(event.target.value);
          this.rate = Math.min(this.rateMax, Math.max(1, isFinite(value) ? value : this.rate));
          event.target.value = this.rate;
          this.saveSettings();
          this.updateDateMaximum();
        },
        onDateSourceChange(event) {
          this.dateSource = event.target.value;
          this.updateDateMaximum();
        },
        setSortieFilter(value) {
          this.sortieFilter = value;
          this.sortieWorld = 0;
          this.sortieMap = 0;
          this.sortiePeriod = "0";
          this.mapClearState = "";
          this.worldClearState = "";
          this.refresh();
        },
        setSortieWorld(event) {
          this.sortieWorld = Number(event.target.value) || 0;
          this.sortieMap = 0;
          this.sortiePeriod = "0";
          this.mapClearState = "";
          this.worldClearState = this.selectedWorldOption.allClear ? "acok" : "acng";
          this.refresh();
        },
        setSortieMap(event) {
          this.sortieMap = Number(event.target.value) || 0;
          this.sortiePeriod = "0";
          this.mapClearState = this.mapIsClear ? "crok" : "crng";
          this.refresh();
        },
        setSortiePeriod(event) {
          this.sortiePeriod = event.target.value;
        },
        /** Step the base date by one time scale. */
        navigate(step) {
          const sourceMs = this.dateSourceMs();
          if (sourceMs === null) {
            return;
          }
          let nextStep;
          if (this.scope) {
            nextStep = sourceMs + step * 3600 * 1000;
          } else {
            const duration = findDuration(this.duration);
            const current = new Date(sourceMs);
            const args = [step, false, null];
            if (duration.key === "Week") {
              args.unshift("Sunday", 0);
            }
            current[["shift", duration.key].join("")].apply(current, args);
            nextStep = current.shiftDate(0, 1, { Hours: -1 }).getTime();
          }
          nextStep = Math.max(
            inputMs(this.boundMinText),
            Math.min(inputMs(this.boundMaxText), nextStep)
          );
          const newValue = dateFormat(nextStep, DATE_FORMAT, true);
          if (newValue !== this.dateSource) {
            this.dateSource = newValue;
            this.updateDateMaximum();
            this.refresh();
          }
        },
      },
    }
  );
})();
