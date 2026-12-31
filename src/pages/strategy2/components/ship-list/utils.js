var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.shipListUtils = (() => {
  "use strict";

  // #region SETTINGS

  const defaultFilters = () => {
    const stype = [];
    filterStypes().forEach((id) => {
      stype[id] = true;
    });
    return {
      marriage: 0,
      fleet: 0,
      hp_4n: 0,
      hp_mod: 0,
      asw_mod: 0,
      heartlock: 0,
      sparkle: 0,
      remodel: 0,
      modernization: 0,
      speed: 0,
      range: 0,
      opatk: 0,
      taglocked: 0,
      daihatsu: 0,
      spgear: 0,
      exspgear: 0,
      exslot: 0,
      dupe: 0,
      stype,
      stypeOrder: "default",
      showname: "",
      levelrange: [
        "",
        "",
      ],
    };
  };

  const normalizeFilters = (savedFilters) => {
    const filters = defaultFilters();
    Object.keys(savedFilters || {}).forEach((key) => {
      if (key === "stype") {
        Object.assign(filters.stype, savedFilters.stype || {});
      } else if (key === "levelrange") {
        const range = savedFilters.levelrange || [];
        filters.levelrange = [
          range[0] || "",
          range[1] || "",
        ];
      } else if (key in filters) {
        filters[key] = savedFilters[key];
      }
    });
    return filters;
  };

  const normalizeView = (savedViews) => {
    const defaults = KC3Strategy2.shipListConstants.DEFAULT_VIEW;
    const view = Object.assign({}, defaults);
    Object.keys(defaults).forEach((key) => {
      if (savedViews && savedViews[key] !== undefined) {
        view[key] = savedViews[key];
      }
    });
    // The class option was Show/Hide before: a saved "Show" is "Inline" now
    if (view.ctype === true) {
      view.ctype = "inline";
    }
    return view;
  };

  // #endregion

  // #region COMMON

  /** Ship types usable by filters; drop invalid "0" and unselectable 12/15. */
  const filterStypes = () => Object.keys(KC3Meta.allStypes())
    .map((id) => parseInt(id, 10))
    .filter((id) => id && id !== 12 && id !== 15)
    .sort((a, b) => a - b);

  // #endregion

  // #region SHIP

  const buildExslotGears = () => ({
    secGun: KC3Master.equip_exslot_ship(0, "type2", [
      4,
    ]),
    radar: KC3Master.equip_exslot_ship(0, "type3", [
      11,
    ]),
    depthCharge: KC3Master.equip_exslot_ship(0, "type2", [
      15,
    ]),
    landingCraft: KC3Master.equip_exslot_ship(0, "type2", [
      24,
      46,
    ]),
  });

  const equippedStat = (shipObj, statName, equippedValue) =>
    equippedValue - shipObj.equipmentTotalStats(statName, true);

  /**
   * Prepares necessary info.
   * Also stores those that doesn't need to be recomputed overtime.
   */
  const mapShip = (shipObj, exslotGears) => {
    const master = shipObj.master();
    const marriageConserve = (cost) =>
      shipObj.level >= 100 && cost > 1 ? Math.floor(cost * 0.85) : cost;
    const mapped = {
      id: shipObj.rosterId,
      bid: shipObj.masterId,
      stype: master.api_stype,
      isCve: shipObj.isEscortLightCarrier(),
      ctype: master.api_ctype,
      sortno: master.api_sort_id,
      sortId: master.api_sort_id,
      name: shipObj.name(),
      jpName: master.api_name,
      jpNameKana: master.api_yomi,
      jpNameRomaji: wanakana.toRomaji(master.api_yomi),
      className: KC3Meta.ctypeName(master.api_ctype),
      fullName: KC3Meta.term("ShipListFullNamePattern")
        .format(KC3Meta.ctypeName(master.api_ctype), shipObj.name()),
      level: shipObj.level,
      levelClass: shipObj.levelClass(),
      isMarried: shipObj.level >= 100,
      morale: shipObj.morale,
      equip: shipObj.items,
      locked: shipObj.lock,
      ribbon: KC3Strategy2.constants.DEBUG.ribbon || shipObj.ribbonType(),
      spEffects: shipObj.statsSp(),
      exp: shipObj.exp,
      sally: shipObj.sally,
      hp: [
        shipObj.hp[1],
        shipObj.maxHp(true),
        master.api_taik[0],
        shipObj.maxHp(false),
      ],
      fp: [
        master.api_houg[1],
        master.api_houg[0] + shipObj.mod[0],
        shipObj.fp[0],
      ],
      tp: [
        master.api_raig[1],
        master.api_raig[0] + shipObj.mod[1],
        shipObj.tp[0],
      ],
      yasen: [
        master.api_houg[1] + master.api_raig[1],
        master.api_houg[0] + shipObj.mod[0] + master.api_raig[0] + shipObj.mod[1],
        shipObj.fp[0] + shipObj.tp[0],
      ],
      aa: [
        master.api_tyku[1],
        master.api_tyku[0] + shipObj.mod[2],
        shipObj.aa[0],
      ],
      ar: [
        master.api_souk[1],
        master.api_souk[0] + shipObj.mod[3],
        shipObj.ar[0],
      ],
      as: [
        shipObj.nakedAsw(),
        shipObj.maxAswMod(),
        shipObj.nakedAsw() - shipObj.mod[6],
        shipObj.as[0],
      ],
      ev: [
        equippedStat(shipObj, "houk", shipObj.ev[0]),
        shipObj.ev[0],
      ],
      ls: [
        equippedStat(shipObj, "saku", shipObj.ls[0]),
        shipObj.ls[0],
      ],
      lk: [
        shipObj.lk[0],
        shipObj.lk[1],
        master.api_luck[0],
      ],
      fuel: [
        master.api_fuel_max,
        shipObj.fuel,
        marriageConserve(master.api_fuel_max - shipObj.fuel),
      ],
      ammo: [
        master.api_bull_max,
        shipObj.ammo,
        marriageConserve(master.api_bull_max - shipObj.ammo),
      ],
      cost: marriageConserve(master.api_fuel_max) + marriageConserve(master.api_bull_max),
      sp: shipObj.speed,
      isp: master.api_soku,
      range: shipObj.range,
      irange: master.api_leng,
      slots: shipObj.slots,
      maxSlots: shipObj.slotsMax || master.api_maxeq,
      mstSlots: master.api_maxeq,
      exSlot: shipObj.ex_item,
      slotNum: shipObj.slotnum,
      carry: shipObj.carrySlots(),
      fleet: shipObj.onFleet(),
      ship: shipObj,
      master,
      // Check whether remodel is max
      remodel: RemodelDb.isFinalForm(shipObj.masterId),
      canOTorp: shipObj.canDoOpeningTorpedo(),
      canOAsw: shipObj.canDoOASW(),
      canEquipDaihatsu: shipObj.canEquipDaihatsu(),
      canEquipTank: shipObj.canEquipTank(),
      canEquipFCF: shipObj.canEquipFCF(),
      canEquipSPF: shipObj.canEquip(45),
      canEquipSPB: shipObj.canEquip(11),
      canEquipLFB: shipObj.canEquip(41),
      canEquipBulge: shipObj.canEquip(27, 268) || shipObj.canEquip(28),
      canEquipMinisub: shipObj.canEquip(22),
      canExslotEquipSecGun: shipObj.exslotCanEquip(exslotGears.secGun),
      canExslotEquipRadar: shipObj.exslotCanEquip(exslotGears.radar),
      canExslotEquipDcharge: shipObj.exslotCanEquip(exslotGears.depthCharge),
      canExslotEquipLanding: shipObj.exslotCanEquip(exslotGears.landingCraft),
      // Some minor pieces of ex-slot capable items:
      canExslotEquipEtsFcf: shipObj.exslotCanEquip([
        413,
      ]),
      canExslotEquipBoiler: shipObj.exslotCanEquip([
        34,
        87,
      ]),
      canExslotEquipSpec: KC3Master.equip_exslot_ship(shipObj.masterId)
        // Ignore exslot equippable specified by general equip types or ship types
        .filter((id) => KC3Master.equip_on(id).exslotIncludes.includes(shipObj.masterId))
        .length > 0,
    };
    // Check whether modernization is max
    mapped.statmax = (
      mapped.fp[0] === mapped.fp[1]
      && mapped.tp[0] === mapped.tp[1]
      && mapped.aa[0] === mapped.aa[1]
      && mapped.ar[0] === mapped.ar[1]
    ) ? 1 : 0;
    // Check whether exists special modernization of hp/luck/asw, or expanded hangar
    mapped.statspmod = (
      shipObj.slotsMax
      || mapped.hp[0] > mapped.hp[3]
      || mapped.lk[0] > mapped.lk[2]
      || mapped.as[0] > mapped.as[2]
    ) ? 1 : 0;
    return mapped;
  };

  // #endregion

  // #region FILTER

  const filterTests = {
    marriage: (value, ship) => value === 0
      || (value === 1 && ship.isMarried)
      || (value === 2 && !ship.isMarried),
    fleet: (value, ship) => value === 0
      || (value === 1 && ship.fleet)
      || (value === 2 && !ship.fleet),
    hp_4n: (value, ship) => value === 0 || (ship.hp[0] % 4) === (value - 1),
    hp_mod: (value, ship) => {
      const mod = ship.hp[0] - ship.hp[3];
      return value === 0
        || (value === 1 && mod > 0)
        || (value === 2 && mod === 0)
        || (value === 3 && mod >= KC3Ship.getMaxHpModernize());
    },
    asw_mod: (value, ship) => {
      const mod = ship.as[0] - ship.as[2];
      return value === 0
        || (value === 1 && mod > 0)
        || (value === 2 && mod === 0)
        || (value === 3 && mod >= KC3Ship.getMaxAswModernize());
    },
    heartlock: (value, ship) => value === 0
      || (value === 1 && ship.locked === 1)
      || (value === 2 && ship.locked === 0),
    sparkle: (value, ship) => value === 0
      || (value === 1 && ship.morale >= 50)
      || (value === 2 && ship.morale < 50),
    remodel: (value, ship) => value === 0
      || (value === 1 && ship.remodel)
      || (value === 2 && !ship.remodel),
    modernization: (value, ship) => value === 0
      || (value === 1 && ship.statmax)
      || (value === 2 && !ship.statmax)
      || (value === 3 && ship.statspmod),
    speed: (value, ship, allShips, view) => {
      const speed = [
        ship.isp,
        ship.sp,
      ][view.equip];
      return value === 0
        || (value === 1 && speed > 0 && speed < 10)
        || (value === 2 && speed >= 10 && speed < 15)
        || (value === 3 && speed >= 15 && speed < 20)
        || (value === 4 && speed >= 20);
    },
    range: (value, ship, allShips, view) => value === 0
      || value === [
        ship.irange,
        ship.range,
      ][view.equip],
    opatk: (value, ship) => value === 0
      || (value === 1 && ship.canOAsw)
      || (value === 2 && ship.canOTorp)
      || (value === 3 && ship.canOAsw && ship.canOTorp),
    taglocked: (value, ship) => value === 0 || (value === 1 && !ship.sally),
    daihatsu: (value, ship) => value === 0
      || (value === 1 && ship.canEquipDaihatsu)
      || (value === 2 && ship.canEquipDaihatsu && !ship.canEquipTank)
      || (value === 3 && ship.canEquipTank)
      || (value === 4 && !ship.canEquipDaihatsu && ship.canEquipTank)
      || (value === 5 && ship.canEquipDaihatsu && ship.canEquipTank)
      || (value === 6 && (ship.canEquipDaihatsu || ship.canEquipTank))
      || (value === 7 && !(ship.canEquipDaihatsu || ship.canEquipTank)),
    spgear: (value, ship) => value === 0
      || (value === 1 && ship.canEquipFCF)
      || (value === 2 && ship.canEquipSPF)
      || (value === 3 && ship.canEquipSPB)
      || (value === 4 && ship.canEquipLFB)
      || (value === 5 && ship.canEquipBulge)
      || (value === 6 && ship.canEquipMinisub),
    exspgear: (value, ship) => value === 0
      || (value === 1 && ship.canExslotEquipSecGun)
      || (value === 2 && ship.canExslotEquipRadar)
      || (value === 3 && ship.canExslotEquipDcharge)
      || (value === 4 && ship.canExslotEquipLanding)
      || (value === 5 && ship.canExslotEquipEtsFcf)
      || (value === 6 && ship.canExslotEquipBoiler)
      || (value === 7 && ship.canExslotEquipSpec),
    exslot: (value, ship) => value === 0
      || (value === 1 && (ship.exSlot > 0 || ship.exSlot === -1))
      || (value === 2 && ship.exSlot === 0),
    dupe: (value, ship, allShips) => {
      if (value === 0) {
        return true;
      }
      const origin = RemodelDb.originOf(ship.bid);
      const hasDupe = allShips.some((other) =>
        other.id !== ship.id && RemodelDb.originOf(other.bid) === origin
      );
      return value === 1 ? hasDupe : !hasDupe;
    },
    stype: (value, ship) => !!value[ship.stype],
  };

  const matchesFilters = (state, ship, allShips, view, activeNames) =>
    activeNames.every((name) => {
      const test = filterTests[name];
      return !test || test(state[name], ship, allShips, view);
    });

  /**
   * @param {object} ship - Ship list row
   * @param {object} state - Filter state, with the name and level inputs
   * @param {object} view - View settings: a shown class (inline or column) is searched too
   * @returns {boolean} true if the ship matches the name and level inputs
   */
  const matchesNameLevel = (ship, state, view) => {
    const nameCriteria = state.showname || "";
    const names = [
      ship.name,
      view.ctype ? ship.className : "",
      ship.jpName,
      ship.jpNameKana,
      ship.jpNameRomaji,
    ].filter((value) => typeof value === "string" && value.length);
    let nameMatch = true;
    if (nameCriteria.length) {
      let nameToSearch = nameCriteria;
      let isValidRegex = false;
      try {
        nameToSearch = new RegExp(nameCriteria, "iu");
        isValidRegex = true;
      } catch (e) {
        isValidRegex = false;
      }
      nameMatch = names.some((name) => isValidRegex
        ? nameToSearch.test(name)
        : name.includes(nameToSearch));
    }
    const levelrange = state.levelrange || [
      "",
      "",
    ];
    return nameMatch && ship.level.inside(levelrange[0], levelrange[1]);
  };

  // #endregion

  // #region SORT

  const buildSorters = (view) => {
    const define = (name, desc, get) => ({
      name,
      desc,
      get,
    });
    return {
      id: define("id", "ShipListGridTitleId", (ship) => ship.id),
      name: define("name", "ShipListGridTitleName",
        (ship) => (view.ctype === "inline" ? ship.fullName : ship.name)),
      type: define("type", "ShipListGridTitleSType", (ship) => ship.stype),
      lv: define("lv", "ShipListGridTitleLevel", (ship) => -ship.level),
      morale: define("morale", "ShipMorale", (ship) => -ship.morale),
      hp: define("hp", "ShipHp", (ship) => -ship.hp[0]),
      fp: define("fp", "ShipFire", (ship) => -ship.fp[view.equip + 1]),
      tp: define("tp", "ShipTorpedo", (ship) => -ship.tp[view.equip + 1]),
      yasen: define("yasen", "ShipYasenFp",
        (ship) => -(ship.fp[view.equip + 1] + ship.tp[view.equip + 1])),
      aa: define("aa", "ShipAntiAir", (ship) => -ship.aa[view.equip + 1]),
      ar: define("ar", "ShipArmor", (ship) => -ship.ar[view.equip + 1]),
      as: define("as", "ShipAsw", (ship) => -ship.as[view.equip ? 3 : 0]),
      ev: define("ev", "ShipEvasion", (ship) => -ship.ev[view.equip]),
      ls: define("ls", "ShipLos", (ship) => -ship.ls[view.equip]),
      lk: define("lk", "ShipLuck", (ship) => -ship.lk[0]),
      fuel: define("fuel", "ShipFuel", (ship) => ship.fuel[1]),
      ammo: define("ammo", "ShipAmmo", (ship) => ship.ammo[1]),
      cost: define("cost", "ShipCost", (ship) => ship.cost),
      sp: define("sp", "ShipSpeed", (ship) => (view.equip ? ship.sp : ship.isp)),
      rn: define("rn", "ShipLength", (ship) => (view.equip ? ship.range : ship.irange)),
      ac: define("ac", "ShipCarry", (ship) => ship.carry),
      ctype: define("ctype", "ShipListGridTitleSClass", (ship) => ship.className),
      bid: define("bid", "ShipListGridTitleMasterId", (ship) => ship.bid),
      sortno: define("sortno", "ShipListGridTitleSClassTip", (ship) => ship.sortno),
      sally: define("sally", "LockingTag", (ship) =>
        -ship.sally || -((ship.lockPlan === undefined ? -1 : ship.lockPlan) + 1) || ship.id),
    };
  };

  /** Create a comparator based on the current list sorters. */
  const makeComparator = (sorters, view, mode = "ships") => {
    const definitions = buildSorters(view);
    const reversed = (comparator) => (left, right) => -comparator(left, right);
    const compose = (previous, next) => (left, right) =>
      previous(left, right) || next(left, right);
    const merged = sorters
      .filter((sorter) => definitions[sorter.name])
      .map((sorter) => Object.assign({}, sorter));
    if (!merged.length) {
      merged.push({
        name: "lv",
        reverse: false,
      });
    }
    const lastReverse = merged[merged.length - 1].reverse;
    if (mode === "locking") {
      merged.push({
        name: "sortno",
        reverse: lastReverse,
      });
      if (merged.every((sorter) => sorter.name !== "id")) {
        merged.push({
          name: "id",
          reverse: lastReverse,
        });
      }
    } else {
      // Append sortno as default sorter to keep order stable if not used yet
      if (merged.every((sorter) => sorter.name !== "sortno")) {
        merged.push({
          name: "sortno",
          reverse: lastReverse,
        });
      }
      // To simulate phase 1 in-game behavior: if 1st sorter is stype,
      // reverse sortno and add descending level if necessary.
      // (no longer reverse for phase 2 `api_sort_id`)
      // For phase 2, also add descending level if 1st sorter is sortno
      if ([
        "type",
        "sortno",
      ].includes(merged[0].name) && merged.every((sorter) => sorter.name !== "lv")) {
        merged.push({
          name: "lv",
          reverse: false,
        });
      }
      // For duplicated ships, final sorter if roster ID not used
      if (merged.every((sorter) => sorter.name !== "id")) {
        merged.push({
          name: "id",
          reverse: false,
        });
      }
    }
    return merged
      .map((sorter) => {
        const comparator = (left, right) => {
          const leftValue = definitions[sorter.name].get(left);
          const rightValue = definitions[sorter.name].get(right);
          return typeof leftValue === "string"
            ? leftValue.localeCompare(rightValue)
            : leftValue - rightValue;
        };
        return sorter.reverse ? reversed(comparator) : comparator;
      })
      .reduce(compose);
  };

  // #endregion

  // #region COLUMNS

  /**
   * @param {string[]} order - all columns of a page, in the default order
   * @returns {string[]} the columns that the user can move; `name` stands for its block
   */
  const movableColumns = (order) => {
    const { COLUMNS_FIXED, COLUMNS_NAME } = KC3Strategy2.shipListConstants;
    return order.filter((name) =>
      name === "name" || !(COLUMNS_FIXED.includes(name) || COLUMNS_NAME.includes(name)));
  };

  /**
   * Read a saved order. Unknown and double names are skipped; a missing column
   * goes after the column before it in the default order.
   * @param {string[]} order - all columns of a page, in the default order
   * @param {*} saved - saved movable columns, can be damaged
   * @returns {string[]} all movable columns
   */
  const mergeColumnsOrder = (order, saved) => {
    const defaults = movableColumns(order);
    if (!Array.isArray(saved) || !saved.length) {
      return defaults;
    }
    const merged = [...new Set(saved)].filter((name) => defaults.includes(name));
    defaults.forEach((name, index) => {
      if (!merged.includes(name)) {
        // The first column has no neighbor: -1 + 1 is the first place
        merged.splice(merged.indexOf(defaults[index - 1]) + 1, 0, name);
      }
    });
    return merged;
  };

  /**
   * @param {string[]} movable - movable columns in order
   * @param {string} name - column to move
   * @param {string} target - column at the new place
   * @param {boolean} isAfter - put it after the target, not before
   * @returns {string[]} the new order
   */
  const moveColumn = (movable, name, target, isAfter) => {
    if (name === target) {
      return movable.slice();
    }
    const moved = movable.filter((column) => column !== name);
    moved.splice(moved.indexOf(target) + (isAfter ? 1 : 0), 0, name);
    return moved;
  };

  /**
   * @param {string[]} order - all columns of a page, in the default order
   * @param {string[]} movable - movable columns in order
   * @returns {string[]} all columns: the fixed ones, then the movable ones with the full name block
   */
  const fullColumnsOrder = (order, movable) => {
    const { COLUMNS_FIXED, COLUMNS_NAME } = KC3Strategy2.shipListConstants;
    return COLUMNS_FIXED
      .concat(movable.flatMap((name) => (name === "name" ? COLUMNS_NAME : name)))
      .filter((name) => order.includes(name));
  };

  // #endregion

  return {
    defaultFilters,
    normalizeFilters,
    normalizeView,

    filterStypes,

    buildExslotGears,
    mapShip,

    matchesFilters,
    matchesNameLevel,

    buildSorters,
    makeComparator,

    movableColumns,
    mergeColumnsOrder,
    moveColumn,
    fullColumnsOrder,
  };
})();
