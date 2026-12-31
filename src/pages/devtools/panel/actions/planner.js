/* global KC3PanelApp */

/** Expedition planner: selected expedition by fleet, and the check of the fleet. */
KC3PanelApp.planner = (() => {
  "use strict";

  const store = KC3PanelApp.store;

  const { fleetSelect } = KC3PanelApp;

  // #region CONSTANTS

  const FLEETS_MAX = 4;

  const EXPEDITION_DEFAULT = 1;

  /** Expeditions from this id count the improvements of the gears */
  const IMPROVED_EXPEDITION_MIN = 41;

  /** Expeditions by world: the numbered ones, and the later ones with a letter */
  const WORLDS = [
    { term: "MapNameWorld1", ids: Array.numbers(1, 8), letter: "A", letterIds: Array.numbers(100, 105) },
    { term: "MapNameWorld2", ids: Array.numbers(9, 16), letter: "B", letterIds: Array.numbers(110, 115) },
    { term: "MapNameWorld3", ids: Array.numbers(17, 24), letter: "", letterIds: [] },
    { term: "MapNameWorld7", ids: Array.numbers(41, 46), letter: "", letterIds: [] },
    { term: "MapNameWorld4", ids: Array.numbers(25, 32), letter: "D", letterIds: Array.numbers(131, 133) },
    { term: "MapNameWorld5", ids: Array.numbers(33, 40), letter: "E", letterIds: Array.numbers(141, 142) },
  ];

  /** Support expeditions, shown with a star */
  const SUPPORT_IDS = [
    33,
    34,
  ];

  /** The menu of all expeditions. */
  const MENU = WORLDS.map(({ term, ids, letter, letterIds }) => ({
    term,
    entries: [
      ...ids.map((id) => ({
        id,
        label: String(id).padStart(2, "0") + (SUPPORT_IDS.includes(id) ? "*" : ""),
      })),
      ...letterIds.map((id, index) => ({ id, label: letter + (index + 1) })),
    ],
  }));

  /** Tooltip of the fleet composition, for the expeditions with more than one permitted composition */
  const COMPOSITION_TIPS = {
    CVEDE: "(CT:1 + DE:2) / (DD:1 + DE:3) / (CVE:1 + DD:2/DE:2) + ??",
    CVLCL: "(CVE:1 + DD:2/DE:2) / (CVL:1 + CL/CT/DD:1 + DD/DE:2~4) + ??",
  };

  // #endregion CONSTANTS

  let expedition = EXPEDITION_DEFAULT;

  let isGreatSuccess = false;

  /** True after an expedition started, until the view changes to the next free fleet */
  let isStarted = false;

  // #region CONFIG

  const loadConfig = () => {
    const config = JSON.parse(localStorage.expedTab || "null") || {
      fleetConf: Object.fromEntries(Array.numbers(1, FLEETS_MAX)
        .map((fleetNumber) => [fleetNumber, { expedition: EXPEDITION_DEFAULT }])),
      expedConf: {},
    };
    return config;
  };

  /**
   * Remember the expedition of a fleet.
   * @param {number} fleetNumber - 1 to 4
   * @param {number} expeditionId
   */
  const saveFleetExpedition = (fleetNumber, expeditionId) => {
    const config = loadConfig();
    config.fleetConf[fleetNumber].expedition = expeditionId;
    localStorage.expedTab = JSON.stringify(config);
  };

  const saveGreatSuccess = () => {
    const config = loadConfig();
    config.expedConf[expedition] = { greatSuccess: isGreatSuccess };
    localStorage.expedTab = JSON.stringify(config);
  };

  const loadGreatSuccess = () => {
    isGreatSuccess = !!(loadConfig().expedConf[expedition] || {}).greatSuccess;
  };

  /** Get the saved expedition of the selected fleet. */
  const applyConfig = () => {
    if (store.selectedFleet > FLEETS_MAX) {
      return;
    }
    expedition = loadConfig().fleetConf[store.selectedFleet].expedition;
    loadGreatSuccess();
  };

  // #endregion CONFIG

  // #region FLEET

  /**
   * Values of a ship for the expedition library.
   * @param {Object} ship
   * @returns {Object}
   */
  const libraryShip = (ship) => {
    const stypes = window.PS["KanColle.Generated.SType"];
    const naked = ship.nakedStats();
    const gears = expedition >= IMPROVED_EXPEDITION_MIN ? ship.equipment(true) : [];
    const improvement = (method) => gears.map((gear) => gear[method]("exped")).sumValues();
    return {
      ammo: 0,
      morale: 0,
      stype: stypes.showSType(stypes.fromInt(ship.master().api_stype)),
      isCve: ship.isEscortLightCarrier(),
      level: ship.level,
      drumCount: ship.countDrums(),
      asw: naked.as + ship.expedEquipmentTotalStats("tais") + improvement("aswStatImprovementBonus"),
      los: naked.ls + ship.expedEquipmentTotalStats("saku") + improvement("losStatImprovementBonus"),
      aa: naked.aa + ship.expedEquipmentTotalStats("tyku") + improvement("aaStatImprovementBonus"),
      fp: naked.fp + ship.expedEquipmentTotalStats("houg") + ship.statsSp("fp")
        + improvement("attackPowerImprovementBonus"),
      // No torpedo improvement bonus for expeditions is known
      tp: naked.tp + ship.expedEquipmentTotalStats("raig") + ship.statsSp("tp"),
    };
  };

  /**
   * Check the fleet with the expedition library.
   * @param {Object} fleet - KC3Fleet
   * @returns {Object}
   */
  const checkFleet = (fleet) => {
    const requirement = window.PS["KanColle.Expedition.Requirement"];
    const converter = window.PS["KanColle.Expedition.RequirementObject"];
    const ships = requirement.fromRawFleet(fleet.ships
      .map((rosterId) => KC3ShipManager.get(rosterId))
      .filter((ship) => ship.masterId > 0)
      .map(libraryShip));
    const pack = converter.getExpeditionRequirementPack(expedition);
    return {
      ships,
      available: window.PS["KanColle.Expedition"].getAvailableExpeditions(ships),
      isPassed: requirement.unsatisfiedRequirements(expedition)(ships).length === 0,
      required: converter.requirementPackToObj(pack),
      result: converter.resultPackToObject(converter.checkWithRequirementPack(pack)(ships)),
    };
  };

  // #endregion FLEET

  // #region VIEWS

  /**
   * Text and color of one requirement.
   * @param {?(number|string)} required - null if the expedition does not have it
   * @param {?boolean} result - passed or not
   * @param {number} [actual] - value of the fleet
   * @param {string} [color]
   * @returns {?{text: string, isPassed: boolean, title: ?string, color: string}}
   */
  const requirementView = (required, result, actual, color = "") => (required === null ? null : {
    text: String(required),
    isPassed: result !== false,
    title: actual === undefined ? null : String(actual),
    color,
  });

  /** Color of a passed total stat: only just enough, or much more than a combat expedition needs. */
  const statColor = (required, actual, combatType) => {
    // https://x.com/jo_swaf/status/1921922638311563672
    if (combatType > 1 && actual > required * 2.2) {
      return "goldenrod";
    }
    return actual <= required + 1 ? "lightpink" : "";
  };

  /** Total stats of the fleet: class name, term, key of the requirement and of the ship value. */
  const STATS = [
    ["fleetLv", "ExpedTotalLv", "levelCount", "level"],
    ["totalFp", "ExpedTotalFp", "totalFp", "fp"],
    ["totalTorp", "ExpedTotalTorp", "totalTorp", "tp"],
    ["totalAa", "ExpedTotalAa", "totalAa", "aa"],
    ["totalAsw", "ExpedTotalAsw", "totalAsw", "asw"],
    ["totalLos", "ExpedTotalLos", "totalLos", "los"],
  ];

  const statViews = ({ ships, required, result }, combatType) => STATS.map(([name, term, key, shipKey]) => {
    const actual = Math.floor(ships.map((ship) => ship[shipKey]).sumValues());
    const color = key !== "levelCount" && result[key] === true
      ? statColor(required[key], actual, combatType)
      : "";
    return {
      name,
      term,
      check: requirementView(required[key], result[key], actual, color),
    };
  });

  const compositionViews = ({ required, result }, alternativeType) => (required.fleetSType || []).map((group, index) => {
    const isPassed = result.fleetSType[index] !== false;
    const tip = COMPOSITION_TIPS[alternativeType];
    return {
      text: `${group.stypeOneOf.join("/")}:${group.stypeReqCount}`,
      isPassed,
      title: tip ? `${tip}\n${KC3Meta.term("ExpedEscortTip")}` : null,
      // Not sure, because another composition can also pass
      color: tip && !isPassed ? "lightpink" : "",
    };
  });

  const titleText = (master) => {
    const period = { 0: "", 1: " (M)" }[master.api_reset_type || 0];
    return [
      KC3Meta.term("ExpedNumLabel") + KC3Master.missionDispNo(expedition),
      period === undefined ? "(?)" : period,
      master.api_damage_type > 0 ? ` (C${master.api_damage_type})` : "",
      // Support
      master.api_return_flag ? "" : " (S)",
    ].join("");
  };

  const timeView = (master, info) => {
    const cost = window.PS["KanColle.Expedition.Cost"].getExpeditionCost(expedition);
    const seconds = String(60 * (cost.time || master.api_time));
    const lines = [
      seconds.plusCurrentTime(true),
    ];
    const resetTime = PlayerManager.hq.monthlyExpedResetTime;
    if (master.api_reset_type === 1 && resetTime) {
      const resetText = String(Math.ceil(resetTime - Date.now() / 1000)).plusCurrentTime(true);
      lines.push(`${KC3Meta.term("MenuMonthlyExpedReset")}: ${resetText}`);
    }
    if (master.api_reset_type > 0 && info.kc3_unlocked_by) {
      const unlockedBy = info.kc3_unlocked_by.map((id) => KC3Master.missionDispNo(id)).join(",");
      lines.push(`${unlockedBy} -> ${info.api_disp_no}`);
    }
    return { text: seconds.toHHMMSS(), title: lines.join("\n") };
  };

  const incomeViews = (fleet) => {
    const income = window.PS["KanColle.Expedition.IncomeBase"].getExpeditionIncomeBase(expedition);
    const cost = fleet.calcExpeditionCost(expedition);
    return Object.fromEntries([
      "fuel",
      "ammo",
      "steel",
      "bauxite",
    ].map((name) => {
      const { val, text } = fleet.landingCraftBonusTextAndVal(income[name], cost[name] || 0, isGreatSuccess);
      return [name, { text: String(val), title: text }];
    }));
  };

  /**
   * Chance of a great success, from the decompiled Vita formula:
   * https://github.com/KC3Kai/KC3Kai/issues/1951#issuecomment-292883907
   * https://twitter.com/jo_swaf/status/1145297004995596288
   * @param {Object} fleet - KC3Fleet
   * @param {boolean} isPassed - the fleet has all requirements
   * @param {Object} info - raw data of the expedition
   * @returns {{text: string, state: string, title: string}}
   */
  const greatSuccessView = (fleet, isPassed, info) => {
    if (!isPassed) {
      return { text: "0%", state: "impossible", title: KC3Meta.term("ExpedGSRateExplainCondUnmet") };
    }
    const drumsNeeded = info.kc3_gs_drum_count;
    const isDrumExpedition = !!drumsNeeded;
    // Almost all new expeditions, except 42, A1 (100), B1 (110), B2 (111)
    const isLevelExpedition = !!info.kc3_gs_flagship_level;
    const sparkled = fleet.ship().filter((ship) => ship.morale >= 50).length;
    if (!isDrumExpedition && !isLevelExpedition && fleet.countShips() > sparkled) {
      return { text: "0%", state: "impossible", title: KC3Meta.term("ExpedGSRateExplainMissingSparkle") };
    }
    const drums = fleet.countDrums();
    const hasDrums = drums >= drumsNeeded;
    const level = fleet.ship(0).level || 1;
    const drumRate = isDrumExpedition ? (hasDrums ? 20 : -15) : 0;
    const levelRate = isLevelExpedition ? Math.floor(Math.sqrt(level) + level / 10) - 5 : 0;
    const rate = 21 + 15 * sparkled + drumRate + levelRate;
    const isDrumMissing = isDrumExpedition && !hasDrums;

    let title = KC3Meta.term("ExpedGSRateExplainSparkle").format(sparkled);
    if (isLevelExpedition) {
      title = KC3Meta.term("ExpedGSRateExplainSparkleAndFlagship").format(sparkled, level);
    }
    if (isDrumMissing) {
      title = KC3Meta.term("ExpedGSRateExplainNoOverdrum").format(drums, drumsNeeded);
    }
    let state = "";
    if (rate >= 80) {
      state = rate >= 100 ? "guaranteed" : "likely";
    }
    return {
      text: rate >= 100 ? "100%" : `~${rate}%`,
      state: isDrumMissing ? "no-overdrum" : state,
      title,
    };
  };

  /** All values of the planner for the selected fleet. */
  const plannerView = () => {
    const fleet = PlayerManager.fleets[store.selectedFleet - 1];
    const master = KC3Master.mission(expedition);
    const info = window.PS["KanColle.Expedition.New.Info"].findRawInfo(expedition) || {};
    const check = checkFleet(fleet);
    const { ships, required, result, isPassed } = check;
    const isSupplied = fleet.isSupplied();
    const sampleFleet = Array.isArray(master.api_sample_fleet)
      ? master.api_sample_fleet.compact().map((stype) => KC3Meta.stype(stype)).join(", ")
      : "";
    const drumShips = ships.filter((ship) => ship.drumCount > 0).length;
    return {
      title: titleText(master),
      isReady: isPassed && isSupplied,
      isSupplied,
      isGreatSuccess,
      available: check.available,
      time: timeView(master, info),
      income: incomeViews(fleet),
      greatSuccess: greatSuccessView(fleet, isPassed, info),
      sampleTitle: sampleFleet ? `${KC3Meta.term("ExpedSampleFleet")}: ${sampleFleet}` : null,
      shipCount: requirementView(
        required.shipCount === 1 ? master.api_deck_num : required.shipCount, result.shipCount, ships.length
      ),
      flagshipLevel: requirementView(required.flagShipLevel, result.flagShipLevel, (ships[0] || {}).level),
      flagshipType: requirementView(required.flagShipTypeOf, result.flagShipTypeOf),
      stats: statViews(check, master.api_damage_type || 0),
      composition: compositionViews(check, info.kc3_alternative_type),
      drums: requirementView(
        required.drumCount, result.drumCount, ships.map((ship) => ship.drumCount).sumValues()
      ),
      drumShips: requirementView(required.drumCarrierCount, result.drumCarrierCount, drumShips),
    };
  };

  // #endregion VIEWS

  // #region ACTIONS

  /**
   * Plan another expedition for the selected fleet.
   * @param {number} expeditionId
   */
  const selectExpedition = (expeditionId) => {
    if (store.selectedFleet > FLEETS_MAX) {
      return;
    }
    expedition = expeditionId;
    saveFleetExpedition(store.selectedFleet, expeditionId);
    loadGreatSuccess();
    KC3PanelApp.handlers.UpdateExpeditionPlanner();
  };

  const toggleGreatSuccess = () => {
    if (store.selectedFleet > FLEETS_MAX) {
      return;
    }
    isGreatSuccess = !isGreatSuccess;
    saveGreatSuccess();
    KC3PanelApp.handlers.UpdateExpeditionPlanner();
  };

  /**
   * Show the first fleet that can go on an expedition, or the main fleet if there is none.
   * @param {boolean} hasTabChange - also open the planner
   */
  const selectFreeFleet = (hasTabChange) => {
    const isCombined = PlayerManager.combinedFleet !== 0;
    // Fleet 2 is not free while it is a part of the combined fleet
    const fleetNumber = Array.numbers(isCombined ? 3 : 2, FLEETS_MAX)
      .find((number) => PlayerManager.fleets[number - 1].missionOK());
    if (!fleetNumber) {
      KC3PanelApp.activity.showTab("basic");
      fleetSelect.select(isCombined ? "combined" : 1);
      return;
    }
    if (hasTabChange) {
      KC3PanelApp.activity.showTab("expeditionPlanner");
    }
    fleetSelect.select(fleetNumber);
  };

  // #endregion ACTIONS

  // #region EVENTS

  KC3PanelApp.handlers.UpdateExpeditionPlanner = () => {
    // No calculation while the user does not see it
    if (store.tab !== "expeditionPlanner") {
      return;
    }
    if (store.selectedFleet > FLEETS_MAX) {
      // The planner keeps its last values, but is disabled
      return;
    }
    KC3PanelApp.tooltips.close(".activity_expeditionPlanner");
    store.planner = plannerView();
  };

  KC3PanelApp.handlers.ExpeditionSelection = () => {
    if (ConfigManager.info_auto_exped_tab) {
      selectFreeFleet(true);
    }
  };

  KC3PanelApp.handlers.ExpeditionStart = () => {
    if (ConfigManager.info_auto_exped_tab) {
      isStarted = true;
    }
  };

  // #endregion EVENTS

  return {
    MENU,
    applyConfig,
    saveFleetExpedition,
    selectExpedition,
    toggleGreatSuccess,
    selectFreeFleet,
    /** The first fleet update after an expedition started: go to the next free fleet. */
    followStart() {
      if (!isStarted || !ConfigManager.info_auto_exped_tab) {
        return false;
      }
      isStarted = false;
      selectFreeFleet(false);
      return true;
    },
  };
})();
