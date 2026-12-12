var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.akashiUtils = (() => {
  "use strict";
  /* global KC3Meta, KC3Master */

  const Constants = KC3Strategy2.akashiConstants;

  // #region SETTINGS

  /** Starred gear ids from `srAkashiPriorities` (shared with SR1), cleaned and written back. */
  const loadPriorities = () => {
    let priorities = [];
    try {
      priorities = JSON.parse(localStorage.srAkashiPriorities || "[]");
    } catch (error) {
      priorities = [];
    }
    priorities = Array.isArray(priorities) ? priorities.map((v) => Number(v)).compact() : [];
    localStorage.srAkashiPriorities = JSON.stringify(priorities);
    return priorities;
  };

  /** Recent picks from `srAkashi`; a bad value reads as empty lists. */
  const loadRecent = () => {
    let saved = {};
    try {
      saved = JSON.parse(localStorage[Constants.SETTINGS_KEY] || "{}") || {};
    } catch (error) {
      saved = {};
    }
    const ids = (list) => (Array.isArray(list) ? list.map(Number).filter((id) => id > 0) : []);
    return {
      helper: ids(saved.helper_recent),
      gear: ids(saved.gear_recent),
    };
  };

  /**
   * Save the recent picks to `srAkashi`.
   * @param {number[]} helper - helper ship ids, newest first
   * @param {number[]} gear - gear ids, newest first
   */
  const saveRecent = (helper, gear) => {
    localStorage[Constants.SETTINGS_KEY] = JSON.stringify({
      helper_recent: helper,
      gear_recent: gear,
    });
  };

  // #endregion

  // #region COMMON

  const toAmountStr = (v) => (typeof v === "undefined" || v < 0 ? "?" : String(v));

  const destructConsumeResource = (res4, res5) => {
    let [itemName, itemCount] = Array.isArray(res4) ? res4[0] : [res4, res5];
    itemName = typeof itemName === "string" || itemName > 0 ? itemName : null;
    return [itemName, itemCount];
  };

  /** Array represents the id and name of useitem (not slotitem). */
  const toSlotOrUseItem = (v) => (typeof v === "string" && v.startsWith("consumable")
    ? [Number(v.match(/_(\d+)$/)[1]), KC3Meta.useItemName(v.match(/_(\d+)$/)[1])]
    : KC3Master.slotitem(v));

  // #endregion

  return {
    loadPriorities,
    loadRecent,
    saveRecent,

    toAmountStr,
    destructConsumeResource,
    toSlotOrUseItem,
  };
})();
