var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.blueprintsUtils = (() => {
  "use strict";
  /* global KC3Meta, KC3Master, RemodelDb, KC3ShipManager, KC3GearManager, PlayerManager */

  const Constants = KC3Strategy2.blueprintsConstants;

  /** Remodel materials (icon, field) in list order and tooltip order, see the root constants. */
  const {
    REMODEL_MATERIALS: MATERIALS,
    REMODEL_TOOLTIP_ITEMS: TOOLTIP_ITEMS,
  } = KC3Strategy2.constants;

  // #region DATA

  /**
   * Whether a remodel needs any special material.
   * @param {Object} remodelInfo - RemodelDb remodel info
   * @returns {boolean}
   */
  const hasMaterial = (remodelInfo) => MATERIALS.some(([, field]) => remodelInfo[field]);

  /**
   * Adds the remodel materials of the given forms, marks the ones possibly used.
   * @param {Object} mappedObj - ship data
   * @param {number[]} remodelFormIds - forms whose remodel info is listed
   * @param {number} ownedMasterId - owned form for the "all ships" view
   * @returns {Object} the same ship data, with `materials` and `materialsUsed`
   */
  const attachRemodelMaterials = (mappedObj, remodelFormIds = [], ownedMasterId = 0) => {
    const remodelGroup = RemodelDb.remodelGroup(mappedObj.masterId);
    mappedObj.materials = [];
    mappedObj.materialsUsed = 0;
    remodelFormIds.forEach((masterId) => {
      const remodelInfo = RemodelDb.remodelInfo(masterId);
      if (!remodelInfo) {
        return;
      }
      // Check and mark possibly used material
      const isUsed = remodelGroup.indexOf(ownedMasterId || mappedObj.masterId)
        >= remodelGroup.indexOf(remodelInfo.ship_id_to);
      MATERIALS.forEach(([icon, field]) => {
        if (remodelInfo[field]) {
          mappedObj.materials.push({
            icon,
            info: remodelInfo,
            used: isUsed,
          });
          mappedObj.materialsUsed += isUsed;
        }
      });
    });
    return mappedObj;
  };

  /**
   * Ship data of an owned ship, with the materials of its whole remodel group.
   * @param {KC3Ship} shipObj
   * @returns {Object}
   */
  const mapOwnedShip = (shipObj) => {
    const shipMaster = shipObj.master();
    return attachRemodelMaterials({
      id: shipObj.rosterId,
      masterId: shipObj.masterId,
      stype: shipMaster.api_stype,
      isCve: shipObj.isEscortLightCarrier(),
      ctype: shipMaster.api_ctype,
      sortId: shipMaster.api_sort_id,
      name: shipObj.name(),
      level: shipObj.level,
      levelClass: shipObj.levelClass(),
      locked: shipObj.lock,
    }, RemodelDb.remodelGroup(shipObj.masterId));
  };

  /**
   * Ship data for the "all ships" view: one entry per remodel that needs a special material.
   * @returns {Object[]}
   */
  const shipListFromRemodelDb = () => Object.values(RemodelDb._db.remodelInfo)
    .filter(hasMaterial)
    .map((remodelInfo) => {
      const shipMaster = KC3Master.ship(remodelInfo.ship_id_from);
      const shipData = {
        id: remodelInfo.ship_id_from,
        masterId: remodelInfo.ship_id_from,
        stype: shipMaster.api_stype,
        isCve: shipMaster.api_stype === 7 && (shipMaster.api_tais || [])[0] > 0,
        ctype: shipMaster.api_ctype,
        sortId: shipMaster.api_sort_id,
        name: KC3Meta.shipName(shipMaster.api_id),
        level: remodelInfo.level,
        levelClass: "",
        locked: 1,
      };
      const remodelFormIds = RemodelDb.remodelGroup(remodelInfo.ship_id_to);
      const ownedMasterId = KC3ShipManager.find(
        (ship) => remodelFormIds.indexOf(ship.masterId) >= remodelFormIds.indexOf(remodelInfo.ship_id_to)
      ).length > 0 ? remodelInfo.ship_id_to : 0;
      return attachRemodelMaterials(shipData, [shipData.masterId], ownedMasterId);
    });

  /**
   * Material count needed by one remodel info entry.
   * @param {{icon: number, info: Object}} material
   * @returns {number}
   */
  const materialAmount = (material) => {
    const entry = MATERIALS.find(([icon]) => icon === material.icon);
    return entry ? material.info[entry[1]] : 1;
  };

  /**
   * Owned amount of one material: a consumable, or a mapped gear with enough stars.
   * @param {number|string} icon - useitem id
   * @returns {number}
   */
  const ownedAmount = (icon) => {
    const consumableKey = Constants.OWNED_CONSUMABLES[icon];
    if (consumableKey) {
      return PlayerManager.consumables[consumableKey];
    }
    const gear = Constants.OWNED_GEARS[icon];
    if (!gear) {
      return 0;
    }
    return KC3GearManager.count((g) => g.masterId === gear.mstId
      && (gear.stars === undefined || g.stars >= gear.stars));
  };

  /**
   * Remodel tooltip props: ships, level, ammo and steel, then the materials.
   * @param {Object} remodelInfo - RemodelDb remodel info
   * @returns {Object} props of the remodel-tip component
   */
  const materialTipProps = (remodelInfo) => ({
    from: remodelInfo.ship_id_from,
    to: remodelInfo.ship_id_to,
    level: remodelInfo.level,
    ammo: remodelInfo.ammo,
    steel: remodelInfo.steel,
    items: TOOLTIP_ITEMS
      .filter(([, field]) => remodelInfo[field])
      .map(([icon, field]) => ({
        icon: typeof icon === "number" ? KC3Meta.useitemIcon(icon) : icon,
        value: remodelInfo[field],
      })),
  });

  // #endregion

  // #region SORTERS

  /**
   * Comparator on one value: text compares by locale, numbers by difference.
   * @param {function(Object): (string|number)} getter
   * @returns {function(Object, Object): number}
   */
  const simple = (getter) => (l, r) => {
    const vl = getter(l);
    const vr = getter(r);
    return typeof vl === "string" ? vl.localeCompare(vr) : vl - vr;
  };

  /**
   * Comparators by sorter name, for `utils.makeComparator`.
   * @type {Object<string, function(Object, Object): number>}
   */
  const COMPARATORS = {
    id: simple((ship) => ship.id),
    name: simple((ship) => ship.name),
    type: simple((ship) => ship.stype),
    lv: simple((ship) => -ship.level),
    sortno: simple((ship) => ship.sortId),
    materials: (ls, rs) => (rs.materials.length - rs.materialsUsed)
      - (ls.materials.length - ls.materialsUsed)
      || rs.materials.length - ls.materials.length
      || ls.id - rs.id,
  };

  // #endregion

  return {
    hasMaterial,
    attachRemodelMaterials,
    mapOwnedShip,
    shipListFromRemodelDb,
    materialAmount,
    ownedAmount,
    materialTipProps,
    COMPARATORS,
  };
})();
