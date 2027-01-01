/* global KC3PanelApp */

/** World, map gauge and nodes of the sortie. */
KC3PanelApp.sortie = (() => {
  "use strict";

  const { store, battleView, battleHistory } = KC3PanelApp;

  // #region CONSTANTS

  /** Terms by difficulty; the old events before world 41 had no casual */
  const DIFFICULTY_TERMS = [
    "",
    "EventRankCasualAbbr",
    "EventRankEasyAbbr",
    "EventRankNormalAbbr",
    "EventRankHardAbbr",
  ];

  const WORLD_CASUAL_FIRST = 41;

  /** Color class by node type; all other types are nodes without a battle */
  const NODE_CLASSES = {
    battle: "nc_battle",
    resource: "nc_resource",
    bounty: "nc_resource",
    transport: "nc_resource",
    maelstrom: "nc_maelstrom",
    select: "nc_select",
  };

  const ICON_PATH = "/assets/img/client/";

  const ICON_TRANSPORT = 25;

  // #endregion CONSTANTS

  // #region STATE

  const emptyGauge = () => ({ text: "", title: "", now: 0, current: 0, isFinisher: false, minimap: "" });

  const update = (values) => {
    store.sortie = Object.assign({}, store.sortie, values);
  };

  /** Remove all data of the last sortie. */
  const clear = () => {
    KC3PanelApp.tooltips.close(".module.activity");
    store.sortie = { isActive: false, world: "", isDebuffed: false, nodes: [], areNodesHidden: false, gauge: emptyGauge() };
    store.battle = battleView.empty();
    battleHistory.goLive();
    store.encounters = [];
    store.hq = Object.assign({}, store.hq, { expGain: "" });
  };

  /** Change the last node. */
  const updateNode = (values) => {
    const nodes = store.sortie.nodes.slice();
    const index = Math.max(0, KC3SortieManager.countNodes() - 1);
    // The first nodes are not known if the panel opened during the sortie
    while (nodes.length <= index) {
      nodes.push({});
    }
    nodes[index] = Object.assign({}, nodes[index], values);
    update({ nodes });
  };

  // #endregion STATE

  // #region GAUGE

  const minimapHtml = (mapId) =>
    `<div style="width:300px;height:180px"><img src="/assets/img/client/minimaps/m${mapId}.png" width="300" height="180" alt="${KC3Meta.term("MinimapImageFailure")}"></div>`;

  /** Gauge with HP: event maps and some normal maps. */
  const hpGauge = (map, damage, isKilled) => {
    const hp = Math.max(map.curhp - damage, isKilled ? 0 : 1);
    const separator = (value) => (value > 9999 ? "" : " ");
    return {
      text: `${map.curhp}${separator(map.curhp)}/${separator(map.maxhp)}${map.maxhp}`,
      now: Math.max(hp, map.curhp) / map.maxhp,
      current: Math.min(hp, map.curhp) / map.maxhp,
      isFinisher: map.curhp > 0 && map.curhp <= map.baseHp,
    };
  };

  /** Gauge with the number of boss kills. */
  const killGauge = (map, mapId, isExtraKill, isKilled) => {
    const total = map.killsRequired || KC3Meta.gauge(mapId, map.gaugeNum);
    if (!total) {
      return { text: KC3Meta.term("BattleMapNotClear") };
    }
    const left = total - map.kills + (isExtraKill ? 1 : 0);
    return {
      text: `${left} / ${total}${KC3Meta.term("BattleMapKills")}`,
      now: left / total,
      current: (left - (isKilled ? 1 : 0)) / total,
      isFinisher: left === 1,
    };
  };

  /**
   * Show the map gauge.
   * @param {number|boolean} [damage] - gauge damage of the battle
   * @param {boolean} [isKilled] - the boss flagship sinks
   * @param {boolean} [isWithoutBoss] - the gauge also goes down at this node, which is no boss
   */
  const updateGauge = (damage, isKilled, isWithoutBoss) => {
    const map = KC3SortieManager.getCurrentMapData();
    if (!Object.notEmpty(map)) {
      update({ gauge: Object.assign({}, store.sortie.gauge, { title: "", text: KC3Meta.term("BattleMapNoHpGauge") }) });
      return;
    }
    const mapId = KC3SortieManager.getSortieMap().join("");
    const isBoss = KC3SortieManager.currentNode().isValidBoss();
    const canDeplete = isBoss || !!isWithoutBoss;
    const gauge = emptyGauge();
    if (map.clear && !map.killsRequired) {
      gauge.text = KC3Meta.term("BattleMapCleared");
    } else if (map.maxhp !== undefined) {
      Object.assign(gauge, hpGauge(map, canDeplete ? Number(damage) || 0 : 0, !!isKilled));
    } else {
      Object.assign(gauge, killGauge(map, mapId, !isBoss && !!isWithoutBoss, canDeplete && !!isKilled));
    }
    if (gauge.isFinisher) {
      gauge.title = gauge.text;
      gauge.text = KC3Meta.term("StrategyEvents1HP");
    }
    if (!KC3SortieManager.isPvP() && !KC3Meta.isEventWorld(KC3SortieManager.map_world)) {
      gauge.minimap = minimapHtml(mapId);
    }
    update({ gauge });
  };

  /**
   * Update the gauge only if the map has this kind.
   * @param {string[]} kinds - kinds of the map data
   * @param {...*} values - see `updateGauge`
   */
  const updateGaugeOf = (kinds, ...values) => {
    if (kinds.includes(KC3SortieManager.getCurrentMapData().kind)) {
      updateGauge(...values);
    }
  };

  // #endregion GAUGE

  // #region NODES

  const difficultyText = (world, difficulty) => {
    if (!KC3Meta.isEventWorld(world)) {
      return "";
    }
    const terms = world >= WORLD_CASUAL_FIRST
      ? DIFFICULTY_TERMS
      : DIFFICULTY_TERMS.filter((term) => term !== "EventRankCasualAbbr");
    return terms[difficulty] ? KC3Meta.term(terms[difficulty]) : "";
  };

  const worldText = () => {
    const { map_world: world, map_num: map, map_difficulty: difficulty } = KC3SortieManager;
    return `${KC3Meta.isEventWorld(world) ? "E" : world}-${map}${difficultyText(world, difficulty)}`;
  };

  const resourceView = (node) => {
    if (node.type === "resource") {
      return { items: node.icon.map((icon, index) => ({ icon: icon(ICON_PATH), text: node.amount[index] })) };
    }
    if (node.type !== "transport") {
      const isMaelstrom = node.type === "maelstrom";
      return {
        isMaelstrom,
        items: [
          { icon: node.icon(ICON_PATH), text: isMaelstrom ? -node.amount : node.amount },
        ],
      };
    }
    const max = isNaN(node.amount) ? "?" : node.amount;
    const min = isNaN(node.amount) ? "?" : Math.floor(0.7 * node.amount);
    return {
      items: [
        {
          icon: KC3Meta.itemIcon(ICON_TRANSPORT),
          text: `${min} ~ ${max} TP`,
          title: node.amountPre ? KC3Meta.term("PanelTransportPoints").format(min, max, node.amountPre) : null,
        },
      ],
    };
  };

  const textView = (node) => {
    if (node.type === "select") {
      return {
        text: KC3Meta.term("BattleSelect") + KC3Meta.term("BattleSelectNodes").format(...node.choices),
        kind: "select",
      };
    }
    return {
      text: KC3Meta.term(node.isEmergencyRepairNode ? "BattleAnchorage" : "BattleAvoided"),
      kind: "dud",
      title: node.dudMessage || "",
    };
  };

  /** What the battle page shows on a node before a battle. */
  const nodeView = (node) => {
    if (node.type === "battle") {
      return { mode: ConfigManager.info_prevencounters ? "encounters" : "" };
    }
    if (NODE_CLASSES[node.type] && node.type !== "select") {
      return { mode: "resource", resource: resourceView(node) };
    }
    return { mode: "text", text: textView(node) };
  };

  const updateNodeGauge = (node) => {
    if (node.type === "bounty") {
      updateGaugeOf(["multiple"], true, true, true);
    } else if (node.type === "transport" && node.gaugeDamage > 0) {
      updateGaugeOf(["gauge-tp"], node.gaugeDamage, true, true);
    }
  };

  // #endregion NODES

  // #region EVENTS

  KC3PanelApp.handlers.SortieStart = () => {
    clear();
    update({ isActive: true, world: worldText() });
    updateGauge();
    KC3PanelApp.activity.showTab("battle");
  };

  /** The fleet goes to the next node. */
  KC3PanelApp.handlers.CompassResult = () => {
    KC3PanelApp.tooltips.close(".module.activity");
    battleHistory.keepBattle();
    battleHistory.goLive();
    const node = KC3SortieManager.currentNode();
    const letter = String(KC3Meta.nodeLetter(KC3SortieManager.map_world, KC3SortieManager.map_num, node.id));
    updateNode({
      letter,
      isLong: letter.length > 2,
      isBoss: node.isBoss(),
      classes: [
        NODE_CLASSES[node.type] || "nc_avoid",
        node.nodeExtraClass || "",
      ],
      title: node.nodeDesc || "",
    });
    updateNodeGauge(node);
    // This setting hides the nodes and all battle data
    const isShown = !!ConfigManager.info_compass;
    update({ areNodesHidden: !isShown });
    store.encounters = [];
    store.battle = Object.assign(battleView.empty(), isShown ? nodeView(node) : {});
    if (store.battle.mode === "encounters") {
      KC3PanelApp.encounters.load(node);
    }
  };

  // #endregion EVENTS

  // #region ACTIONS

  /**
   * The current battle for the battle log page.
   * @returns {Object|null} null if no battle started
   */
  const battleLog = () => {
    if (!(KC3SortieManager.isOnSortie() || KC3SortieManager.isPvP()) || KC3SortieManager.countNodes() < 1) {
      return null;
    }
    const node = KC3SortieManager.currentNode();
    if (node.type !== "battle" || !(node.battleDay || node.battleNight)) {
      return null;
    }
    const { map_world: world, map_num: map } = KC3SortieManager;
    const isPvP = node.isPvP;
    const [fleet1, fleet2, fleet3, fleet4] = PlayerManager.fleets.map((fleet) => fleet.sortieJson());
    return {
      id: (KC3SortieManager.isOnSavedSortie() && KC3SortieManager.onSortie) || (isPvP ? "TBD" : "???"),
      diff: KC3SortieManager.map_difficulty,
      world: isPvP ? 0 : world,
      mapnum: map,
      fleetnum: KC3SortieManager.fleetSent,
      combined: PlayerManager.combinedFleet,
      fleet1,
      fleet2,
      fleet3,
      fleet4,
      support1: isPvP ? 0 : KC3SortieManager.getSupportingFleet(false),
      support2: isPvP ? 0 : KC3SortieManager.getSupportingFleet(true),
      lbas: isPvP ? [] : KC3SortieManager.getWorldLandBases(world, map),
      battles: [
        node.buildBattleDBData(),
      ],
    };
  };

  /** Open the log of the node that shows. An air raid has no log, so its node opens the battle. */
  const openBattleLog = (isPopup) => {
    const pastNode = battleHistory.pastNode();
    const log = pastNode ? pastNode.log : battleLog();
    if (log) {
      KC3PanelApp.services.openBattleLogs(log, isPopup);
    }
  };

  // #endregion ACTIONS

  return {
    clear,
    update,
    updateNode,
    updateGauge,
    updateGaugeOf,
    battleLog,
    openBattleLog,
  };
})();
