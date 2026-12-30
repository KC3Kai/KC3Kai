/* global KC3PanelApp */

KC3PanelApp.landBases = (() => {
  "use strict";

  const { store, keepEqual, keepEqualItems, fleetSelect } = KC3PanelApp;

  // #region CONSTANTS

  /** Plane states of the API */
  const PLANE_READY = 1;
  const PLANE_MOVING = 2;

  /** Morale icon by plane condition of the API */
  const PLANE_MORALE_ICONS = [
    "4",
    "3",
    "2",
    "1",
  ];

  /** Morale icon by the worst condition of all bases */
  const BASE_MORALE_ICONS = [
    "",
    "3",
    "2",
    "1",
  ];

  // #endregion CONSTANTS

  // #region STATUS

  /**
   * Resupply and sortie costs. The columns are fuel, ammo, steel and bauxite.
   * @returns {string} HTML
   */
  const costHtml = () => {
    const supply = KC3Calc.getLandBasesResupplyCost();
    const sortie = KC3Calc.getLandBasesSortieCost();
    const term = (key) => KC3Meta.term(key);
    const rows = [
      [term("PanelCostResupply"), supply.fuel, supply.ammo, "", supply.bauxite],
      [term("PanelCostLbasSortie"), sortie.fuel, sortie.ammo],
    ];
    if (sortie.steel) {
      rows.push(["\u2003" + term("PanelCostJet"), "", "", sortie.steel]);
    }
    return KC3PanelApp.tooltips.iconTableHtml("", KC3PanelApp.constants.ICONS_RESOURCE, rows);
  };

  /** The reminders while the panel shows the land bases. */
  const statusView = (isSupplied, condition) => {
    const isTired = condition > 1;
    return {
      supply: {
        text: KC3Meta.term(isSupplied ? "PanelSupplied" : "PanelNotSupplied"),
        state: isSupplied ? "good" : "bad",
        icon: isSupplied ? "/assets/img/ui/check.png" : "/assets/img/ui/sunk.png",
      },
      morale: {
        text: KC3Meta.term(isTired ? "PanelLbasCondBad" : "PanelGoodMorale"),
        state: isTired ? "bad" : "good",
        icon: `/assets/img/client/morale/${BASE_MORALE_ICONS[condition] || "3"}.png`,
        hasTimer: false,
      },
      repair: {
        text: KC3Meta.term("Placeholder"),
        state: "good",
        icon: "/assets/img/ui/check.png",
        isEnclosed: false,
        tip: "",
      },
      type: { text: KC3Meta.term("CombinedLbas"), icon: "/assets/img/ui/fleet_single.png", hasTip: false },
      support: null,
    };
  };

  /** States of the land base button, and the reminders if the land bases are shown. */
  const updateStatus = () => {
    const isSupplied = KC3Calc.isLandBasesSupplied();
    const condition = KC3Calc.getLandBasesWorstCond();
    store.lbasButton = keepEqual(store.lbasButton, {
      needsSupply: !isSupplied,
      badMorale: condition > 1,
    });
    if (store.selectedFleet !== fleetSelect.LBAS) {
      return;
    }
    KC3PanelApp.timers.stopMorale();
    KC3PanelApp.timers.update();
    store.status = ConfigManager.info_fleetstat
      ? keepEqual(store.status, statusView(isSupplied, condition))
      : null;
  };

  // #endregion STATUS

  // #region BASES

  const planeView = (base, plane) => {
    const gear = plane.api_state === 0 ? null : KC3GearManager.get(plane.api_slotid);
    if (!gear || gear.isDummy()) {
      return { state: 0 };
    }
    const isUnsupplied = plane.api_count < plane.api_max_count;
    const cost = isUnsupplied ? base.calcResupplyCost() : {};
    const imagePath = KC3Master.png_file(gear.masterId, "item_up", "slot");
    return {
      state: plane.api_state,
      isReady: plane.api_state === PLANE_READY,
      isMoving: plane.api_state === PLANE_MOVING,
      gearId: gear.itemId,
      masterId: gear.masterId,
      name: gear.name(),
      images: [
        // The panel has 3 digit names, the game has 4 digits
        `/assets/img/planes/${String(gear.masterId).padStart(3, "0")}.png`,
        KC3PanelApp.services.gameUrl("/kcs2/resources" + imagePath),
      ],
      icon: KC3Meta.itemIcon(gear.master().api_type[3]),
      stars: gear.stars,
      starText: KC3PanelApp.starText(gear.stars),
      ace: gear.ace,
      count: plane.api_count,
      countMax: plane.api_max_count,
      isUnsupplied,
      supplyTitle: isUnsupplied
        ? KC3Meta.term("PanelResupplyCosts").format(cost.fuel, cost.ammo, cost.bauxite, "")
        : null,
      moraleIcon: `/assets/img/client/morale/${PLANE_MORALE_ICONS[plane.api_cond] || "3"}.png`,
    };
  };

  const actionTitle = (base, action) => {
    if (action === "Sortie" && KC3SortieManager.isOnSortie() && Array.isArray(base.strikePoints)) {
      return "⇛ " + base.strikePoints.map((edge) =>
        KC3Meta.nodeLetter(KC3SortieManager.map_world, KC3SortieManager.map_num, edge)).join(", ");
    }
    if (action === "Defend") {
      return KC3Meta.term("LandBaseDefenseShotdown").format(base.shotdownRatio().formattedSlots);
    }
    return null;
  };

  const baseView = (base) => {
    const action = base.getActionTerm();
    const ship = base.toShipObject();
    const [airMin, airMax] = ship.fighterBounds(true);
    const interception = ship.interceptionPower();
    return {
      id: `${base.map}-${base.rid}`,
      map: base.map,
      name: base.name,
      level: base.level || 0,
      range: base.range,
      rangeTitle: `${base.rangeBase} + ${base.rangeBonus}`,
      action: KC3Meta.term("LandBaseAction" + action),
      actionKey: action,
      actionTitle: actionTitle(base, action),
      air: airMin ? `${airMin}~${airMax}` : KC3Meta.term("None"),
      interception: interception ? `≈${interception}` : KC3Meta.term("None"),
      interceptionTitle: interception && action === "Defend"
        ? KC3Calc.buildLandBaseHighAltitudeFighterPowerText(base.map, interception)
        : null,
      planes: base.planes.map((plane) => planeView(base, plane)),
    };
  };

  /** Newest world first */
  const sortedBases = () => PlayerManager.bases
    .filter((base) => base.rid !== -1)
    .sort((base, other) => other.map - base.map || base.rid - other.rid);

  /**
   * The tooltip of a plane in a land base.
   * @param {string} baseId - see `baseView`
   * @param {Object} plane - see `planeView`
   * @returns {string} HTML
   */
  const planeTip = (baseId, plane) => KC3GearManager.get(plane.gearId).htmlTooltip(
    plane.count, PlayerManager.bases.find((base) => `${base.map}-${base.rid}` === baseId)
  );

  // #endregion BASES

  KC3PanelApp.handlers.Lbas = () => {
    updateStatus();
    if (store.selectedFleet !== fleetSelect.LBAS) {
      return;
    }
    KC3PanelApp.tooltips.close(".airbase_list");
    store.bases = keepEqualItems(store.bases, sortedBases().map(baseView), "id");
  };

  return {
    updateStatus,
    costHtml,
    planeTip,
  };
})();
