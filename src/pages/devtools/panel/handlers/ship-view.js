/* global KC3PanelApp */

/**
 * The values to show for one ship, the same for all themes and all ship box layouts.
 * Plain values only: bars are ratios (0 to 1), each layout chooses its own length.
 */
KC3PanelApp.shipView = (() => {
  "use strict";

  // #region CONSTANTS

  /** HP state by the upper limit of the HP ratio */
  const HP_STATES = [
    [0.25, "hp_taiha"],
    [0.5, "hp_chuuha"],
    [0.75, "hp_shouha"],
    [Infinity, "hp_normal"],
  ];

  /** Morale circle by the lower limit of the morale, first match wins; the colors are in css/vars.css */
  const MORALE_STATES = [
    // 2 more sparkles in game
    [71, "var(--theme-morale-sparkle)", "morale_sparkle glowing strongplus"],
    // 1 more sparkle in game
    [58, "var(--theme-morale-sparkle)", "morale_sparkle glowing strong"],
    // Sparkle, gets a buff
    [53, "var(--theme-morale-sparkle)", "morale_sparkle glowing"],
    // Sparkle in game
    [50, "var(--theme-morale-sparkle)", "morale_sparkle"],
    // Regular state
    [40, "var(--theme-morale-normal)", "morale_normal"],
    // Mamiya or Irako usable, debuff below 33
    [30, "var(--theme-morale-mamiya)", "morale_mamiya"],
    // Orange face, debuff
    [20, "var(--theme-morale-orange)", "morale_orange"],
    // Red face, heavy debuff
    [-Infinity, "var(--theme-morale-red)", "morale_red"],
  ];

  /** MVP icon: a capable prediction, an incapable prediction, or a real result */
  const MVP_VIEWS = {
    chosen: { src: "/assets/img/ui/mvp.png", style: { opacity: 0.7, filter: "brightness(1.2)" } },
    candidate: { src: "/assets/img/ui/mdp.png", style: { opacity: 0.7, filter: "brightness(0.8)" } },
    result: { src: "/assets/img/ui/mvp.png", style: {} },
  };

  /** Slot size state by the upper limit of the slot ratio; Moonlight uses the long names */
  const SLOT_STATES = [
    [0, "empty slot_size_empty"],
    [0.25, "taiha slot_size_taiha"],
    [0.5, "chuuha slot_size_chuuha"],
    [0.75, "shouha slot_size_shouha"],
    [Infinity, "slot_size_full"],
  ];

  const GEAR_GODDESS = 43;
  const GEAR_STAR_SHELL = 101;
  const GEAR_ROSA_K2 = 274;
  const GEARS_SMOKE = [
    500,
    501,
  ];

  /** Anti-air effect types of the 12cm 30tube Rocket Launcher K2 */
  const ROSA_K2_EFFECTS = [
    4,
    6,
  ];

  /** Gear boxes that a ship box always has */
  const GEAR_BOXES_MIN = 4;

  /** Icons in the tooltip of the fuel and ammo bars */
  const SUPPLY_ICON_STYLE = "width: 15px; height: 15px; margin-top: -3px; margin-right: 4px";

  // #endregion CONSTANTS

  /** The state of the first limit that is not below the value. */
  const stateBelow = (states, value) => states.find(([limit]) => value <= limit)[1];

  /**
   * Improvement stars of a gear.
   * @param {number} stars
   * @returns {string} empty without improvement
   */
  KC3PanelApp.starText = (stars) => {
    if (!(stars > 0)) {
      return "";
    }
    return stars >= 10 ? "★" : String(stars);
  };

  // #region HP

  /**
   * Tooltip of the HP text: HP left to taiha and chuuha.
   * @param {Object} ship
   * @returns {string}
   */
  const hpTextTitle = (ship) => {
    const [hp, hpMax] = ship.hp;
    const leftText = (limit, term) =>
      KC3Meta.term(hp > limit ? term + "Left" : term).format(limit, hp - limit);
    return [
      leftText(Math.floor(0.25 * hpMax), "PanelTaihaHp"),
      leftText(Math.floor(0.5 * hpMax), "PanelChuuhaHp"),
      KC3Meta.term("PanelOverkillTaihaRate").format(ship.overkillTaihaRate()),
    ].join("\n");
  };

  /**
   * Tooltip of the HP bar: repair time and cost.
   * Uses the predicted HP for a fleet in battle, if the battle info is on.
   * @param {Object} ship
   * @returns {string}
   */
  const hpBoxTitle = (ship) => {
    const sentFleets = KC3SortieManager.isCombinedSortie() ? [1, 2] : [KC3SortieManager.fleetSent];
    const isAfterHpUsed = ConfigManager.info_battle
      && KC3SortieManager.isOnSortie()
      && sentFleets.includes(ship.onFleet());
    const times = ship.repairTime(isAfterHpUsed);
    if (!(times.docking > 0)) {
      return KC3Meta.term("PanelNoRepair");
    }
    const cost = ship.calcRepairCost(isAfterHpUsed ? ship.afterHp[0] : 0);
    const akashiText = times.akashi > 0
      ? String(times.akashi).toHHMMSS()
      : KC3Meta.term("PanelCantRepair");
    return [
      KC3Meta.term("PanelDocking") + ": " + String(times.docking).toHHMMSS(),
      KC3Meta.term("PanelAkashi") + ": " + akashiText,
      KC3Meta.term("PanelRepairCost").format(cost.fuel, cost.steel),
    ].join("\n");
  };

  /**
   * HP text and bar, with the predicted result of the battle.
   * @param {Object} ship
   * @returns {Object}
   */
  const hpView = (ship) => {
    const [hp, hpMax] = ship.hp;
    const [hpAfter, hpAfterMax] = ship.afterHp;
    // A sunk ship has a negative HP, and CSS ignores a negative width
    const ratio = Math.max(hp / hpMax, 0);
    const afterRatio = hpAfter / hpAfterMax;
    const isRepairing = PlayerManager.repairShips.indexOf(ship.rosterId) > -1;
    const isPredicted = !!ConfigManager.info_battle && hp !== hpAfter;
    const isStamped = isPredicted && ConfigManager.info_btstamp && afterRatio <= 0;

    let state = stateBelow(HP_STATES, ratio);
    if (ship.didFlee) {
      state = "hp_fcf";
    }
    if (isRepairing) {
      state = "hp_repairing";
    }
    const difference = hpAfter - hp;
    return {
      // An already sunk ship has a negative HP and no prediction
      text: String(isPredicted && hp > 0 ? hpAfter : hp),
      textMax: "/" + hpMax,
      textTitle: hpTextTitle(ship),
      differenceText: isPredicted && hp > 0 ? (difference > 0 ? "+" : "") + difference : "",
      ratio,
      state,
      isPredicted,
      isRepairing,
      isStamped,
      afterRatio: isPredicted ? Math.max(afterRatio, 0) : 0,
      afterState: isPredicted && !isStamped ? stateBelow(HP_STATES, afterRatio) : "",
      boxTitle: hpBoxTitle(ship),
    };
  };

  // #endregion HP

  // #region GEAR

  /**
   * Marks a gear that the current battle used.
   * @param {Object} ship
   * @param {Object} flags - see `shipView`
   * @returns {function(number, number): boolean} by damecon position (0 = ex-slot) and gear master id
   */
  const usedGearCheck = (ship, flags) => {
    if (!ConfigManager.info_battle) {
      return () => false;
    }
    const isRosaK2Used = flags.noAirBombingDamage === true
      && ROSA_K2_EFFECTS.includes(ship.estimateAntiAirEffectType()[0]);
    const dameConPosition = (flags.dameConConsumed || {}).pos;
    return (position, masterId) => dameConPosition === position
      || (!!flags.isStarShellUsed && masterId === GEAR_STAR_SHELL)
      || (isRosaK2Used && masterId === GEAR_ROSA_K2)
      || (!!flags.hasSmoke && GEARS_SMOKE.includes(masterId));
  };

  /**
   * Icon values of a gear.
   * @param {Object} gear
   * @param {boolean} isUsed - used in the current battle
   * @returns {Object}
   */
  const gearIconView = (gear, isUsed) => ({
    gearId: gear.itemId,
    masterId: gear.masterId,
    icon: KC3Meta.itemIcon(gear.master().api_type[3]),
    stars: KC3PanelApp.starText(gear.stars),
    isGoddess: gear.masterId === GEAR_GODDESS,
    isUsed,
  });

  /**
   * The ex-slot.
   * @param {Object} ship
   * @param {Function} isUsed - see `usedGearCheck`
   * @returns {?Object} null if the ex-slot is not open; `icon` is empty if it has no gear
   */
  const exSlotView = (ship, isUsed) => {
    const gear = ship.exItem();
    if (gear.exists() && !gear.isDummy()) {
      return gearIconView(gear, isUsed(0, gear.masterId));
    }
    return ship.ex_item === -1 ? { icon: "", stars: "" } : null;
  };

  /**
   * Plane count of a slot.
   * @param {Object} ship
   * @param {number} slot - from 0
   * @param {?Object} gear
   * @returns {{text: string, title: ?string, classes: string[]}}
   */
  const slotSizeView = (ship, slot, gear) => {
    const types = (gear && gear.master().api_type) || [];
    const size = ship.slotSize(slot);
    if (!(size > 0) && !KC3GearManager.carrierBasedAircraftType3Ids.includes(types[3])) {
      return { text: "", title: null, classes: [] };
    }
    // A Large Flying Boat forces the slot size to 1
    const sizeMax = types[2] === 41 ? 1 : ship.slotCapacity(slot);
    const sizeMaster = ship.slotCapacity(slot, true);
    const isExpanded = sizeMax > sizeMaster;
    let title = null;
    if (size < sizeMax) {
      title = "{0} /{1}".format(size, sizeMax);
    } else if (isExpanded) {
      title = "{0} /{1}".format(sizeMax, sizeMaster);
    }
    return {
      text: String(size),
      title,
      classes: [
        isExpanded ? "expand slot_expanded" : "",
        stateBelow(SLOT_STATES, size / (sizeMax || 1)),
      ],
    };
  };

  /**
   * One gear box.
   * @param {Object} ship
   * @param {number} slot - from 0
   * @param {Function} isUsed - see `usedGearCheck`
   * @returns {Object}
   */
  const gearView = (ship, slot, isUsed) => {
    const isOpen = slot < ship.slotnum;
    if (!isOpen) {
      return { slot, isOpen, icon: "" };
    }
    if (!(ship.items[slot] > 0)) {
      return { slot, isOpen, icon: "", isEmpty: true, size: slotSizeView(ship, slot, null) };
    }
    const gear = KC3GearManager.get(ship.items[slot]);
    if (gear.isDummy()) {
      // Not in the gear list yet
      return { slot, isOpen, isUnknown: true, icon: "/assets/img/ui/empty.png", size: { text: "00", title: null, classes: [] } };
    }
    return Object.assign(gearIconView(gear, isUsed(slot + 1, gear.masterId)), {
      slot,
      isOpen,
      ace: gear.ace > 0 ? gear.ace : 0,
      planes: ship.slotSize(slot),
      size: slotSizeView(ship, slot, gear),
    });
  };

  // #endregion GEAR

  // #region SHIP

  /**
   * Color tag of the event ship lock, planned or real.
   * @param {Object} ship
   * @returns {?{text: string, tagId: number, isLocked: boolean}}
   */
  const lockTagView = (ship) => {
    // The last plan wins, as on the Strategy Room locking page
    const plannedTag = JSON.parse(localStorage.lock_plan || "[]").reduce((found, plan, index) =>
      Array.isArray(plan) && plan.includes(ship.rosterId) ? index + 1 : found, 0);
    const tagId = ship.sally || plannedTag;
    if (!(tagId > 0)) {
      return null;
    }
    return {
      tagId,
      text: String(ship.sally || ""),
      isLocked: ship.sally > 0,
    };
  };

  const mvpView = (ship) => {
    if (!ship.mvp) {
      return null;
    }
    const prediction = MVP_VIEWS[ship.mvp];
    if (!prediction) {
      return MVP_VIEWS.result;
    }
    return ConfigManager.info_btmvp ? prediction : null;
  };

  const moraleView = (ship) => {
    const [, color, classes] = MORALE_STATES.find(([limit]) => ship.morale >= limit);
    return { value: ship.morale, color, classes };
  };

  /**
   * Level, with the next remodel and the leveling goal in the tooltip.
   * @param {Object} ship
   * @returns {{value: number, title: string, isGoaled: boolean}}
   */
  const levelView = (ship) => {
    const remodelLevel = ship.master().api_afterlv;
    const goal = KC3Calc.getShipLevelingGoal(ship);
    const lines = [];
    if (remodelLevel) {
      lines.push(ship.level >= remodelLevel
        ? KC3Meta.term("PanelPossibleRemodel")
        : KC3Meta.term("PanelNextRemodelLv").format(remodelLevel));
    }
    if (isFinite(goal.battlesLeft) && goal.battlesLeft > 0) {
      lines.push(KC3Meta.term("PanelNextLvGoalLeft").format(
        goal.targetLevel, goal.battlesLeft, goal.baseExp || goal.baseExpPerBattles
      ));
    }
    return {
      value: ship.level,
      title: lines.join("\n"),
      isGoaled: ship.level >= goal.targetLevel,
    };
  };

  /**
   * The tooltip of the fuel and ammo bars: one line with an icon for each resource.
   * @param {{fuel: number, ammo: number, bauxite: number}} cost - to resupply the ship
   * @param {number} fuelMax
   * @param {number} ammoMax
   * @param {boolean} isMarried
   * @returns {string} HTML
   */
  const supplyTip = (cost, fuelMax, ammoMax, isMarried) => {
    const line = (name, text) => `<img src="/assets/img/client/${name}.png" style="${SUPPLY_ICON_STYLE}">${text}`;
    const costText = (value, max) => (value > 0 ? `+${value} ➤${max}` : max);
    return [
      line("fuel", costText(cost.fuel, fuelMax)),
      line("ammo", costText(cost.ammo, ammoMax)),
      cost.bauxite > 0 ? line("bauxite", `+${cost.bauxite}`) : "",
      isMarried && (cost.fuel > 0 || cost.ammo > 0) ? KC3Meta.term("PanelResupplyMarriedHint").trim() : "",
    ].filter(Boolean).join("\n");
  };

  /**
   * Tooltip of the remaining exp: what the number is, and the total exp.
   * @param {Object} ship
   * @returns {string}
   */
  const expTip = (ship) => [
    ["SettingsHQExpLeft", ship.exp[1]],
    ["SettingsHQExpTotal", ship.exp[0]],
  ].map(([term, value]) => `${KC3Meta.term(term)}: ${KC3Meta.formatNumber(value)}`).join("\n");

  /**
   * Fuel and ammo, and the resupply cost.
   * @param {Object} ship
   * @returns {{fuel: number, ammo: number, tip: string, barsTitle: string}} fuel and ammo are ratios
   */
  const supplyView = (ship) => {
    const { api_fuel_max: fuelMax, api_bull_max: ammoMax } = ship.master();
    const fuel = ship.fuel / fuelMax;
    const ammo = ship.ammo / ammoMax;
    const cost = ship.calcResupplyCost(-1, -1, true);
    const costText = KC3Meta.term("PanelResupplyCosts").format(
      "+{0} ➤{1}".format(cost.fuel, fuelMax),
      "+{0} ➤{1}".format(cost.ammo, ammoMax),
      cost.bauxite,
      ship.isMarried() ? KC3Meta.term("PanelResupplyMarriedHint") : ""
    );
    return {
      fuel,
      ammo,
      tip: supplyTip(cost, fuelMax, ammoMax, ship.isMarried()),
      barsTitle: KC3Meta.term("PanelCombinedShipBarsHint")
        .format(ship.exp[1], Math.ceil(fuel * 100), Math.ceil(ammo * 100))
        + "\n" + costText,
    };
  };

  /**
   * The ship icon, damaged if the prediction says so and the setting is on.
   * @param {Object} ship
   * @param {boolean} isPredicted
   * @returns {string}
   */
  const iconUrl = (ship, isPredicted) => (isPredicted && ConfigManager.info_chuuha_icon
    ? KC3Ship.shipIcon(ship.masterId, ship.hp[1], ship.afterHp[0])
    : ship.shipIcon());

  /**
   * State classes of the ship box root. `state_*` has the state of the HP bar and of its prediction.
   * @param {Object} ship
   * @param {Object} hp - see `hpView`
   * @param {Object} flags - see `shipView`
   * @returns {Object} Vue class object
   */
  const boxClasses = (ship, hp, flags) => ({
    [hp.state.replace("hp_", "state_")]: true,
    [hp.afterState.replace("hp_", "state_")]: !!hp.afterState,
    sWife: ship.level >= 100,
    sSalt: ConfigManager.salt_list.includes(ship.master().kc3_bship),
    sLock: ConfigManager.lock_list.includes(ship.rosterId) && !ship.lock,
    hp_repairing: hp.isRepairing,
    hp_fcf: hp.state === "hp_fcf",
    hp_taiha: hp.state === "hp_taiha",
    akashiMark: !hp.isRepairing && ship.akashiMark,
    nosakiMark: !hp.isRepairing && ship.nosakiMark,
    "ship-stamp": hp.isStamped,
    special_cutin: !!flags.isSpecialCutin,
  });

  // #endregion SHIP

  /**
   * @param {number} rosterId
   * @param {Object} [flags] - marks of the current battle: dameConConsumed, isStarShellUsed,
   *   noAirBombingDamage, hasSmoke, isSpecialCutin
   * @returns {Object}
   */
  return (rosterId, flags = {}) => {
    const ship = KC3ShipManager.get(rosterId);
    const hp = hpView(ship);
    const isUsed = usedGearCheck(ship, flags);
    const gearCount = Math.max(ship.slotnum, GEAR_BOXES_MIN);
    return {
      rosterId,
      masterId: ship.masterId,
      name: ship.name(),
      type: ship.stype(false, true),
      typeTitle: ship.stypeTitle(),
      icon: iconUrl(ship, hp.isPredicted),
      classes: boxClasses(ship, hp, flags),
      stampTitle: hp.isStamped
        ? KC3Meta.term(KC3SortieManager.isPvP() ? "PredictionStampPvP" : "PredictionStampSortie")
        : null,
      hp,
      hasAkashiRepair: !!ship.akashiMark,
      morale: moraleView(ship),
      level: levelView(ship),
      expRatio: ship.exp[2] / 100,
      expNext: String(KC3Meta.formatNumber(ship.exp[1])),
      expTip: expTip(ship),
      supply: supplyView(ship),
      slotCount: ship.slotnum,
      gears: Array.from({ length: gearCount }, (_, slot) => gearView(ship, slot, isUsed)),
      exSlot: exSlotView(ship, isUsed),
      mvp: mvpView(ship),
      lockTag: lockTagView(ship),
      ribbon: KC3PanelApp.constants.DEBUG.ribbon || ship.ribbonType(),
    };
  };
})();
