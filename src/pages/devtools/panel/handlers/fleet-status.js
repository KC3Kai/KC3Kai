/* global KC3PanelApp */

/** Reminders for the shown fleet: supply, morale, damage, fleet type and support power. */
KC3PanelApp.fleetStatus = (() => {
  "use strict";

  const { store, fleetSelect } = KC3PanelApp;

  // #region CONSTANTS

  /** Fleet type term and icon by `PlayerManager.combinedFleet` */
  const TYPES = [
    { term: "CombinedNone", icon: "/assets/img/ui/fleet_single.png" },
    { term: "CombinedCarrier", icon: "/assets/img/ui/fleet_combined_carrier.png" },
    { term: "CombinedSurface", icon: "/assets/img/ui/fleet_combined_surface.png" },
    { term: "CombinedTransport", icon: "/assets/img/ui/fleet_combined_transport.png" },
  ];

  /** From this morale all ships get a buff */
  const MORALE_GREAT = 53;

  const ICON_CHECK = "/assets/img/ui/check.png";

  const ICON_BAD = "/assets/img/ui/sunk.png";

  const ICON_FLAGSHIP_TAIHA = "/assets/img/ui/estat_bossheavy.png";

  const ICON_FLAGSHIP_CHUUHA = "/assets/img/ui/estat_bossmodrt.png";

  const ICON_DAMECON = "/assets/img/ui/damecon.png";

  /** Fleet Command Facility */
  const GEAR_TYPE_FCF = 28;

  const TIP_ICON_STYLE = "width: 15px; height: 15px; margin-top: -3px; margin-right: 3px";

  // #endregion CONSTANTS

  // #region SUPPLY

  const isSelectedSent = () => {
    if (!KC3SortieManager.isOnSortie()) {
      return false;
    }
    if (KC3SortieManager.isCombinedSortie()) {
      return [1, 2, fleetSelect.COMBINED].includes(store.selectedFleet);
    }
    const sent = KC3SortieManager.fleetSent;
    return store.selectedFleet === sent || (sent <= 2 && store.selectedFleet === fleetSelect.COMBINED);
  };

  /** An expedition fleet must be full, if the setting is on. */
  const isExpeditionUnsupplied = ([fleet, escort]) => {
    if (escort || !ConfigManager.alert_supply_exped || fleet.isSupplied()) {
      return false;
    }
    const isSent = KC3SortieManager.isOnSortie() && KC3SortieManager.fleetSent === store.selectedFleet;
    return !isSent && store.selectedFleet > (PlayerManager.combinedFleet ? 2 : 1);
  };

  const supplyTitle = (fleets) => {
    const sum = (method) => Object.sumValuesByKey(...fleets.map((fleet) => fleet[method]()));
    const supply = sum("calcResupplyCost");
    const battle = sum("calcBattleCost");
    const repair = sum("calcRepairCost");
    const lines = [
      KC3Meta.term("PanelResupplyCosts").format(
        supply.fuel, supply.ammo, supply.bauxite,
        supply.hasMarried ? KC3Meta.term("PanelResupplyMarriedHint") : ""
      ),
      KC3Meta.term("PanelBattleConsumes").format(
        battle.fuel, battle.dayOnlyAmmo, battle.nightBattleAmmo,
        battle.airRaidFuel, battle.airRaidAmmo,
        battle.nightStartFuel, battle.nightStartAmmo,
        battle.aswFuel, battle.aswAmmo,
        battle.ambushFuel, battle.ambushAmmo,
        battle.aswAirFuel, battle.aswAirAmmo
      ),
    ];
    if (supply.steel) {
      lines.push(KC3Meta.term("PanelConsumedSteel").format(supply.steel));
    }
    if (repair.fuel || repair.steel) {
      lines.push(KC3Meta.term("PanelRepairCost").format(repair.fuel, repair.steel));
    }
    return lines.join("\n");
  };

  const supplyView = (fleets) => {
    const title = supplyTitle(fleets);
    const isNeeded = fleets.some((fleet) => fleet.needsSupply(false)) || isExpeditionUnsupplied(fleets);
    const isSent = isSelectedSent();
    const isSupplied = fleets.every((fleet) => fleet.isSupplied())
      || (isSent && KC3SortieManager.isFullySupplied());
    if (isSupplied && !isNeeded) {
      const isPlaneMissing = !isSent && fleets.some((fleet) => fleet.needsPlaneSupply());
      return {
        text: KC3Meta.term("PanelSupplied"),
        state: isPlaneMissing ? "slotsWarn" : "good",
        icon: ICON_CHECK,
        title,
      };
    }
    const isEmpty = fleets.some((fleet) => fleet.needsSupply(true));
    const neededTerm = isNeeded ? "PanelUnderSupplied" : "PanelNotSupplied";
    return {
      text: KC3Meta.term(isEmpty ? "PanelEmptySupply" : neededTerm),
      state: "bad",
      icon: ICON_BAD,
      title,
    };
  };

  // #endregion SUPPLY

  // #region MORALE

  /** Also starts or stops the morale timer. */
  const moraleView = (fleets) => {
    const morale = Math.min(...fleets.map((fleet) => fleet.lowestMorale()));
    const icon = `/assets/img/client/morale/${KC3Ship.moraleIcon(morale)}.png`;
    if (morale >= MORALE_GREAT || morale >= ConfigManager.alert_morale_value) {
      KC3PanelApp.timers.stopMorale();
      return {
        text: KC3Meta.term(morale >= MORALE_GREAT ? "PanelGreatMorale" : "PanelGoodMorale"),
        state: "good",
        icon,
        hasTimer: false,
      };
    }
    KC3PanelApp.timers.startMorale(morale);
    store.moraleText = KC3PanelApp.timers.moraleText();
    return { text: "", state: "bad", icon, hasTimer: true };
  };

  // #endregion MORALE

  // #region DAMAGE

  /**
   * One line of the retreat tooltip.
   * @param {string} src - icon
   * @param {string} text
   * @param {string} [style]
   * @returns {string} HTML
   */
  const tipLine = (src, text, style = "") => `<img src="${src}" style="${TIP_ICON_STYLE}; ${style}">${text}`;

  /**
   * Which ships can retreat, and what the fleet loses.
   * @param {Object} info - see `KC3SortieManager.getCurrentFCF`
   * @param {Object[]} fleets - shown fleets
   * @returns {string} HTML
   */
  const retreatTip = (info, fleets) => {
    const { shipToRetreat, shipToEscort, sortiedFleets, shipIdsToBeAbsent } = info;
    const { lineOfSight, airPower } = KC3PanelApp.fleetSummary;
    const before = [lineOfSight(fleets), airPower(fleets)];
    const shipIconStyle = "image-rendering: auto";
    const shipText = `${shipToRetreat.name()} Lv ${shipToRetreat.level} ${KC3Meta.term("PanelFCFTipTaihaShip")}`;
    const lines = [
      tipLine(shipToRetreat.shipIcon(), shipText, shipIconStyle),
      info.isCombined
        ? tipLine(shipToEscort.shipIcon(), KC3Meta.term("PanelFCFTipEscortShip"), shipIconStyle)
        : KC3Meta.term("PanelFCFTipStrikingForce"),
    ];
    let fleetsAfter = sortiedFleets.slice(0, 1);
    if (info.isCombined) {
      fleetsAfter = fleets.length > 1
        ? sortiedFleets
        : [sortiedFleets[(store.selectedFleet - 1) % 2]];
    }
    // Calculate without the retreated ships, then set them back
    sortiedFleets.forEach((fleet) => fleet.setEscapeShip(...shipIdsToBeAbsent));
    const after = [lineOfSight(fleetsAfter), airPower(fleetsAfter)];
    sortiedFleets.forEach((fleet) => fleet.setEscapeShip());
    lines.push([
      tipLine(`/assets/img/stats/los${ConfigManager.elosFormula}.png`, `${before[0]} → ${after[0]}`),
      tipLine("/assets/img/stats/ac.png", `${before[1]} → ${after[1]}`),
    ].join("\t"));
    return lines.join("\n");
  };

  const isTaihaShown = (fleets) => {
    if (KC3SortieManager.isPvP() || !fleets.some((fleet) => fleet.hasTaiha())) {
      return false;
    }
    // In the combined fleet the flagships alone do not count
    return fleets.length < 2
      || !fleets.flatMap((fleet) => fleet.getTaihas()).every((position) => position === 0);
  };

  const taihaView = (fleets) => {
    const isFlagship = fleets.some((fleet) => fleet.ship(0).isTaiha());
    const isInBattle = KC3SortieManager.isOnSortie() || KC3SortieManager.isPvP();
    const node = isInBattle ? KC3SortieManager.currentNode() : {};
    const retreat = KC3SortieManager.getCurrentFCF();
    if (!isFlagship && retreat.isAvailable) {
      return {
        text: KC3Meta.term("PanelFCFPossible"),
        state: "bad",
        icon: KC3Meta.itemIcon(GEAR_TYPE_FCF),
        isEnclosed: true,
        tip: retreatTip(retreat, fleets),
      };
    }
    // With a damecon, the game does not stop the sortie
    const isBlocked = !(node.stime && KC3SortieManager.getSortieFleet().length)
      || !!KC3SortieManager.checkTaihaShips().effectiveTaihaFlag;
    const icon = isFlagship ? ICON_FLAGSHIP_TAIHA : ICON_BAD;
    return {
      text: KC3Meta.term(isFlagship ? "PanelFSTaiha" : "PanelHasTaiha"),
      state: "bad",
      icon: isBlocked ? icon : ICON_DAMECON,
      isEnclosed: !isBlocked,
      tip: "",
    };
  };

  const repairView = (fleets) => {
    if (isTaihaShown(fleets)) {
      return taihaView(fleets);
    }
    if (fleets.length > 1 && fleets.some((fleet) => fleet.ship(0).isStriped())) {
      const isTaiha = fleets.some((fleet) => fleet.ship(0).isTaiha());
      return {
        text: KC3Meta.term("PanelCombinedFSChuuha"),
        state: "bad",
        icon: isTaiha ? ICON_FLAGSHIP_TAIHA : ICON_FLAGSHIP_CHUUHA,
        isEnclosed: false,
        tip: KC3Meta.term("PanelCombinedFSChuuhaTip"),
      };
    }
    return {
      text: KC3Meta.term("PanelNoTaiha"),
      state: "good",
      icon: ICON_CHECK,
      isEnclosed: false,
      tip: "",
    };
  };

  // #endregion DAMAGE

  // #region TYPE

  /**
   * Transport points of the fleet.
   * @param {Object[]} fleets
   * @param {string|boolean} [type] - tank type of `calcTpObtain`
   * @returns {Array} points for the A rank and the S rank
   */
  const transportPoints = ([main, escort], type = false) => {
    const value = escort ? main.calcTpObtain(type, main, escort) : main.calcTpObtain(type);
    return value.isNaN() ? ["?", "?"] : [value.valueOfRankA(), value.valueOf()];
  };

  const transportTitle = (fleets) => {
    const points = (type) => transportPoints(fleets, type);
    return [
      KC3Meta.term("PanelTransportPoints").format(...points(), KC3Calc.getFleetsIngameTpText(fleets[0])),
      KC3Meta.term("PanelTransportPointsTank").format(...points("type1"), ...points("type2")),
    ].join("\n");
  };

  const typeView = (fleets) => {
    if (store.selectedFleet !== 1 && store.selectedFleet !== fleetSelect.COMBINED) {
      return null;
    }
    const { term, icon } = TYPES[Number(PlayerManager.combinedFleet)] || TYPES[0];
    return { text: KC3Meta.term(term), icon, title: transportTitle(fleets) };
  };

  /** Tooltip of the support power, calculated when it opens. */
  const supportOnlyTip = () => KC3Calc.buildFleetExpedSupportText(fleetSelect.fleets()[0]);

  const supportTip = () => [transportTitle(fleetSelect.fleets()), supportOnlyTip()].join("\n");

  // #endregion TYPE

  /**
   * @param {Object[]} fleets - see `fleetSelect.fleets`
   * @returns {Object} `type` or `support` is null: only one of them shows
   */
  const view = (fleets) => {
    const type = typeView(fleets);
    return {
      supply: supplyView(fleets),
      morale: moraleView(fleets),
      repair: repairView(fleets),
      type,
      support: type ? null : { text: String(fleets[0].supportPower()) },
    };
  };

  return {
    view,
    transportPoints,
    transportTitle,
    supportTip,
    supportOnlyTip,
  };
})();
