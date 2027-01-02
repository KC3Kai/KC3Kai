/* global KC3PanelApp */

(() => {
  "use strict";

  const { handlers, activity } = KC3PanelApp;

  // #region CRAFTING

  const PENGUIN_ICON = "/assets/img/client/penguin.png";

  /** Gear stats of the API with the stat icon names, in the order of the panel */
  const GEAR_STATS = [
    ["souk", "ar"],
    ["houg", "fp"],
    ["raig", "tp"],
    ["soku", "sp"],
    ["baku", "dv"],
    ["tyku", "aa"],
    ["tais", "as"],
    ["houm", "ht"],
    ["houk", "ev"],
    ["saku", "ls"],
    ["leng", "rn"],
  ];

  /** A failed craft gives a penguin. */
  const penguinView = () => ({
    icon: PENGUIN_ICON,
    name: KC3Meta.term("CraftEquipNotePenguin"),
    note: "",
    stats: [],
  });

  /**
   * The note is a term with HTML.
   * @param {Object} item - result of the API
   * @param {number} count - number of this gear after the craft
   */
  const craftedView = (item, count) => {
    const masterId = item.api_slotitem_id;
    if (!(masterId > 0)) {
      return penguinView();
    }
    const master = KC3Master.slotitem(masterId);
    return {
      gearId: item.api_id,
      masterId,
      icon: KC3Meta.itemIcon(master.api_type[3]),
      name: KC3Meta.gearName(master.api_name),
      note: count === 1
        ? KC3Meta.term("CraftEquipNoteFirst")
        : KC3Meta.term("CraftEquipNoteExists").format(count),
      stats: GEAR_STATS
        .map(([key, code]) => ({ code, icon: KC3Meta.statIcon(code), value: master["api_" + key] }))
        .filter(({ value }) => Number(value) !== 0),
    };
  };

  /**
   * @param {Object} data
   * @param {boolean} data.failedFlag - all crafts failed
   * @param {boolean} data.multiFlag - crafted more than one at the same time
   * @param {Object[]} data.items - results of the API
   * @param {number[]} data.devmats - number before and after
   * @param {number[]} data.resourceUsed - for one craft
   */
  handlers.CraftGear = (data) => {
    handlers.GearSlots();
    if (!ConfigManager.info_craft) {
      return;
    }
    const hasItems = Array.isArray(data.items);
    const counts = (data.items || []).map((item) => KC3GearManager.countByMasterId(item.api_slotitem_id));
    activity.showResult("crafting", () => ({
      items: !data.failedFlag && hasItems
        ? data.items.map((item, index) => craftedView(item, counts[index]))
        : [
          penguinView(),
        ],
      isMultiple: !!data.multiFlag,
      count: data.multiFlag && hasItems ? data.items.length || 1 : 0,
      resources: data.resourceUsed,
      devmats: data.devmats,
    }));
  };

  // #endregion CRAFTING

  // #region MODERNIZATION

  const MODERNIZATION_STATS = [
    "fp",
    "tp",
    "aa",
    "ar",
    "lk",
    "hp",
    "as",
  ];

  /**
   * @param {Object} data - `rosterId`, and `oldStats`, `increase`, `left` in the order of
   *   `MODERNIZATION_STATS`
   */
  handlers.Modernize = (data) => {
    const ship = KC3ShipManager.get(data.rosterId);
    activity.showResult("modernization", () => ({
      rosterId: ship.rosterId,
      masterId: ship.masterId,
      icon: KC3Meta.shipIcon(ship.masterId),
      name: ship.name(),
      level: ship.level,
      stats: MODERNIZATION_STATS.map((name, index) => ({
        name,
        icon: KC3Meta.statIcon("mod_" + name),
        before: data.oldStats[index],
        increase: data.increase[index],
        left: KC3Meta.term("ModernizationResultLeft").format(data.left[index]),
      })),
    }));
  };

  // #endregion MODERNIZATION
})();
