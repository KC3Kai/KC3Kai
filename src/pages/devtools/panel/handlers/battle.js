/* global KC3PanelApp */

/** Battles of the sortie, PvP and the land base air raid. */
KC3PanelApp.battle = (() => {
  "use strict";

  const { store, handlers, battleView, battleHistory, sortie } = KC3PanelApp;

  // #region CONSTANTS

  /** Milliseconds until the game shows the air raid, after the compass animation */
  const AIR_RAID_DELAY = 6500;

  const HEAVY_AIR_RAID_DELAY = 100;

  /** Milliseconds that the goal notices stay on the ship boxes */
  const GOAL_NOTICE_DURATION = 5000;

  /** Map kinds with a gauge that the damage of the boss changes */
  const BOSS_GAUGES = [
    "multiple",
    "gauge-hp",
  ];

  // #endregion CONSTANTS

  let goalTimer = 0;

  const { updateLive } = battleHistory;

  // #region PREDICTION

  const updateBossGauge = (node) => {
    if (ConfigManager.info_battle) {
      sortie.updateGaugeOf(BOSS_GAUGES, node.gaugeDamage, node.mainFlagshipKilled);
    }
  };

  const dayRating = (node) => {
    const rank = node.predictedRank || node.predictedRankNight;
    if (!rank) {
      return {};
    }
    return {
      rating: battleView.ratingView(
        rank, node.predictedDamageGauge || node.predictedDamageGaugeNight, node.buildUnexpectedDamageMessage()
      ),
    };
  };

  /** Parts that only a day battle has. */
  const dayView = (node) => ({
    aaci: battleView.aaciView(node),
    night: battleView.nightChoiceView(node),
    detection: battleView.detectionView(node),
    airBattle: battleView.airBattleView(node),
    smoke: battleView.smokeView(node),
    planes: battleView.planesView(node),
  });

  const nightStartView = (node) => ({
    aaci: Object.assign(battleView.empty().aaci, { icon: battleView.flagIcon("aaci", false) }),
    night: battleView.nightView(node),
  });

  // #endregion PREDICTION

  // #region RESULT

  /** The dropped item: count it, and show it in place of the support flag. */
  const updateItemDrop = (itemId) => {
    if (!(itemId > 0)) {
      return;
    }
    const count = PlayerManager.getConsumableById(itemId) || 0;
    const key = PlayerManager.getConsumableById(itemId, true);
    const isShown = !!ConfigManager.info_drop;
    // The game sends no drop if the player has the maximum number of the item
    const itemName = () => KC3Meta.useItemName(itemId)
      || (KC3Master.useitem(itemId) || {}).api_name
      || KC3Meta.term("Unknown");
    updateLive(() => ({
      item: {
        icon: isShown ? KC3Meta.useitemIcon(itemId, 1) : "",
        title: KC3Meta.term("BattleItemDrop") + (key && isShown ? `\n${itemName()}: ${count} +1` : ""),
      },
    }));
    if (key) {
      PlayerManager.consumables[key] = count + 1;
      PlayerManager.setConsumables();
      handlers.Consumables();
    }
  };

  const updateShipDrop = (masterId) => {
    if (!(masterId > 0)) {
      updateLive(() => ({
        drop: {
          icon: ConfigManager.info_troll ? "/assets/img/ui/jervaited.png" : battleView.flagIcon("shipdrop", false),
          title: "",
        },
      }));
      return;
    }
    if (ConfigManager.info_drop) {
      const slotsLeft = [
        KC3ShipManager.max - KC3ShipManager.count(),
        // The gears of the new ship are only known for some ships
        KC3GearManager.max - KC3GearManager.countNonUseitem(),
      ];
      updateLive(() => ({
        drop: {
          masterId,
          icon: KC3Meta.shipIcon(masterId, undefined, false),
          title: `${KC3Meta.shipName(masterId)}\n${KC3Meta.term("BattleSlotRemains").format(...slotsLeft)}`,
          isRounded: true,
          isNew: ConfigManager.info_dex_owned_ship
            ? !PictureBook.isEverOwnedShip(masterId)
            : !KC3ShipManager.masterExists(masterId),
        },
      }));
    }
    handlers.ShipSlots();
    handlers.GearSlots();
  };

  /**
   * Show the battles left to the leveling goals on the ship boxes.
   * @param {number[]} exps - exp of the ships; the first item is not used
   */
  const showGoals = (exps) => {
    const isCombined = !!PlayerManager.combinedFleet;
    const selected = store.selectedFleet;
    if (selected > (isCombined ? 2 : 4) || Number(KC3SortieManager.fleetSent) !== (isCombined ? 1 : selected)) {
      return;
    }
    const goals = localStorage.getObject("goals") || {};
    const notices = {};
    PlayerManager.fleets[selected - 1].ship((rosterId, index, ship) => {
      const goal = KC3Calc.getShipLevelingGoal(ship, undefined, goals, exps[index + 1]);
      if (goal.targetLevel !== undefined && goal.expLeft >= 0) {
        notices[rosterId] = goal.battlesLeft;
      }
    });
    clearTimeout(goalTimer);
    store.goalNotices = notices;
    // Moonlight shows them until the next battle
    if (KC3PanelApp.themes.current().isMoon) {
      return;
    }
    goalTimer = setTimeout(() => {
      store.goalNotices = {};
    }, GOAL_NOTICE_DURATION);
  };

  /** Real rank and HQ exp, after a sortie battle and after PvP. */
  const showRank = (node) => {
    store.hq = Object.assign({}, store.hq, { expGain: KC3SortieManager.hqExpGained });
    updateLive(({ rating }) => ({
      rating: Object.assign({}, rating, { icon: battleView.ratingIcon(node.rating), opacity: 1 }),
    }));
  };

  // #endregion RESULT

  // #region SORTIE EVENTS

  handlers.LandBaseAirRaid = () => {
    const node = KC3SortieManager.currentNode();
    // `info_compass` is also the setting of the battle data
    if (!node.battleDestruction || !ConfigManager.info_compass) {
      return;
    }
    const index = KC3SortieManager.countNodes() - 1;
    // A copy: a battle on the same node replaces these values
    const raidNode = Object.assign(Object.create(Object.getPrototypeOf(node)), node);
    const makeView = () => battleView.airRaidView(raidNode);
    const enemy = {
      ids: node.eships,
      levels: node.elevels,
      hpBegin: node.beginHPs.enemy,
      hpMax: node.maxHPs.enemy,
      gears: node.eSlot,
    };
    setTimeout(() => {
      // A different sortie, or none
      if (KC3SortieManager.nodes[index] !== node) {
        return;
      }
      battleHistory.keepRaid(index, makeView, enemy);
      const isBattleStarted = store.battle.mode === "battle" && !store.battle.isAirRaid;
      if (KC3SortieManager.currentNode() !== node || isBattleStarted) {
        return;
      }
      KC3PanelApp.tooltips.close(".module.activity");
      battleHistory.setLive(makeView);
      battleHistory.goLive();
    }, node.isHeavyAirBaseRaid ? HEAVY_AIR_RAID_DELAY : AIR_RAID_DELAY);
  };

  handlers.BattleStart = () => {
    KC3PanelApp.tooltips.close(".module.activity");
    const node = KC3SortieManager.currentNode();
    const hasDay = !node.startsFromNight || node.isNightToDay;
    battleHistory.goLive();
    sortie.update({ isDebuffed: !!node.debuffed });
    updateBossGauge(node);
    battleHistory.setLive(() => Object.assign(battleView.empty(), {
      mode: ConfigManager.info_compass ? "battle" : "",
      enemy: battleView.enemyView(node, { isCombined: !!node.enemyCombined, hasHp: true }),
      formation: battleView.formationView(node),
      support: battleView.supportView(node),
      engagement: battleView.engagementView(node),
      contact: battleView.contactView(node),
    }, hasDay ? dayView(node) : nightStartView(node), dayRating(node)));
    handlers.Fleet();
  };

  /**
   * @param {Object} [data]
   * @param {boolean} [data.safeSunk] - PvP: no ship really sinks
   */
  handlers.BattleNight = (data) => {
    const node = KC3SortieManager.currentNode();
    const isSafe = !!(data || {}).safeSunk;
    battleHistory.goLive();
    updateBossGauge(node);
    updateLive(({ night }) => Object.assign(
      {
        contact: battleView.contactView(node),
        night: Object.assign({}, night, battleView.nightView(node, night.title)),
      },
      // Only one enemy fleet fights at night
      ConfigManager.info_battle
        ? { enemy: battleView.enemyView(node, { isCombined: false, hasHp: true, isSafe }) }
        : {},
      node.predictedRankNight
        ? {
          rating: battleView.ratingView(
            node.predictedRankNight, node.predictedDamageGaugeNight, node.buildUnexpectedDamageMessage()
          ),
        }
        : {}
    ));
    handlers.Fleet();
  };

  /**
   * @param {Object} data - battle result of the API
   */
  handlers.BattleResult = (data) => {
    const node = KC3SortieManager.currentNode();
    battleHistory.goLive();
    showRank(node);
    updateItemDrop(node.dropUseitem);
    updateShipDrop(node.drop);
    sortie.updateGaugeOf(["gauge-tp"], -node.gaugeDamage, true);
    showGoals(data.api_get_ship_exp || []);
    // Mark the node if a special attack or smoke was used: it works only one time in a sortie
    sortie.updateNode({
      isSpecialCutin: Array.isArray(node.sortieSpecialCutins) && node.sortieSpecialCutins.some((value) => !!value),
      isSmokeScreen: node.smokeType > 0,
      // Kept now, because the next nodes change the fleet
      log: sortie.battleLog(),
    });
  };

  // #endregion SORTIE EVENTS

  // #region PVP EVENTS

  handlers.PvPStart = () => {
    KC3PanelApp.tooltips.close(".module.activity");
    const node = KC3SortieManager.currentNode();
    battleHistory.goLive();
    sortie.update({
      isActive: true,
      isDebuffed: false,
      areNodesHidden: false,
    });
    sortie.setWorld(() => KC3Meta.term("BattleMapWorldPvP"));
    sortie.setGauge((gauge) => Object.assign({}, gauge, { text: KC3Meta.term("BattleMapNoHpGauge") }));
    battleHistory.setLive(() => Object.assign(
      battleView.empty(),
      dayView(node),
      {
        mode: "battle",
        isPvP: true,
        enemy: battleView.enemyView(node, { isCombined: false, hasHp: true, isSafe: true }),
        formation: battleView.formationView(node),
        night: {
          icon: node.battleNight ? battleView.flagIcon("yasen", true) : battleView.nightChoiceView(node).icon,
          title: KC3Meta.term("BattleNightNeeded"),
        },
        smoke: null,
        engagement: battleView.engagementView(node),
        contact: battleView.contactView(node),
      },
      node.predictedRank ? { rating: battleView.ratingView(node.predictedRank, node.predictedDamageGauge) } : {}
    ));
    KC3PanelApp.activity.showTab("battle");
    handlers.HQ();
    handlers.ShipSlots();
    handlers.GearSlots();
    handlers.Fleet();
    handlers.Quests();
  };

  handlers.PvPNight = () => handlers.BattleNight({ safeSunk: true });

  handlers.PvPEnd = () => {
    showRank(KC3SortieManager.currentNode());
    handlers.Fleet();
  };

  // #endregion PVP EVENTS

  // #region ACTIONS

  /**
   * The stats tooltip of an enemy ship in the shown view.
   * @param {number} index - position in the enemy fleet
   * @returns {string} HTML
   */
  const enemyTip = (index) => {
    const nodeIndex = store.battleSelection ? store.battleSelection.index : KC3SortieManager.countNodes() - 1;
    const node = KC3SortieManager.nodes[nodeIndex];
    if (!node) {
      return "";
    }
    if (!battleHistory.view().isAirRaid) {
      return node.buildEnemyStatsMessage(index);
    }
    const { ids, levels, hpBegin, hpMax, gears } = store.sortie.nodes[nodeIndex].raid.enemy;
    return node.buildEnemyStatsMessage(
      index, ids[index], levels[index], hpBegin[index], hpMax[index], null, gears[index], false
    );
  };

  /** Open the simulator with the state after the day battle. */
  const simulateNight = (isPopup) => {
    const node = KC3SortieManager.currentNode();
    const data = KC3SortieManager.prepareSimData({
      main: node.eshipsMain || node.eships,
      escort: node.eshipsEscort,
    }, node.predictedFleetsDay, true);
    if (data) {
      KC3PanelApp.services.openSimulator(data, isPopup);
    }
  };

  // #endregion ACTIONS

  return {
    enemyTip,
    simulateNight,
  };
})();
