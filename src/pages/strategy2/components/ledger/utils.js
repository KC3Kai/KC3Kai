var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.ledgerUtils = (() => {
  "use strict";
  /* global KC3Meta, KC3Translation */

  const Constants = KC3Strategy2.ledgerConstants;
  const { DATA_TYPES, DATA_SCALE, RATING } = Constants;

  // #region HELPERS

  /**
   * Format a number with locale separators.
   * @param {number} value
   * @returns {string}
   */
  const formatNumber = (value) => value.toLocaleString();

  /**
   * World option label, `01 : World 1` style.
   * @param {number|string} mapId
   * @returns {string}
   */
  const mapWorldDesc = (mapId) => [Number(mapId).toDigits(2), KC3Meta.worldToDesc(mapId)].join(": ");

  /**
   * Capitalize the first letter of a ledger kind for term lookup.
   * @param {string} value
   * @returns {string}
   */
  const properCase = (value) => value.slice(0, 1).toUpperCase() + value.slice(1).toLowerCase();

  // #endregion

  // #region SETTINGS

  /** Checkbox kinds in bitmask order. */
  const FILTER_KINDS = DATA_TYPES[0].concat(DATA_TYPES[1]);

  /**
   * Pack the data checkboxes into a bitmask: bit `i` is `FILTER_KINDS[i]`.
   * @param {Object<string, boolean>} filters
   * @returns {number}
   */
  const filtersToMask = (filters) => FILTER_KINDS.reduce(
    (mask, kind, index) => (filters[kind] ? mask | (1 << index) : mask),
    0
  );

  /**
   * Unpack a bitmask from `filtersToMask`.
   * @param {number} mask
   * @returns {Object<string, boolean>}
   */
  const maskToFilters = (mask) => FILTER_KINDS.reduce((filters, kind, index) => {
    filters[kind] = !!(mask & (1 << index));
    return filters;
  }, {});

  /**
   * The DURATIONS entry of a duration value, or the first one.
   * @param {number} duration
   * @returns {Object}
   */
  const findDuration = (duration) => Constants.DURATIONS.find((entry) => entry.duration === duration)
    || Constants.DURATIONS[0];

  /**
   * The SORTIE_FILTERS entry of a filter value, or the first one.
   * @param {number} filter
   * @returns {Object}
   */
  const findSortieFilter = (filter) => Constants.SORTIE_FILTERS.find((entry) => entry.value === filter)
    || Constants.SORTIE_FILTERS[0];

  // #endregion

  // #region SETTINGS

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

  /**
   * Save the selection, without the dates and the sortie group.
   * @param {{duration: number, rate: number, scope: boolean, filters: Object<string, boolean>}} selection
   */
  const saveSettings = ({ duration, rate, scope, filters }) => {
    localStorage.setObject(Constants.SETTINGS_KEY, {
      duration: Constants.DURATIONS.indexOf(findDuration(duration)),
      rate,
      scope,
      filters: filtersToMask(filters),
    });
  };

  // #endregion

  // #region STATE

  /**
   * Create the non-reactive ledger state for one page instance.
   * @returns {Object}
   */
  const createState = () => {
    const state = {
      timeRange: {
        duration: 1,
        scope: true,
        rate: 1,
      },
      sortie: {
        filter: 0,
        world: 0,
        map: 0,
        period: 0,
      },
      filters: {},
      dataBuffer: {},
      totalBuffer: [],
      flatBuffer: [],
      allBuffer: [],
      sortieBuffer: {},
      sortieRange: {},
      sortieCache: {},
      ledgerCache: {},
      mapBuffer: {},
      wholeSortieFilterCache: {},
      dataRating: 0,
      totals: null,
      overallTotals: null,
      fetchedHour: null,
      lookupBound: [
        -Infinity,
        Infinity,
      ],
    };
    FILTER_KINDS.forEach((kind) => {
      state.filters[kind] = true;
      state.dataBuffer[kind] = [];
    });
    // The summary row: no filter, and the last key so its row comes last
    state.dataBuffer.overall = [];
    return state;
  };

  // #endregion

  // #region RATING

  /**
   * One ledger row: a material change at an hour.
   */
  class LedgerBuffer {
    /**
     * @param {number} id - source record id (sortie id, quest id, ...).
     * @param {number} hour - Unix hour of the record.
     * @param {Array} matr - eight material values.
     * @param {string} kind - ledger kind (sortie, pvp, ...).
     * @param {number} mult - rating multiplier for the kind.
     * @param {string} [optional] - numeric suffix from the stored type.
     */
    constructor(id, hour, matr, kind, mult, optional) {
      this.id = id;
      this.hour = hour;
      this.matr = (matr || []).map((value) => parseInt(value, 10) || 0);
      this.kind = kind;
      this.mult = Math.max(0, (!parseFloat(mult) || isNaN(mult) || !isFinite(mult) || Math.sign(mult) < 0) ? 1 : mult);
      this.opt = optional;
    }

    /** Weighted material balance of this row, in [-1, 1]. */
    get bRating() {
      const halfRate = 1 / Math.log2(1 / RATING.halfScore);
      return this.matr.reduce((total, value, index) => total + Math.min(
        2,
        Math.pow(Math.abs(value * this.mult / RATING.resourcePeak(index)), halfRate)
      ) * Math.sign(value), 0) / 8;
    }

    /** Displayed rating of this row, around `RATING.offset`. */
    get rating() {
      return Math.min(Math.abs(this.bRating), 1) * Math.sign(this.bRating) * 1.25 * RATING.magnitude + RATING.offset;
    }
  }

  /**
   * Combined rating of a set of ledger rows over a number of days.
   * @param {number} daysIncluded
   * @param {Array} inputBufferList - LedgerBuffer rows.
   * @returns {number}
   */
  const calculateRating = (daysIncluded, inputBufferList) => {
    let days = 1;
    const bufferList = Array.prototype.slice.apply(inputBufferList);
    if (typeof daysIncluded === "number") {
      days = Math.max(1, daysIncluded);
    }
    // Check emptiness
    if (!bufferList.length) {
      return 5;
    }
    const dcCoef = RATING.dayScaleCoef(days);
    const dataSum = bufferList
      .map((bufferData) => bufferData.matr.map((resource) => resource * bufferData.mult))
      .reduce((previous, current) => previous.map(
        (material, index) => material + current[index] / dcCoef
      ), [
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
      ]);
    const dataAvg = bufferList.map((bufferData) => bufferData.bRating);
    let aRating = dataAvg.reduce((average, value, number) => (average * number + value) / (number + 1), 0);
    const sRatio = Math.pow(dcCoef, -0.4);
    aRating = aRating * (1 - sRatio) + new LedgerBuffer(null, null, dataSum, "overall").bRating * sRatio;
    const dRating = dataAvg.length > 1 ? Math.stdev(dataAvg) : 0;
    const pRatio = Math.pow(Math.max(0, 1 - Math.abs(aRating)), 1.5) * Math.sign(aRating);
    const bResult = { bRating: aRating + dRating * pRatio };
    return Math.min(Math.abs(bResult.bRating), 1) * Math.sign(bResult.bRating) * 1.25 * RATING.magnitude + RATING.offset;
  };

  /**
   * Rating of a material sum, for the combined rating calculation.
   * @param {Array} matr - eight material values.
   * @returns {number} weighted balance in [-1, 1].
   */
  const bRatingFromMaterials = (matr) => {
    const halfRate = 1 / Math.log2(1 / RATING.halfScore);
    return matr.reduce((total, value, index) => total + Math.min(
      2,
      Math.pow(Math.abs(value / RATING.resourcePeak(index)), halfRate)
    ) * Math.sign(value), 0) / 8;
  };

  /**
   * Rating from pre-accumulated totals; same result as `calculateRating`
   * without keeping every row in a list.
   * @param {number} daysIncluded
   * @param {Object} totals - `{ count, bSum, bSq, weighted }`.
   * @returns {number}
   */
  const calculateRatingFromTotals = (daysIncluded, totals) => {
    let days = 1;
    if (typeof daysIncluded === "number") {
      days = Math.max(1, daysIncluded);
    }
    if (!totals.count) {
      return 5;
    }
    const dcCoef = RATING.dayScaleCoef(days);
    // `weighted` already holds the per-row scaled sum, like the classic reduce.
    const dataSum = totals.weighted.map((value) => parseInt(value, 10) || 0);
    const average = totals.bSum / totals.count;
    const variance = Math.max(0, (totals.bSq - totals.count * average * average) / (totals.count - 1));
    const dRating = totals.count > 1 ? Math.sqrt(variance) : 0;
    const sRatio = Math.pow(dcCoef, -0.4);
    const aRating = average * (1 - sRatio) + bRatingFromMaterials(dataSum) * sRatio;
    const pRatio = Math.pow(Math.max(0, 1 - Math.abs(aRating)), 1.5) * Math.sign(aRating);
    const bResult = aRating + dRating * pRatio;
    return Math.min(Math.abs(bResult), 1) * Math.sign(bResult) * 1.25 * RATING.magnitude + RATING.offset;
  };

  // #endregion

  // #region RANGE

  /**
   * Date a look-back window starts from, for the maximum date input.
   * @param {Object} timeRange - `{ duration, scope, rate }`.
   * @param {number} givenDate - ms of the selected base date.
   * @returns {Date|Object} date with `format()`; an empty formatter for whole time.
   */
  const calculateMaximumBacklookup = (timeRange, givenDate) => {
    let targetDate = new Date(givenDate);
    const durationData = Constants.DURATIONS.find((entry) => entry.duration === timeRange.duration);
    const durationKey = durationData ? durationData.key : "Date";
    const rangeCoef = 1;
    const range = {
      duration: timeRange.duration,
      scope: timeRange.scope,
      rate: timeRange.rate,
    };
    if (range.duration) {
      const args = [
        -range.rate * rangeCoef,
        !range.scope,
        null,
      ];
      if (durationKey === "Week") {
        args.unshift(!range.scope ? "Sunday" : undefined, -1, args.shift() + !range.scope);
      }
      targetDate[["shift", durationKey].join("")].apply(targetDate, args);
    } else {
      targetDate = {
        format() {
          return "";
        },
      };
    }
    return targetDate;
  };

  /**
   * Length of the visible window in days.
   * @param {Object} state
   * @returns {number}
   */
  const lookupDays = (state) => {
    const result = (state.lookupBound[1] - state.lookupBound[0]) / 24;
    return isFinite(result) ? result : 1;
  };

  // #endregion

  // #region LOAD

  /**
   * Rebuild the in-memory buffers from a freshly fetched ledger window.
   * @param {Array} newBuffer - navaloverall rows.
   * @param {Object} state
   */
  const loadLedgerBuffer = (newBuffer, state) => {
    const newTotalBuffer = [];
    const kindIndex = {};
    Object.keys(state.dataBuffer).forEach((kind, index) => {
      kindIndex[kind] = index;
      state.dataBuffer[kind].splice(0);
    });

    for (const index in newBuffer) {
      const newData = newBuffer[index];
      const givenType = /([a-z]+)(\d*)/.exec(newData.type);
      if (typeof kindIndex[givenType[1]] !== "number") {
        continue;
      }
      newTotalBuffer.push(new LedgerBuffer(
        newData.id,
        newData.hour,
        newData.data,
        givenType[1],
        DATA_SCALE[kindIndex[givenType[1]]],
        givenType[2]
      ));
    }

    state.totalBuffer.splice(0);
    for (let count = newTotalBuffer.length; count > 0; count -= 1000) {
      state.totalBuffer.unshift.apply(state.totalBuffer, newTotalBuffer.slice(Math.max(0, count - 1000), count));
    }
    newTotalBuffer.forEach((item) => {
      state.dataBuffer[item.kind].push(item);
    });
  };

  // #endregion

  // #region SORTIE

  function SortieCacheWorld() {}
  function SortieCacheSpec() {}
  function LedgerCacheWorld() {}
  function LedgerCacheSpec() {}

  /**
   * Build the sortie and ledger range caches from `localStorage.maps`.
   * @param {Object} maps - `localStorage.maps`.
   * @param {Object} state
   */
  const buildMapCaches = (maps, state) => {
    state.mapBuffer = { 0: 0 };
    state.sortieCache = {};
    state.ledgerCache = {};

    Object.keys(maps)
      .map((mapKey) => /m(\d+)(\d)/.exec(mapKey))
      .filter((match) => match)
      .map((match) => match.slice(1))
      .sort((lhs, rhs) => Array.apply(null, lhs)
        .map((value, index) => Math.sign(lhs[index] - rhs[index]))
        .reduce((previous, current) => previous || current, 0))
      .forEach((mapData) => {
        const world = mapData[0];
        const mapnum = mapData[1];
        const mapInfo = maps[["m"].concat(mapData).join("")];
        state.mapBuffer[world] = Math.max(state.mapBuffer[world] || 1, mapnum);

        if (!mapInfo.stat) {
          return;
        }

        const worldData = (state.sortieCache[world] = Object.assign(new SortieCacheWorld(), state.sortieCache[world]));
        const mapDataCache = (worldData[mapnum] = new SortieCacheSpec());
        const ledgerWorld = (state.ledgerCache[world] = Object.assign(new LedgerCacheWorld(), state.ledgerCache[world]));
        const ledgerMap = (ledgerWorld[mapnum] = new LedgerCacheSpec());

        mapDataCache.clear = mapInfo.stat.onClear;
        worldData.clear = (typeof worldData.onClear === "undefined" ? true : worldData.clear) && mapInfo.stat.onClear;

        Object.defineProperties(mapDataCache, {
          sortieFirst: {
            get() {
              return Number((state.sortieRange[[world, mapnum].join("")] || [null]).slice(0).shift());
            },
          },
          sortieLast: {
            get() {
              return Number((state.sortieRange[[world, mapnum].join("")] || [null]).slice(-1).shift());
            },
          },
          ledgerFirst: {
            get() {
              return (state.dataBuffer.sortie.slice().reverse().find((entry) => Number(entry.opt).inside(
                this.sortieFirst,
                this.sortieLast
              )) || { id: null }).id;
            },
          },
          ledgerClear: {
            get() {
              return (state.dataBuffer.sortie.slice().reverse().find((entry) => this.clear == entry.opt) || { id: null }).id;
            },
          },
          ledgerLast: {
            get() {
              return (state.dataBuffer.sortie.slice().reverse().find(
                (entry) => this.sortieLast && (Number(entry.opt) >= this.sortieLast)
              ) || { id: null }).id;
            },
          },
          rangeSFCF: {
            get() {
              return Range(this.sortieFirst || 0, this.sortieClear || this.sortieLast || 0, 1, 1);
            },
          },
          rangeSCLX: {
            get() {
              return Range(this.sortieClear || this.sortieLast || 0, this.sortieLast || 0, 0, 1);
            },
          },
          rangeSFLF: {
            get() {
              return Range(this.sortieFirst || 0, this.sortieLast || 0, 0, 1);
            },
          },
        });
        Object.defineProperties(worldData, {
          sortieFirst: {
            get() {
              return this[1].sortieFirst;
            },
          },
          sortieLast: {
            get() {
              let nonEmptySortie = 0;
              try {
                while (this[++nonEmptySortie].sortieLast) {} // eslint-disable-line no-empty
              } catch (e) {} // eslint-disable-line no-empty
              try {
                return this[--nonEmptySortie].sortieLast;
              } catch (e) {
                return 0;
              }
            },
          },
          ledgerFirst: {
            get() {
              return this[1].ledgerFirst;
            },
          },
          ledgerClear: {
            get() {
              let nonClearLedger = 0;
              try {
                while (this[++nonClearLedger].ledgerClear) {} // eslint-disable-line no-empty
              } catch (e) {
                --nonClearLedger;
              }
              try {
                return this[nonClearLedger].ledgerClear;
              } catch (e) {
                return null;
              }
            },
          },
          ledgerLast: {
            get() {
              let nonEmptyLedger = 0;
              try {
                while (this[++nonEmptyLedger].ledgerLast) {} // eslint-disable-line no-empty
              } catch (e) {} // eslint-disable-line no-empty
              try {
                return this[--nonEmptyLedger].ledgerLast;
              } catch (e) {
                return null;
              }
            },
          },
          0: {
            get() {
              return this;
            },
          },
          rangeSFCF: {
            get() {
              return Range(this.sortieFirst || 0, this.sortieClear || this.sortieLast || 0, 1, 1);
            },
          },
          rangeSCLX: {
            get() {
              return Range(this.sortieClear || this.sortieLast || 0, this.sortieLast || 0, 0, 1);
            },
          },
          rangeSFLF: {
            get() {
              return Range(this.sortieFirst || 0, this.sortieLast || 0, 0, 1);
            },
          },
          rangeE: {
            value(type, mapnum) {
              switch (type) {
                case 1:
                  return this.rangeEFCF(mapnum);
                case -1:
                  return this.rangeECLX(mapnum);
                default:
                  return this.rangeEFLF(mapnum);
              }
            },
          },
          rangeEFCF: {
            value(mapnum) {
              return Range(this[mapnum].sortieFirst || 0, this.sortieClear || this.sortieLast || 0, 1, 1);
            },
          },
          rangeECLX: {
            value(mapnum) {
              return Range(this.sortieClear || this.sortieLast || 0, this.sortieLast || 0, 0, 1);
            },
          },
          rangeEFLF: {
            value(mapnum) {
              return Range(this[mapnum].sortieFirst || 0, this.sortieLast || 0, 0, 1);
            },
          },
          langeSFCF: {
            get() {
              return Range(this.ledgerFirst || 0, this.ledgerClear || this.ledgerLast || 0, 1, 1);
            },
          },
          langeSCLX: {
            get() {
              return Range(this.ledgerClear || this.ledgerLast || 0, this.ledgerLast || 0, 0, 1);
            },
          },
          langeSFLF: {
            get() {
              return Range(this.ledgerFirst || 0, this.ledgerLast || 0, 0, 1);
            },
          },
          langeE: {
            value(type, mapnum) {
              switch (type) {
                case 1:
                  return this.langeEFCF(mapnum);
                case -1:
                  return this.langeECLX(mapnum);
                default:
                  return this.langeEFLF(mapnum);
              }
            },
          },
          langeEFCF: {
            value(mapnum) {
              return Range(this[mapnum].ledgerFirst || 0, this.ledgerClear || this.ledgerLast || 0, 1, 1);
            },
          },
          langeECLX: {
            value() {
              return Range(this.ledgerClear || this.ledgerLast || 0, this.ledgerLast || 0, 0, 1);
            },
          },
          langeEFLF: {
            value(mapnum) {
              return Range(this[mapnum].ledgerFirst || 0, this.ledgerLast || 0, 0, 1);
            },
          },
        });

        Object.defineProperties(ledgerMap, {
          range: {
            value(type) {
              return Range.apply(null, [
                this.first,
                this.clear || this.last,
                this.last,
                0,
              ].filter((entry, index) => {
                switch (Number(type)) {
                  case 1:
                    return (index <= 1);
                  case 2:
                    return (index >= 1);
                  default:
                    return (index % 2 === 0);
                }
              }));
            },
          },
          inside: {
            value(first, second) {
              return Number(first) && Number(first).inside.apply(Number(first), this.range(second));
            },
          },
          first: {
            get() {
              return mapDataCache.ledgerFirst;
            },
          },
          clear: {
            get() {
              return mapDataCache.ledgerClear;
            },
          },
          last: {
            get() {
              return mapDataCache.ledgerLast;
            },
          },
        });
        Object.defineProperties(ledgerWorld, {
          0: {
            get() {
              return this;
            },
          },
          range: {
            value(type) {
              return Object.keys(this).reduce((result, key) => {
                result.push(this[key].range(type));
                return result;
              }, []);
            },
          },
          inside: {
            value(first, second) {
              return Object.keys(this).some((key) => this[key].inside(first, second));
            },
          },
          find: {
            value(first, second) {
              return Object.keys(this).find((key) => this[key].inside(first, second)) || null;
            },
          },
          first: {
            get() {
              return worldData.ledgerFirst;
            },
          },
          clear: {
            get() {
              return worldData.ledgerClear;
            },
          },
          last: {
            get() {
              return worldData.ledgerLast;
            },
          },
        });
      });
  };

  /**
   * Fill `sortieRange` from `get_sortie_maps` output and add per-world getters.
   * @param {Object} newBuffer - map of sortie id to `[world, mapnum, time]`.
   * @param {Object} state
   * @returns {number} number of newly buffered sorties.
   */
  const createSortieRanges = (newBuffer, state) => {
    const newLength = newBuffer.length || 0;
    Object.assign(state.sortieBuffer, newBuffer);
    Object.keys(state.sortieRange).forEach((key) => {
      (state.sortieRange[key] = state.sortieRange[key] || []).splice(0);
    });
    Object.keys(state.sortieBuffer).forEach((sortieId) => {
      const sortieData = state.sortieBuffer[sortieId];
      const sortieKey = [sortieData[0], sortieData[1]].join("");
      const sortieArray = (state.sortieRange[sortieKey] = state.sortieRange[sortieKey] || []);
      sortieArray.push(sortieId);
    });
    Object.keys(state.sortieRange).forEach((key) => {
      const world = /(\d+)(\d)/.exec(key)[1];
      if (!state.sortieRange[world + "0"]) {
        Object.defineProperty(state.sortieRange, world + "0", {
          get: (() => {
            const cache = {
              length: [],
              data: [],
            };
            const getLength = () => {
              let count = 0;
              for (const otherKey in state.sortieRange) {
                count += /(\d+)(\d)/.exec(otherKey)[1] == world;
              }
              return count;
            };
            const getWhole = () => {
              if (
                cache.length.length == getLength()
                && cache.length.every((itemLength, index) => itemLength == state.sortieRange[world + (index + 1)].length)
              ) {
                // Cache is current
              } else {
                cache.length.splice(0);
                cache.data.splice(0);
                for (const otherKey in state.sortieRange) {
                  const match = /(\d+)(\d)/.exec(otherKey);
                  const mapIndex = match[2] - 1;
                  if (match[1] == world) {
                    cache.length[mapIndex] = [].push.apply(cache.data, state.sortieRange[otherKey]);
                  }
                }
              }
              return cache.data;
            };
            getWhole.cache = cache;
            return getWhole;
          })(),
        });
      }
    });
    return newLength;
  };

  /**
   * Check one ledger entry against the selected sortie grouping period.
   * Port of the classic event-range logic.
   */
  const filterEventRange = (state, data, ledgerType) => {
    const sortie = state.sortie;
    const ledgerTypes = state.ledgerCache;
    const emptyLedger = [
      "first",
      "clear",
      "last",
    ].reduce((result, key) => {
      result[key] = NaN;
      return result;
    }, {});
    const absType = parseInt(Math.abs(ledgerType), 10);
    const worldFilter = {
      w: sortie.world,
      m: sortie.map,
    };
    const worlds = worldFilter.w ? [worldFilter.w] : Object.keys(ledgerTypes);
    let result = false;

    while (!result && worlds.length) {
      const world = worlds.shift();
      const worldLedger = ledgerTypes[world] || emptyLedger;
      const clearRange = [
        0,
        Infinity,
        Infinity,
        0,
      ];
      const led = {
        first: worldLedger.first || clearRange[0],
        clear: worldLedger.clear || clearRange[1],
        last: worldLedger.last || clearRange[2],
      };
      if (data.id < led.first || data.id > led.last) {
        continue;
      }
      let current = false;
      switch (absType % 3) {
        case 1: {
          const maps = (worldFilter.w && worldFilter.m) ? [worldFilter.m] : Object.keys(worldLedger);
          while (!current && maps.length) {
            const mapnum = maps.shift();
            const cacheKey = [data.id, sortie.filter, world, mapnum, sortie.period].map(Number).join("-");
            if (typeof state.wholeSortieFilterCache[cacheKey] === "boolean") {
              current = current || state.wholeSortieFilterCache[cacheKey];
              continue;
            }
            const mapLedger = worldLedger[mapnum];
            const range = [
              mapLedger.first || clearRange[0],
              mapLedger.clear || mapLedger.last || clearRange[1],
              mapLedger.last || clearRange[2],
            ];
            let insideRange;
            switch (Math.sign(ledgerType)) {
              case 1:
                insideRange = Number(data.id).inside(range[0], range[1]);
                break;
              case -1:
                insideRange = Number(data.id).inside(range[1], range[2]);
                break;
              default:
                insideRange = Number(data.id).inside(range[0], range[2]);
                break;
            }
            state.wholeSortieFilterCache[cacheKey] = insideRange;
            current = current || insideRange;
          }
          break;
        }
        case 2: {
          const cacheKey = [data.id, sortie.filter, world, Number(worldFilter.m), sortie.period].map(Number).join("-");
          if (typeof state.wholeSortieFilterCache[cacheKey] === "boolean") {
            current = current || state.wholeSortieFilterCache[cacheKey];
            break;
          }
          const mapLedger = worldLedger[worldFilter.m];
          const range = [
            mapLedger.first || clearRange[0],
            worldLedger.clear || worldLedger.last || clearRange[1],
            worldLedger.last || clearRange[2],
          ];
          let insideRange;
          switch (Math.sign(ledgerType)) {
            case 1:
              insideRange = Number(data.id).inside(range[0], range[1]);
              break;
            case -1:
              insideRange = Number(data.id).inside(range[1], range[2]);
              break;
            default:
              insideRange = Number(data.id).inside(range[0], range[2]);
              break;
          }
          state.wholeSortieFilterCache[cacheKey] = insideRange;
          current = current || insideRange;
          break;
        }
        default: {
          const cacheKey = [data.id, sortie.filter, world, Number(worldFilter.m), sortie.period].map(Number).join("-");
          if (typeof state.wholeSortieFilterCache[cacheKey] === "boolean") {
            current = current || state.wholeSortieFilterCache[cacheKey];
            break;
          }
          const sortieIds = state.sortieRange[world + worldFilter.m];
          let insideRange = false;
          if (sortieIds) {
            // Classic passes the range end as `this` to the callback, so the
            // ordering comparisons exclude every entry for signed periods.
            // Keep that outcome: only period 0 matches by sortie id.
            if (Math.sign(ledgerType) === 0) {
              insideRange = sortieIds.indexOf(data.opt) >= 0;
            }
          }
          state.wholeSortieFilterCache[cacheKey] = insideRange;
          current = current || insideRange;
          break;
        }
      }
      result = result || current;
    }
    return result;
  };

  /**
   * Filter one ledger entry by the current sortie grouping settings.
   * @returns {boolean} whether the entry passes.
   */
  const wholeSortieFilter = (state, kind, data) => {
    if (state.timeRange.duration) {
      return true;
    }
    const sortie = state.sortie;
    const cacheKey = [
      data.id,
      sortie.filter,
      sortie.world,
      sortie.map,
      sortie.period,
    ].map(Number).join("-");
    if (typeof state.wholeSortieFilterCache[cacheKey] === "boolean") {
      return state.wholeSortieFilterCache[cacheKey];
    }

    let result;
    try {
      const sortieData = kind === "sortie" ? Object.assign([], state.sortieBuffer[data.opt]) : [];
      const mapBound = [
        [
          1,
          9,
        ],
        [
          1,
          4,
        ],
      ];
      let mapMatch = false;
      let boundMatch = false;
      let monthMatch = false;
      let eventMatch = false;

      switch (sortie.filter) {
        case 0:
          result = true;
          break;
        case 1:
          mapMatch = true;
          boundMatch = true;
          break;
        case 2:
          mapBound[1] = [
            5,
            9,
          ];
          mapMatch = true;
          boundMatch = true;
          monthMatch = true;
          break;
        case 3:
          mapBound[0] = [
            10,
            99,
          ];
          mapBound[1] = [
            0,
            9,
          ];
          mapMatch = (sortie.period % 3 === 0);
          boundMatch = true;
          eventMatch = true;
          break;
      }

      if (mapMatch && !sortieData.length) {
        result = false;
      } else {
        const checkBound = !boundMatch || sortieData.every(
          (mapCode, index) => (mapCode ? Number(mapCode).inside(mapBound[index][0], mapBound[index][1]) : true)
        );
        const checkWorld = !mapMatch || (
          (!sortie.world || sortieData[0] == sortie.world)
          && (!sortie.map || sortieData[1] == sortie.map)
        );
        const checkMonth = !monthMatch || (
          !sortie.period || (function (cDate, monthHour) {
            const maxHour = Math.hrdInt("floor", (new Date(monthHour * 3600000)).shiftMonth(0, true) / 3.6, 6, 1);
            return Math.hrdInt("floor", cDate / 3.6, 3, 1).inside(monthHour, maxHour);
          })(sortieData.time, sortie.period)
        );
        const checkEvent = !eventMatch || filterEventRange(state, data, sortie.period);
        result = checkBound && checkWorld && checkMonth && checkEvent;
      }
    } catch (error) {
      console.error("Accessing non exists ledger data", error);
      result = false;
    }
    state.wholeSortieFilterCache[cacheKey] = result;
    return result;
  };

  /**
   * Build the world dropdown options from the cached map buffer.
   * @param {Object} state
   * @param {Object} maps - `localStorage.maps`.
   * @returns {Array} `{ value, label, classes, length, clear, max, allClear }`.
   */
  const buildWorldOptions = (state, maps) => Object.keys(state.mapBuffer).map((world) => {
    const isWildcard = !Number(world);
    const isEventMap = isWildcard || world >= 10;
    const isBasicMap = isWildcard || world < 10;
    const count = Number(state.mapBuffer[world]);
    const clearCount = Object.keys(maps)
      .filter((mapCode) => (/m(\d+)(\d)/.exec(mapCode) || "0")[1] == world)
      .map((mapCode) => maps[mapCode].clear)
      .filter((mapState) => mapState).length;
    const total = Object.keys(KC3Meta._edges).filter((mapCode) => mapCode.indexOf("World " + world + "-") + 1).length;
    const allClear = isEventMap && clearCount >= total;
    let noLedger = true;
    try {
      noLedger = !state.ledgerCache[Number(world)].first;
    } catch (e) {
      noLedger = true;
    }
    return {
      value: world,
      label: Number(world) ? mapWorldDesc(world) : "All worlds",
      length: count,
      clear: clearCount,
      max: total,
      allClear,
      classes: {
        sortieWorld: true,
        basic: isBasicMap,
        event: isEventMap,
        "no-extra": !isWildcard && isBasicMap && count <= 4,
        "no-ledger": noLedger,
        "all-clear": allClear,
      },
    };
  });

  // #endregion

  // #region LIST

  /**
   * Empty accumulator for one ledger kind.
   * @returns {Object} `{ count, bSum, bSq, raw, weighted }`.
   */
  const createTotals = () => ({
    count: 0,
    bSum: 0,
    bSq: 0,
    raw: [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
    ],
    weighted: [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
    ],
  });

  /**
   * Rebuild the visible buffer, per-kind totals, and the overall rating in one pass.
   * @param {Object} state
   */
  const refreshCurrentBuffer = (state) => {
    state.allBuffer = [];
    const sortieRange = (state.sortie.filter == 3 && state.sortie.world)
      ? state.sortieCache[state.sortie.world].langeE(Math.sign(state.sortie.period), state.sortie.map)
      : Range();
    const hourMin = Math.min(state.lookupBound[0], state.lookupBound[1]);
    const hourMax = Math.max(state.lookupBound[0], state.lookupBound[1]);
    // The sortie grouping only applies to the whole range; period 0 keeps all.
    const needsSortieFilter = !state.timeRange.duration && (Number(state.sortie.filter) || 0) !== 0;
    const worldFilter = state.sortie.world > 10;
    const days = Math.max(1, lookupDays(state));
    const dcCoef = RATING.dayScaleCoef(days);
    const totals = {};
    Object.keys(state.dataBuffer).forEach((kind) => {
      totals[kind] = createTotals();
    });
    const overall = createTotals();
    const included = new Set();

    for (let index = 0; index < state.totalBuffer.length; index++) {
      const data = state.totalBuffer[index];
      if (!state.filters[data.kind] || data.hour < hourMin || data.hour > hourMax) {
        continue;
      }
      if (worldFilter && !sortieRange.inside(data.id)) {
        continue;
      }
      if (needsSortieFilter && !wholeSortieFilter(state, data.kind, data)) {
        continue;
      }
      state.allBuffer.push(data);
      included.add(data);

      const rating = data.bRating;
      const totalsForKind = totals[data.kind];
      totalsForKind.count += 1;
      totalsForKind.bSum += rating;
      totalsForKind.bSq += rating * rating;
      overall.count += 1;
      overall.bSum += rating;
      overall.bSq += rating * rating;
      for (let material = 0; material < 8; material++) {
        const value = data.matr[material];
        totalsForKind.raw[material] += value;
        overall.raw[material] += value;
        // Overall rows follow `allBuffer` order, like the classic reduce.
        overall.weighted[material] += value * data.mult / dcCoef;
      }
    }

    // Kind rows keep their load order, like the classic per-kind reduce.
    Object.keys(state.dataBuffer).forEach((kind) => {
      if (!totals[kind].count) {
        return;
      }
      state.dataBuffer[kind].forEach((data) => {
        if (!included.has(data)) {
          return;
        }
        for (let material = 0; material < 8; material++) {
          totals[kind].weighted[material] += data.matr[material] * data.mult / dcCoef;
        }
      });
    });

    state.totals = totals;
    state.overallTotals = overall;
    state.flatBuffer = Object.freeze(state.allBuffer.sort((first, second) => first.hour - second.hour).slice(0));
    state.dataRating = calculateRatingFromTotals(days, overall);
  };

  /**
   * Build the rows the statistics panel renders from the pass totals.
   * @param {Object} state
   * @returns {Object} `{ header, rows }`.
   */
  const refreshList = (state) => {
    const timeRangeDays = lookupDays(state);
    const maxLen = [
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
    ];
    const shownRows = [];

    Object.keys(state.dataBuffer).forEach((kind) => {
      const wholeData = (kind === "overall");
      if ((!state.filters[kind] && !wholeData) || (
        (Range(1, 2).inside(state.sortie.filter) || (state.sortie.filter == 3 && state.sortie.period % 3 === 0))
        && kind !== "sortie"
      )) {
        return;
      }
      const kindTotals = wholeData ? state.overallTotals : (state.totals && state.totals[kind]);
      const materialSum = kindTotals ? kindTotals.raw.slice() : [
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
      ];
      materialSum.forEach((value, index) => {
        maxLen[index] = Math.max(maxLen[index], formatNumber(value).length);
      });
      shownRows.push({
        kind,
        wholeData,
        totals: kindTotals || createTotals(),
        materialSum,
      });
    });

    const header = [
      1,
      2,
    ].reduce((text, key, index) => text.replace(
      "%DATE" + key,
      dateFormat(
        state.lookupBound[index] * 3600000,
        "yyyy-mm-dd (ddd) HH:" + [
          "00",
          "59",
        ][index],
        false,
        KC3Translation.getLocale()
      )
    ), KC3Meta.term("LodgerLabel"));

    const rows = shownRows.map((row) => {
      const ratingValue = calculateRatingFromTotals(timeRangeDays, row.totals);
      const okRating = ratingValue / 2;
      const ngRating = RATING.magnitude - okRating;
      const okPercent = okRating * 100 / RATING.magnitude;
      const ngPercent = ngRating * 100 / RATING.magnitude;
      const excess = Math.max(ngPercent, okPercent) > 100;
      const normalizedMagnitude = Math.max(-RATING.magnitude, Math.min(RATING.magnitude, ratingValue - RATING.offset));
      const normalizedRating = Math.qckInt("ceil", normalizedMagnitude, 2, false, true);
      const ratingCondition = (ratingValue < RATING.offset) ? "NG" : "OK";
      const texifiedRating = Math.qckInt("ceil", Math.abs(normalizedMagnitude), 0);
      const scaleIndex = Object.keys(state.dataBuffer).indexOf(row.kind);
      const materialScale = (DATA_SCALE[scaleIndex] || 0) / RATING.dayScaleCoef(timeRangeDays);

      return {
        kind: row.kind,
        name: row.kind === "overall"
          ? KC3Meta.term("Lodgeroverall")
          : KC3Meta.term("Lodger" + properCase(row.kind)),
        rating: {
          okWidth: Math.min(okPercent, 100) + "%",
          ngWidth: Math.min(ngPercent, 100) + "%",
          excess,
          text: (normalizedRating + RATING.offset).toFixed(2),
          classes: [
            ratingValue != RATING.offset ? ratingCondition : "",
            excess ? "over" : "",
          ].filter((className) => className).join(" "),
          title: KC3Meta.term(["LodgeRating", ratingCondition, texifiedRating].join("")),
        },
        materials: row.materialSum.map((value, index) => {
          const over = Math.abs(value) > 99999;
          const excessive = Math.abs(value * materialScale && !over) > RATING.resourcePeak(index);
          const half = Math.abs(value * materialScale && !(over || excessive)) > (RATING.resourcePeak(index) * RATING.halfScore);
          return {
            value,
            text: formatNumber(value),
            classes: [
              over ? "over" : "",
              excessive ? "full" : "",
              half ? "half" : "",
              Math.abs(parseInt(value, 10)) > 0 ? (Math.sign(value) >= 0 ? "OK" : "NG") : "",
            ].filter((className) => className).join(" "),
          };
        }),
        maxLen,
      };
    });

    return {
      header,
      rows,
    };
  };

  // #endregion

  return {
    formatNumber,
    properCase,
    filtersToMask,
    maskToFilters,
    findDuration,
    findSortieFilter,
    readSettings,
    saveSettings,
    createState,
    LedgerBuffer,
    calculateRating,
    calculateRatingFromTotals,
    calculateMaximumBacklookup,
    lookupDays,
    loadLedgerBuffer,
    buildMapCaches,
    createSortieRanges,
    wholeSortieFilter,
    refreshCurrentBuffer,
    refreshList,
    buildWorldOptions,
  };
})();
