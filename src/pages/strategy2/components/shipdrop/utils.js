var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.shipdropUtils = (() => {
  "use strict";

  const Constants = KC3Strategy2.shipdropConstants;
  const { SETTINGS_KEY, RANK_MASKS, DIFF_OPTIONS } = Constants;
  const { DIFFICULTIES } = KC3Strategy2.constants;

  /**
   * Saved bit of a DIFF_OPTIONS entry: lowest difficulty first (casual 1 .. hard 8).
   * @param {string} name
   * @returns {number}
   */
  const diffBit = (name) => 1 << DIFFICULTIES.indexOf(name);

  /**
   * @param {*} value
   * @returns {boolean}
   */
  const isInteger = (value) => typeof value === "number" && Number.isInteger(value);

  /**
   * The stored settings object, or `null` when missing or broken.
   * @returns {?Object}
   */
  const loadRaw = () => {
    let saved;
    try {
      saved = localStorage.getObject(SETTINGS_KEY);
    } catch (error) {
      return null;
    }
    return saved && typeof saved === "object" ? saved : null;
  };

  /**
   * Difficulty flags (DIFF_OPTIONS order) to a bitmask.
   * @param {boolean[]} values
   * @returns {number}
   */
  const diffToMask = (values) => values.reduce((mask, value, index) => (value ? mask | diffBit(DIFF_OPTIONS[index]) : mask), 0);

  /**
   * Bitmask to difficulty flags (DIFF_OPTIONS order).
   * @param {number} mask
   * @returns {boolean[]}
   */
  const maskToDiff = (mask) => DIFF_OPTIONS.map((name) => !!(mask & diffBit(name)));

  /**
   * Read the saved selection. A bad field is `undefined`, so its default stays.
   * @param {Object} maps - `localStorage.maps`
   * @returns {?{world: (number|undefined), map: (number|undefined), rankIndex: (number|undefined), diffValues: (boolean[]|undefined)}}
   */
  const readSettings = (maps) => {
    const saved = loadRaw();
    if (!saved) {
      return null;
    }
    const hasMap = isInteger(saved.world) && isInteger(saved.map)
      && saved.world > 0 && saved.map > 0
      && !!maps["m" + saved.world + saved.map];
    const rankIndex = RANK_MASKS.indexOf(saved.rank);
    return {
      world: hasMap ? saved.world : undefined,
      map: hasMap ? saved.map : undefined,
      rankIndex: rankIndex >= 0 ? rankIndex : undefined,
      diffValues: isInteger(saved.diff) && saved.diff >= 0 && saved.diff <= 15
        ? maskToDiff(saved.diff)
        : undefined,
    };
  };

  /**
   * Save the selection. World and map change only when both are set.
   * @param {{world: number, map: number, rankIndex: number, diffValues: boolean[]}} selection
   */
  const saveSettings = ({ world, map, rankIndex, diffValues }) => {
    const saved = loadRaw() || {};
    const hasMap = world > 0 && map > 0;
    localStorage.setObject(SETTINGS_KEY, {
      world: hasMap ? world : saved.world,
      map: hasMap ? map : saved.map,
      rank: RANK_MASKS[rankIndex],
      diff: diffToMask(diffValues),
    });
  };

  return {
    readSettings,
    saveSettings,
  };
})();
