var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.mstshipUtils = (() => {
  "use strict";
  /* global KC3Master, KC3Meta, KC3Gear, AntiAir, RemodelDb */

  const Constants = KC3Strategy2.mstshipConstants;

  const ensureArray = (array) => Array.isArray(array) ? array : [array];

  const gearName = (id) => KC3Meta.gearName(KC3Master.slotitem(id).api_name);

  /** `★+n`, or `★max` for 10 and more. */
  const starLabel = (stars) => Number(stars) >= 10
    ? '&#9733;<span style="font-size: smaller">max</span>'
    : `&#9733;+${stars}`;

  /**
   * One ship merged with its abyssal stats, or the seasonal CG entry,
   * the same as `KC3Master.all_ships(true, true)` without copying all ships.
   * @param {number} id - Master id.
   * @returns {Object|false}
   */
  const mergedShip = (id) => {
    const ship = KC3Master._raw.ship && KC3Master._raw.ship[id];
    if (!ship) {
      return KC3Master.seasonal_ship(id);
    }
    const merged = $.extend(true, {}, ship);
    const abyssal = KC3Master._abyssalShips && KC3Master._abyssalShips[id];
    if (abyssal) {
      Object.keys(abyssal).forEach((key) => {
        if (key !== "api_id" && !Object.hasOwn(merged, key)) {
          merged[key] = abyssal[key];
        }
      });
    }
    return merged;
  };

  /**
   * Image types of the "all CG" view.
   * @param {number} shipId - Master id.
   * @param {Object} shipData - Merged master data.
   * @returns {string[]}
   */
  const cgListTypes = (shipId, shipData) => {
    const isSpecificAlbumTypes = Constants.SPECIFIC_ALBUM_IDS.includes(shipId);
    const isSpButHasTaiha = Constants.SP_BUT_HAS_TAIHA_IDS.includes(shipId);
    const isSpFlagGraph = !!KC3Master.graph(shipId).api_sp_flag;
    let availableTypes;
    if (KC3Master.isSeasonalShip(shipId)) {
      if (!isSpecificAlbumTypes) {
        availableTypes = [
          "card", "character_full", "character_full_dmg",
          "character_up", "character_up_dmg",
        ];
      } else if (isSpButHasTaiha) {
        availableTypes = [
          "character_full", "character_full_dmg",
          "character_up", "character_up_dmg",
        ];
      } else {
        availableTypes = ["character_full", "character_up"];
      }
    } else if (KC3Master.isAbyssalShip(shipId)) {
      if (KC3Meta.abyssShipBorderClass(shipData) === "boss") {
        availableTypes = [
          "banner", "banner_dmg", "banner_g_dmg",
          "full", "full_dmg",
          "banner_d", "banner_g_dmg_d", "full_d", // 'full_dmg_d' omitted
          "banner_dmg_b", "banner_g_dmg_b",
          // used by Mu-class 2317~2319, 'banner3_dmg_b', 'banner3_g_dmg_b' omitted
        ];
      } else {
        availableTypes = [
          "banner", "banner_dmg", "banner_g_dmg",
          "full", "full_dmg",
          // 'banner3', 'banner3_g_dmg' omitted
        ];
      }
    } else {
      availableTypes = [
        "card", "card_dmg",
        "banner", "banner_dmg", "banner_g_dmg",
        "banner2", "banner2_dmg", "banner2_g_dmg",
        "full", "full_dmg",
        "character_full", "character_full_dmg",
        "character_up", "character_up_dmg",
        // 'power_up', 'power_up_dmg' omitted
        "remodel", "remodel_dmg",
        "supply_character", "supply_character_dmg",
        "album_status",
      ];
      if (Constants.NO_ALBUM_STATUS_IDS.includes(shipId)) {
        availableTypes.pop();
      }
    }
    // Hard-coded [951] Amatsukaze K2 removed in main.js,
    // but `port` and `powerup` assets not removed from server yet
    // Special secretray port animation (Amatsukaze K2)
    if (isSpFlagGraph && KC3Master.isRegularShip(shipId)) {
      availableTypes.push("full_animation", "full_animation_dmg");
    }
    // Special cut-in (Nelson Touch, Nagato/Mutsu, Colorado Cutin...) special type
    // Kongou-class special ones have no difference with regular full, used by Yamato partner
    if (KC3Meta.specialCutinIds.includes(shipId)) {
      availableTypes.push("special");
    }
    // Special cut-in (Sub Fleet flagship tender) get damaged type either
    if (KC3Meta.subFleetCutinShips.includes(shipId)) {
      availableTypes.push("special_dmg");
    }
    return availableTypes;
  };

  // #region EQUIPPABLE

  // order items by types asc first for better readability
  const orderByType = (a, b) => (
    KC3Master.slotitem(a).api_type[2] - KC3Master.slotitem(b).api_type[2]
    || KC3Master.slotitem(a).api_type[3] - KC3Master.slotitem(b).api_type[3]
    || a - b
  );

  const equipTypeItem = (typeId) => {
    // do not use custom icons
    const firstIconId = KC3Meta.itemUniqueIconByType2(typeId, 0, false);
    // skip 'VT Fuze' and event item 'Transport Device', since they are not used for now
    if (!firstIconId || typeId === 50) {
      return null;
    }
    return {
      key: `t${typeId}`,
      icon: KC3Meta.itemIcon(firstIconId),
      iconTitle: "[?,?,{0},{1},?]".format(typeId, firstIconId),
      name: KC3Meta.gearTypeName(2, typeId),
    };
  };

  const equipGearItem = (gearId, isExslot) => {
    const gearMst = KC3Master.slotitem(gearId);
    // some items with specified stars can be equipped on exslot since 2023-11-02
    const exslotShip = isExslot && KC3Master.equip_exslot_ships(gearId);
    return {
      key: `g${gearId}`,
      gearId,
      icon: KC3Meta.itemIcon(gearMst.api_type[3]),
      iconTitle: `[${gearId}]`,
      name: KC3Meta.gearName(gearMst.api_name),
      star: exslotShip && exslotShip.minStars > 0
        ? "\u2605" + (exslotShip.minStars >= 10 ? "m" : exslotShip.minStars)
        : "",
    };
  };

  /** Equippable gear types and gears, for the slots and the ex-slot. */
  const buildEquippable = (shipData) => {
    const equipTypes = KC3Master.equip_type(shipData.api_stype, shipData.api_id);
    const slots = equipTypes.map(equipTypeItem).filter(Boolean);
    if (equipTypes.length > 0) {
      KC3Master.equip_limit_gears(shipData.api_id).slice().sort(orderByType)
        .forEach((id) => slots.push(equipGearItem(id, false)));
    }
    const exslotTypes = KC3Master.equip_exslot_type(equipTypes, shipData.api_stype, shipData.api_id);
    const exslot = exslotTypes.map(equipTypeItem).filter(Boolean);
    if (exslotTypes.length > 0) {
      // specified items on exslot of specified ships (or stype/ctype)
      KC3Master.equip_exslot_ship(shipData.api_id)
        .filter((id) => KC3Master.equip_on_ship(shipData.api_id, id) & 2)
        .sort(orderByType)
        .forEach((id) => exslot.push(equipGearItem(id, true)));
    }
    return {
      slots: equipTypes.length > 0 ? slots : [],
      exslot: exslotTypes.length > 0 ? exslot : [],
    };
  };

  // #endregion

  // #region AACI and GUN FITS

  const buildAaciList = (shipData) => AntiAir.sortedPossibleAaciList(
    AntiAir.shipAllPossibleAACIs(shipData)
  ).map((aaciObj, idx) => {
    const titles = KC3Meta.aacitype(aaciObj.id);
    return {
      id: aaciObj.id,
      shipIcon: aaciObj.icons[0] > 0 ? KC3Meta.shipIcon(aaciObj.icons[0], undefined, false) : "",
      shipTitle: titles[0] || "",
      equips: aaciObj.icons.slice(1).map((icon, index) => {
        const equipIcon = String(icon).split(/[+-]/);
        return {
          src: KC3Meta.itemIcon(equipIcon[0], 1),
          alt: equipIcon[0],
          title: titles[index + 1] || "",
          sub: equipIcon.length > 1 ? {
            src: KC3Meta.itemIcon(equipIcon[1], 1),
            alt: equipIcon[1],
            cls: String(icon).indexOf("-") > -1 ? "minusIcon" : "plusIcon",
          } : null,
        };
      }),
      fixed: `+${aaciObj.fixed}`,
      modifier: `x${aaciObj.modifier}`,
      parity: (idx + 1) % 2 !== 0 ? "odd" : "even",
    };
  });

  const fitClass = (value) => ["fit_penalty", "fit_neutral", "fit_bonus"][Math.sign(value) + 1];
  const fitText = (value) => (value > 0 ? "+" : "") + value;

  const buildGunfits = (shipId) => {
    const gunfits = KC3Meta.sortedGunfits(shipId);
    if (!gunfits) {
      return [];
    }
    let lastWeightClass = "";
    let isOdd = false;
    return gunfits.map((gunfitObj) => {
      if (lastWeightClass !== gunfitObj.weight) {
        isOdd = !isOdd;
        lastWeightClass = gunfitObj.weight;
      }
      const name = gearName(gunfitObj.id);
      return {
        gearId: gunfitObj.id,
        name: `[${gunfitObj.id}] ${name}`,
        title: name,
        unknown: gunfitObj.unknown === true,
        day: fitText(gunfitObj.day),
        dayClass: fitClass(gunfitObj.day),
        night: fitText(gunfitObj.night),
        nightClass: fitClass(gunfitObj.night),
        rowClass: `${gunfitObj.weight} ${isOdd ? "odd" : "even"}`,
      };
    });
  };

  // #endregion

  // #region GEAR BONUSES

  const mergeCtypesInNations = (defMap) => Object.keys(defMap).reduce((arr, key) => (
    arr.push(...KC3Meta.ctypesByCountryName(key)), arr
  ), []);

  const checkBonusExtraRequirements = (bonusDef, shipId, originId, ctype, stype) => {
    if (bonusDef.excludes && bonusDef.excludes.includes(shipId)) { return false; }
    if (bonusDef.excludeOrigins && bonusDef.excludeOrigins.includes(originId)) { return false; }
    if (bonusDef.excludeClasses && bonusDef.excludeClasses.includes(ctype)) { return false; }
    if (bonusDef.excludeStypes && bonusDef.excludeStypes.includes(stype)) { return false; }
    if (bonusDef.remodel || bonusDef.remodelCap) {
      const remodelGroup = RemodelDb.remodelGroup(shipId);
      if (remodelGroup.indexOf(shipId) < bonusDef.remodel) { return false; }
      if (remodelGroup.indexOf(shipId) > bonusDef.remodelCap) { return false; }
    }
    if (bonusDef.stypes && !bonusDef.stypes.includes(stype)) { return false; }
    if (bonusDef.origins && !bonusDef.origins.includes(originId)) { return false; }
    if (bonusDef.ids && !bonusDef.ids.includes(shipId)) { return false; }
    return true;
  };

  const checkByShipBonusDef = (bonusDef, shipId, originId, stype, ctype, gearType2) => {
    const equipTypes = KC3Master.equip_type(stype, shipId);
    if (Array.isArray(gearType2)
      ? gearType2.some((id) => equipTypes.includes(id))
      : equipTypes.includes(gearType2)) {
      if (bonusDef.ids && !bonusDef.ids.includes(shipId)) { return false; }
      if (bonusDef.excludes && bonusDef.excludes.includes(shipId)) { return false; }
      if (bonusDef.origins && !bonusDef.origins.includes(originId)) { return false; }
      if (bonusDef.excludeOrigins && bonusDef.excludeOrigins.includes(originId)) { return false; }
      if (bonusDef.stypes && !bonusDef.stypes.includes(stype)) { return false; }
      if (bonusDef.excludeStypes && bonusDef.excludeStypes.includes(stype)) { return false; }
      if (bonusDef.classes && !bonusDef.classes.includes(ctype)) { return false; }
      if (bonusDef.excludeClasses && bonusDef.excludeClasses.includes(ctype)) { return false; }
      return true;
    }
    return false;
  };

  const checkByShipBonusRequirements = (byShip, shipId, originId, stype, ctype, gearType2) =>
    ensureArray(byShip).some((bonusDef) => checkByShipBonusDef(bonusDef, shipId, originId, stype, ctype, gearType2));

  const addObjects = (obj1, obj2) => {
    for (const key in obj2) {
      obj1[key] = obj1[key] ? obj1[key] + obj2[key] : obj2[key];
    }
    return obj1;
  };

  const gearType2Of = (mstId) => mstId.startsWith("t3_")
    ? KC3Meta.itemTypesByType3(Number(mstId.substr(3)))
    : mstId.startsWith("t2_")
      ? Number(mstId.substr(3))
      : Number.isInteger(Number(mstId))
        ? KC3Master.slotitem(mstId).api_type[2]
        : 0;

  const toStats = (stats) => Object.keys(stats || {})
    .filter((stat) => !!stats[stat])
    .map((stat) => ({
      key: stat,
      icon: KC3Meta.statIconByApi(stat),
      title: KC3Meta.statNameTerm(stat, true),
      text: (stats[stat] > 0 ? "+" : "") + stats[stat],
    }));

  const synergyIcon = (flag) => {
    const match = Constants.SYNERGY_ICONS.find(([names]) => names.some((name) => flag.includes(name)));
    return match ? match[1] : 0;
  };

  /** Icon, id label, name and title of a bonus gear, gear type (`t2_`) or icon type (`t3_`). */
  const bonusGearHeader = (mstId) => {
    const allGears = KC3Master.all_slotitems();
    const matchedNames = (typeIndex, typeId) => Object.keys(allGears).filter(
      (id) => !KC3Master.isAbyssalGear(id) && allGears[id].api_type[typeIndex] == typeId
    ).map((id) => KC3Meta.gearName(allGears[id].api_name)).join("\n");
    if (mstId.startsWith("t2_")) {
      const typeId = mstId.substr(3);
      const firstIconId = KC3Meta.itemIconsByType2(typeId)[typeId === 4 ? 1 : 0];
      return {
        idLabel: `[T${typeId}]`,
        icon: KC3Meta.itemIcon(firstIconId),
        iconAlt: firstIconId,
        name: KC3Meta.gearTypeName(2, typeId),
        nameTitle: matchedNames(2, typeId),
      };
    }
    if (mstId.startsWith("t3_")) {
      const iconId = mstId.substr(3);
      return {
        idLabel: `[I${iconId}]`,
        icon: KC3Meta.itemIcon(iconId),
        iconAlt: iconId,
        name: KC3Meta.gearTypeName(3, iconId),
        nameTitle: matchedNames(3, iconId),
      };
    }
    const master = KC3Master.slotitem(mstId);
    const name = KC3Meta.gearName(master.api_name);
    return {
      idLabel: `[${mstId}]`,
      gearId: Number(mstId),
      icon: KC3Meta.itemIcon(master.api_type[3]),
      iconAlt: mstId,
      name,
      nameTitle: name,
    };
  };

  const buildSynergy = (syn, synergyList) => {
    const flags = syn.flags.map((flag) => {
      let idList = synergyList[flag + "Ids"];
      const minus = flag.endsWith("Nonexist");
      if (minus) {
        idList = synergyList[flag.replace(/Nonexist$/, "Ids")];
      }
      return {
        key: flag,
        icon: KC3Meta.itemIcon(synergyIcon(flag)),
        minus,
        name: (idList && idList.length === 1)
          ? gearName(idList[0])
          : KC3Meta.term(flag.toCamelCase(true)),
        title: Array.isArray(idList)
          ? idList.map((id) => `[${id}] ${gearName(id)}`).join("\n")
          : "",
      };
    });
    const rows = [];
    let distinct = false;
    if (syn.single || syn.distinct || syn.multiple) {
      distinct = !!syn.distinct;
      rows.push({ kind: "count", stats: toStats(syn.single || syn.distinct || syn.multiple) });
    } else if (syn.byCount) {
      Object.keys(syn.byCount).forEach((number) => {
        if (isNaN(parseInt(number))) {
          return;
        }
        rows.push({
          kind: "count",
          count: `x${number}`,
          icon: KC3Meta.itemIcon(synergyIcon(syn.byCount.gear)),
          stats: toStats(syn.byCount[number]),
        });
      });
    }
    if (syn.byStars) {
      Object.keys(syn.byStars).forEach((number) => {
        if (isNaN(parseInt(number))) {
          return;
        }
        rows.push({ kind: "level", level: starLabel(number), stats: toStats(syn.byStars[number]) });
      });
    }
    return { flags, distinct, rows };
  };

  /**
   * Visible equipment bonuses of a ship.
   * @param {Object} shipData - Master data.
   * @returns {Object[]} Bonus gears with their stat rows and synergies.
   */
  const buildBonusList = (shipData) => {
    const shipId = shipData.api_id;
    const stype = shipData.api_stype;
    const ctype = shipData.api_ctype;
    const shipOriginId = RemodelDb.originOf(shipId);
    const bonusDefs = KC3Gear.explicitStatsBonusGears();
    const synergyList = bonusDefs.synergyGears;
    const bonusList = [];
    for (const mstId in bonusDefs) {
      const def = bonusDefs[mstId];
      let bonus = {};
      const isMstIdDigits = Number.isInteger(Number(mstId));
      // Skip equipment cannot be equipped by current ship
      if (isMstIdDigits && !KC3Master.equip_on_ship(shipId, mstId)) { continue; }
      const gearType2 = gearType2Of(mstId);
      if (def.byClass && Object.keys(def.byClass).includes(String(ctype))) {
        bonus = Object.assign(bonus, def);
      } else if (def.byNation && mergeCtypesInNations(def.byNation).includes(ctype)) {
        bonus = Object.assign(bonus, def);
      } else if (def.byShip && checkByShipBonusRequirements(def.byShip, shipId, shipOriginId, stype, ctype, gearType2)) {
        bonus = Object.assign(bonus, def);
      }
      if (Object.notEmpty(bonus)) {
        bonus.id = mstId;
        bonusList.push(bonus);
      }
    }
    const result = [];
    bonusList.forEach((gear) => {
      let found = false, totalStats = {}, bonusStats = {}, classBonus = [];
      const synergyGear = [], starBonus = {}, countBonus = [];

      // Class (and nation) bonuses
      if (gear.byClass && Object.keys(gear.byClass).includes(String(ctype))) {
        classBonus = gear.byClass[ctype];
        if (typeof classBonus !== "object") { classBonus = gear.byClass[classBonus]; }
        classBonus = ensureArray(classBonus);
      }
      if (gear.byNation) {
        let nationBonus = gear.byNation[KC3Meta.countryNameByCtype(ctype)];
        if (typeof nationBonus === "string") { nationBonus = gear.byNation[nationBonus]; }
        if (typeof nationBonus === "number") { nationBonus = gear.byClass[nationBonus]; }
        nationBonus = !nationBonus ? [] : ensureArray(nationBonus);
        classBonus.push(...nationBonus);
      }
      if (classBonus.length > 0) {
        classBonus.forEach((bonus) => {
          if (checkBonusExtraRequirements(bonus, shipId, shipOriginId, ctype, stype)) {
            found = true;
            if (bonus.minCount) {
              countBonus.push(bonus);
            } else if (!bonus.minStars) {
              // TODO: for all following `.single || .multiple`, should merge them instead of OR, and show a 'one-time' indicator
              bonusStats = bonus.single || bonus.multiple;
              totalStats = addObjects(totalStats, bonusStats);
            } else {
              starBonus[bonus.minStars] = {};
            }
            if (bonus.synergy) { synergyGear.push(bonus.synergy); }
          }
        });
        // Improvement bonuses
        for (const minStar in starBonus) {
          starBonus[minStar] = Object.assign({}, totalStats);
          for (const bonusDef of classBonus) {
            if (bonusDef.minStars <= minStar
              && checkBonusExtraRequirements(bonusDef, shipId, shipOriginId, ctype, stype)) {
              bonusStats = bonusDef.single || bonusDef.multiple;
              starBonus[minStar] = addObjects(starBonus[minStar], bonusStats);
            }
          }
        }
      }
      // Ship bonuses
      if (gear.byShip) {
        const gearType2 = gearType2Of(gear.id);
        const list = ensureArray(gear.byShip).filter((bonusDef) =>
          checkByShipBonusDef(bonusDef, shipId, shipOriginId, stype, ctype, gearType2));
        list.forEach((shipBonus) => {
          found = true;
          if (shipBonus.minCount) {
            countBonus.push(shipBonus);
          } else if (!shipBonus.minStars) {
            bonusStats = shipBonus.single || shipBonus.multiple;
            totalStats = addObjects(totalStats, bonusStats);
          } else {
            starBonus[shipBonus.minStars] = {};
          }
          if (shipBonus.synergy) { synergyGear.push(shipBonus.synergy); }
        });
        // Improvement bonuses
        if (list.length) {
          for (const minStar in starBonus) {
            starBonus[minStar] = Object.assign({}, totalStats);
            // redo star bonuses from class if any, due to overwritten by new total stats of previous line
            for (const bonusDef of classBonus) {
              if (bonusDef.minStars <= minStar
                && checkBonusExtraRequirements(bonusDef, shipId, shipOriginId, ctype, stype)) {
                bonusStats = bonusDef.single || bonusDef.multiple;
                starBonus[minStar] = addObjects(starBonus[minStar], bonusStats);
              }
            }
            for (const bonusDef of list) {
              if (bonusDef.minStars <= minStar) {
                bonusStats = bonusDef.single || bonusDef.multiple;
                starBonus[minStar] = addObjects(starBonus[minStar], bonusStats);
              }
            }
          }
        }
      }
      if (!found) {
        return;
      }
      const header = bonusGearHeader(gear.id);
      const rows = [];
      if (Object.notEmpty(totalStats)) {
        rows.push({ kind: "level", level: "", stats: toStats(totalStats) });
      }
      countBonus.forEach((bonus) => rows.push({
        kind: "count",
        count: `x${bonus.minCount}~`,
        icon: header.icon,
        marker: bonus.single ? "one-time" : bonus.multiple ? "stacked" : "",
        stats: toStats(bonus.single || bonus.multiple),
      }));
      Object.keys(starBonus).forEach((level) => rows.push({
        kind: "level",
        level: starLabel(level),
        stats: toStats(starBonus[level]),
      }));
      const synergies = [];
      synergyGear.forEach((synergy) => ensureArray(synergy).forEach((syn) => {
        synergies.push(buildSynergy(syn, synergyList));
      }));
      result.push(Object.assign({ key: gear.id, rows, synergies }, header));
    });
    return result;
  };

  // #endregion

  return {
    mergedShip,
    cgListTypes,
    buildEquippable,
    buildAaciList,
    buildGunfits,
    buildBonusList,
  };
})();
