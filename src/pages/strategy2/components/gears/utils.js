var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.gearsUtils = (() => {
  "use strict";

  const Constants = KC3Strategy2.gearsConstants;

  // #region SETTINGS

  /** Route and settings keep "all" as text and other types as numbers. */
  const normalizeType = (type) => String(type) === "all" ? "all" : Number(type);

  /**
   * Saved settings over the defaults.
   * @returns {Object} Settings of `srGearList`.
   */
  const loadSettings = () => {
    const settings = JSON.parse(JSON.stringify(Constants.DEFAULT_SETTINGS));
    return Object.assign(settings, localStorage.getObject(Constants.SETTINGS_KEY) || {});
  };

  // #endregion

  // #region CATEGORIES

  /**
   * Icon types without duplicates, in type order.
   * @param {number[]} types - Icon types.
   * @returns {number[]} Sorted unique types.
   */
  const uniqueTypes = (types) => [...new Set(types)].sort((a, b) => a - b);

  /**
   * Type names of icon types, for an option title.
   * @param {number[]} types - Icon types.
   * @returns {string} Names joined with ", ".
   */
  const typeTitle = (types) => types.map((type) => KC3Meta.gearTypeName(3, type)).join(", ");

  /**
   * Names of gear categories, joined.
   * @param {number[]} categories - Categories (`api_type[2]`).
   * @returns {string} Category names.
   */
  const categoryTitle = (categories) => categories
    .map((category) => KC3Meta.gearTypeName(2, category))
    // Special types (KC3Meta.specialEquipTypeMap) may have no name
    .filter((name) => name && name !== "?")
    .join(", ");

  /**
   * True when a sub category holds a slot item: its icon type is in the
   * sub's `types` and, if the sub has `subs`, its gear type is in them.
   * @param {{ types: number[], subs?: number[] }} sub - Sub category.
   * @param {{ type_id: number, category: number }} slotitem - Slot item.
   * @returns {boolean} Whether the sub holds the item.
   */
  const subHasItem = (sub, slotitem) => sub.types.includes(slotitem.type_id)
    && (!sub.subs || sub.subs.includes(slotitem.category));

  // #endregion

  // #region SORT

  /**
   * Build the comparators. For equipment, greater usually means better,
   * so the comparison is flipped.
   */
  const buildComparators = () => {
    const comparators = {};
    const sumAll = (obj) => Constants.ALL_PROPERTIES
      .map((p) => obj.stats[p] || 0)
      .reduce((a, b) => a + b, 0);
    const mkComparator = (getter) => (a, b) => {
      const result = getter(b) - getter(a);
      // Additionally, if they look the same on the given stat,
      // we compare all properties by taking their sum.
      if (result === 0) {
        return sumAll(b) - sumAll(a)
          || a.id - b.id;
      }
      return result;
    };
    Constants.ALL_PROPERTIES.forEach((property) => {
      comparators[property] = mkComparator((obj) => obj.stats[property]);
    });
    comparators.overall = (a, b) => sumAll(b) - sumAll(a)
      || a.id - b.id;
    comparators.type = (a, b) => a.type_id - b.type_id
      || comparators[Constants.DEFAULT_COMPARE["t" + a.type_id] || "overall"](a, b)
      || a.id - b.id;
    comparators.total = (a, b) => (b.held.length + b.extras.length) - (a.held.length + a.extras.length)
      || b.extras.length - a.extras.length
      || a.type_id - b.type_id
      || a.id - b.id;
    // In-game it sorted by sp(api_type[2]) asc, masterId asc, itemId asc
    comparators.ingame = (a, b) => a.category - b.category
      || a.id - b.id;
    return comparators;
  };

  // #endregion

  // #region VIEW

  /**
   * Build details of gear instances. Notes: 'locked' emojis have to be
   * UTF16 escaped for compatibility of old browser.
   */
  const getItemList = (held = [], extras = []) => held.concat(extras)
    .sort((a, b) => a.id - b.id)
    .map((i) => `#${i.id}\t★+${i.level}`
      + `\t${!i.locked
        ? (!i.holder ? "🔓" : "🔑")
        : (!i.holder ? "🔒" : "🔐")}`);

  /**
   * URL of a frame of the game's sort sprite.
   * @param {number} frame - frame number in `common_sort.json`
   * @returns {string} image URL
   */
  const sortIcon = (frame) => `/assets/img/common_sort/${frame}.png`;

  /**
   * True when a label has no markup and no entity, so it can be shown as
   * text, which is much cheaper than `v-html`.
   * @param {string} text - The label.
   * @returns {boolean} Whether the label is plain text.
   */
  const isPlainText = (text) => !/[<&]/.test(text);

  // #endregion

  return {
    normalizeType,
    loadSettings,

    uniqueTypes,
    typeTitle,
    categoryTitle,
    subHasItem,

    buildComparators,

    getItemList,
    sortIcon,
    isPlainText,
  };
})();
