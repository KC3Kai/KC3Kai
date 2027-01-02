/* global KC3PanelApp */

(() => {
  "use strict";

  const { store, activity } = KC3PanelApp;

  // #region FORMAT

  const signed = (value) => {
    if (value === 0) {
      return "±0";
    }
    return value > 0 ? `+${value}` : String(value);
  };

  const floor = (value, decimals) => Math.qckInt("floor", value, decimals);

  // #endregion FORMAT

  // #region VIEWS

  const gearView = (gear) => {
    if (!gear || !gear.exists()) {
      return { icon: "/assets/img/ui/empty.png", name: "", stars: 0 };
    }
    return {
      gearId: gear.itemId,
      masterId: gear.masterId,
      icon: KC3Meta.itemIcon(gear.master().api_type[3]),
      name: gear.name(),
      stars: gear.stars,
    };
  };

  const fitClass = (value) => {
    if (value === 0) {
      return "";
    }
    return value > 0 ? "fit_bonus" : "fit_penalty";
  };

  /** Accuracy of large guns by their weight. */
  const fitView = (fit, ship) => {
    if (fit === false) {
      return null;
    }
    const sideView = (value) => ({ text: signed(value), kind: fitClass(value) });
    return {
      isUnknown: fit.unknown === true,
      day: sideView(fit.day),
      night: sideView(fit.night),
      total: signed(floor(ship.shellingGunFitAccuracy(), 1)),
    };
  };

  /** Icon ids of an AACI gear: "1+2" is a gear with a condition, "1-2" without it. */
  const cutinIcons = (icons, titles) => icons.slice(1).flatMap((icon, index) => {
    const [main, extra] = String(icon).split(/[+-]/);
    const views = [
      { icon: KC3Meta.itemIcon(main, 1), title: titles[index + 1] || "" },
    ];
    if (extra !== undefined) {
      views.push({
        icon: KC3Meta.itemIcon(extra, 1),
        kind: icon.includes("-") ? "minusIcon" : "plusIcon",
      });
    }
    return views;
  });

  const cutinView = ({ id, icons, fixed, modifier }) => {
    const titles = KC3Meta.aacitype(id);
    return {
      id,
      shipIcon: icons[0] > 0 ? KC3Meta.shipIcon(icons[0], undefined, false) : "",
      shipTitle: titles[0] || "",
      gears: cutinIcons(icons, titles),
      fixed: `+${fixed}`,
      modifier: `x${modifier}`,
    };
  };

  /** Extra stats that some ships get from a gear. */
  const bonusView = (ship) => {
    const { bonusGears, stats } = ship.equipmentBonusGearAndStats();
    return {
      gears: bonusGears.map((gear) => Array(gear.count).fill({ icon: KC3Meta.itemIcon(gear.icon), title: gear.name })
        .concat(gear.synergyIcons.map((icon, index) => ({
          icon: KC3Meta.itemIcon(icon),
          title: gear.synergyNames[index],
        })))),
      stats: Object.entries(stats).filter(([, value]) => value !== 0).map(([key, value]) => ({
        key,
        icon: KC3Meta.statIcon(key),
        title: KC3Meta.statNameTerm(key) || key,
        text: `${value >= 0 ? "+" : ""}${value}`,
      })),
    };
  };

  const antiLandView = ({ enemy, dayPower, nightPower, modifiers, damagedPowers }) => ({
    enemy,
    icon: KC3Meta.abyssIcon(enemy),
    name: KC3Meta.abyssShipName(enemy),
    dayPower,
    nightPower,
    title: KC3Meta.term("PanelAntiLandPowerTip").format(
      floor(modifiers.antiLandModifier, 3), modifiers.antiLandAdditive,
      floor(modifiers.postCapAntiLandModifier, 3), modifiers.postCapAntiLandAdditive,
      damagedPowers[0], damagedPowers[1]
    ),
  });

  // #endregion VIEWS

  // #region EVENTS

  /** The ship of the event can be old: get the effects again from the new ship data. */
  const currentEffects = (data) => {
    if (!data.isShipObjInvalid) {
      return data;
    }
    const ship = KC3ShipManager.get(data.shipObj.rosterId);
    return ship.exists()
      ? ship.equipmentChangedEffects(ship.equipment(0), data.oldGearObj, data.shipOld, ship)
      : data;
  };

  /**
   * A gear of a ship changed. The event name is old: it now has all the gear effects.
   * @param {Object} data - see `KC3Ship.equipmentChangedEffects`
   */
  KC3PanelApp.handlers.GunFit = (data) => {
    // The player prepares an expedition
    if (store.tab === "expeditionPlanner") {
      return;
    }
    const effects = currentEffects(data);
    if (!effects.isShow) {
      if (store.tab === "activity") {
        activity.showTab("basic");
      }
      return;
    }
    const ship = effects.shipObj;
    // The stats in the event are from before the change
    const newShip = KC3ShipManager.get(ship.rosterId);
    activity.showResult("gear-effects", () => ({
      rosterId: ship.rosterId,
      masterId: ship.masterId,
      icon: KC3Meta.shipIcon(ship.masterId),
      name: ship.name(),
      level: ship.level,
      gear: gearView(effects.gearObj),
      fit: fitView(effects.gunFit, ship),
      aswPower: effects.oaswPower !== false && effects.gunFit === false ? floor(effects.oaswPower, 1) : null,
      cutins: effects.shipAacis.map(cutinView),
      bonus: effects.equipBonus && effects.equipBonus.isShow ? bonusView(newShip) : null,
      antiLand: effects.antiLandPowers
        ? newShip.shipPossibleAntiLandPowers().filter(({ enemy }) => enemy > 0).map(antiLandView)
        : [],
    }));
  };

  // #endregion EVENTS
})();
