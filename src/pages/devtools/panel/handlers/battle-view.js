/* global KC3PanelApp */

/** Plain values of a battle for the store. */
KC3PanelApp.battleView = (() => {
  "use strict";

  // #region CONSTANTS

  const UI_PATH = "/assets/img/ui/";

  /** Item icon ids of the planes */
  const ICON_FIGHTER = 6;
  const ICON_BOMBER = 7;
  const ICON_JET_BOMBER = 39;
  const ICON_JET_FIGHTER = 40;

  /** Star color of the super heavy air raid, by the result of the defense request */
  const DEFENSE_REQUEST_COLORS = [
    "black",
    "coral",
    "silver",
    "gold",
  ];

  /** Damage kind of an air raid without a loss */
  const LOST_KIND_NONE = 4;

  /** Color of the enemy HP bar by the upper limit of the HP ratio; the colors are in css/vars.css */
  const HP_COLORS = [
    [0.25, "var(--theme-hp-red)"],
    [0.5, "var(--theme-hp-orange)"],
    [0.75, "var(--theme-hp-yellow)"],
  ];

  // #endregion CONSTANTS

  // #region EMPTY

  const ratingIcon = (rank) => `/assets/img/client/ratings/${rank}.png`;

  const flagIcon = (name, isOn) => `${UI_PATH}dark_${name}${isOn ? "" : "-x"}.png`;

  /** Two fighter and two bomber counts without numbers. */
  const emptyPlanes = () => [
    { side: "fighter_ally", term: "PanelPlanesFighter", icon: KC3Meta.itemIcon(ICON_FIGHTER) },
    { side: "fighter_enemy", term: "PanelPlanesFighter", icon: KC3Meta.itemIcon(ICON_FIGHTER) },
    { side: "bomber_ally", term: "PanelPlanesBomber", icon: KC3Meta.itemIcon(ICON_BOMBER) },
    { side: "bomber_enemy", term: "PanelPlanesBomber", icon: KC3Meta.itemIcon(ICON_BOMBER) },
  ];

  /**
   * The battle page before a battle.
   * @returns {Object} value for `store.battle`
   */
  const empty = () => ({
    // "battle", "encounters", "resource", "text", or empty for none
    mode: "",
    isPvP: false,
    isAirRaid: false,
    enemy: { isCombined: false, ships: [] },
    formation: { icon: `${UI_PATH}empty.png`, title: "", isRotated: false },
    support: { icon: flagIcon("support", true), tip: KC3Meta.term("BattleSupportExped") },
    item: null,
    aaci: { icon: flagIcon("aaci", true), title: KC3Meta.term("BattleAntiAirCutIn") },
    night: { icon: flagIcon("yasen", true), title: KC3Meta.term("BattleNightNeeded"), canSimulate: false },
    rating: { icon: flagIcon("rating", true), title: KC3Meta.term("BattleRating"), opacity: "" },
    drop: { icon: flagIcon("shipdrop", true), title: "", masterId: 0 },
    detection: { label: KC3Meta.term("BattleDetection") },
    engagement: { label: KC3Meta.term("BattleEngangement") },
    contact: { label: KC3Meta.term("BattleContact") },
    airBattle: { label: KC3Meta.term("BattleAirBattle") },
    smoke: null,
    planes: emptyPlanes(),
    resource: null,
    text: null,
  });

  // #endregion EMPTY

  // #region ENEMY

  /**
   * HP bar of an enemy ship.
   * @param {number} [ratio] - undefined if the HP is not known
   * @returns {{ratio: number, color: string, isSunk: boolean}}
   */
  const hpView = (ratio) => {
    if (ratio === undefined) {
      return { ratio: 1, color: "#999999", isSunk: false };
    }
    const [, color] = HP_COLORS.find(([limit]) => ratio <= limit) || [0, "var(--theme-hp-green)"];
    return { ratio, color, isSunk: ratio <= 0 };
  };

  const enemyIcon = (node, masterId, hpMax, hp) => {
    if (!node.isPvP) {
      return KC3Meta.abyssIcon(masterId);
    }
    return ConfigManager.info_chuuha_icon && hp !== undefined
      ? KC3Ship.shipIcon(masterId, hpMax, hp)
      : KC3Meta.shipIcon(masterId);
  };

  /**
   * The enemy ships with their predicted HP.
   * @param {Object} node - KC3Node
   * @param {Object} options
   * @param {boolean} options.isCombined - show both fleets
   * @param {boolean} options.hasHp - false: only the ships, for an air raid
   * @param {boolean} options.isSafe - PvP: no ship really sinks
   * @returns {{isCombined: boolean, ships: Object[]}}
   */
  const enemyView = (node, { isCombined, hasHp, isSafe }) => {
    const isPredicted = hasHp && ConfigManager.info_battle;
    const ships = (node.eships || []).slice(0, isCombined ? 12 : 6).map((masterId, index) => {
      if (!(masterId > 0)) {
        return null;
      }
      const hpMax = isPredicted ? node.maxHPs.enemy[index] : NaN;
      const hpNow = isPredicted ? (node.enemyHP[index] || {}).hp : undefined;
      const hp = hpNow === undefined || isNaN(hpMax) ? undefined : Math.max(0, hpNow);
      return {
        masterId,
        icon: enemyIcon(node, masterId, hpMax, hp),
        borderClass: node.isPvP ? "" : KC3Meta.abyssShipBorderClass(masterId),
        hp: isPredicted ? hpView(hp === undefined ? undefined : hp / hpMax) : null,
        isSunk: hp === 0,
        isSafe: !!isSafe,
        isDebuffed: index === 0 && hp > 0 && !!node.debuffed
          && (!node.enemyCombined || isCombined || node.activatedEnemyFleet === 1),
      };
    });
    return { isCombined, ships };
  };

  // #endregion ENEMY

  // #region FLAGS

  const formationView = (node) => {
    if (!(node.eformation > -1)) {
      return node.isPvP ? null : empty().formation;
    }
    return {
      icon: KC3Meta.formationIcon(node.eformation),
      title: KC3Meta.formationText(node.eformation),
      isRotated: true,
    };
  };

  const balloonView = (node) => {
    if (!node.balloonNode && !node.atollNode) {
      return null;
    }
    return {
      // An atoll uses the place of the balloon
      icon: `/assets/img/items/${node.atollNode ? 36 : 55}.png`,
      isDeployed: !!node.balloonNode && KC3Calc.countFleetBalloonShips(
        KC3SortieManager.fleetSent, KC3SortieManager.isCombinedSortie()
      ) > 0,
      title: [
        node.balloonNode ? KC3Meta.term("BattleBalloonNode") : "",
        node.atollNode ? KC3Meta.term("BattleAtollNode") : "",
      ].compact().join("\n"),
    };
  };

  /** Number of the support expedition fleet, empty if there is none. */
  const supportFleet = (node) => {
    if (!node.nightSupportInfo && (node.startsFromNight || !node.supportInfo)) {
      return "";
    }
    const info = node.supportInfo || node.nightSupportInfo;
    return (info.api_support_airatack || {}).api_deck_id
      || (info.api_support_hourai || {}).api_deck_id
      || "?";
  };

  const supportView = (node) => {
    const hasSupport = !!(node.supportFlag || node.nightSupportFlag || node.lbasFlag);
    return {
      icon: flagIcon("support", hasSupport),
      tip: (hasSupport && node.buildSupportAttackMessage(undefined, true, true))
        || KC3Meta.term("BattleSupportExped"),
      fleet: hasSupport ? supportFleet(node) : "",
      hasLandBases: !!node.lbasFlag,
      balloon: balloonView(node),
    };
  };

  const aaciView = (node) => ({
    icon: flagIcon("aaci", !!node.antiAirFire),
    title: node.buildAntiAirCutinMessage() || KC3Meta.term("BattleAntiAirCutIn"),
  });

  /** The friend fleet replaces the night battle flag. */
  const friendlyView = (node, battle) => ({
    icon: `${UI_PATH}dark_friendly.png`,
    title: node.buildFriendlyBattleMessage(battle),
  });

  /** The next battle after a day battle: none, night, or day again. */
  const nightChoiceView = (node) => {
    const hasNight = !!(node.yasenFlag & 1);
    const activeFleet = hasNight && node.enemyCombined ? KC3Calc.estimateNightActiveCombinedEnemy(node) : 0;
    return Object.assign(
      {
        icon: `${UI_PATH}dark_yasen${hasNight ? "-c" : "-x"}.png`,
        title: activeFleet > 0
          ? KC3Meta.term("BattleNightAgainst").format(activeFleet)
          : KC3Meta.term("BattleNightNeeded"),
        canSimulate: hasNight,
      },
      node.isNightToDay
        ? { icon: flagIcon("day", node.toDawnFlag & 1), title: KC3Meta.term("BattleDayNeeded") }
        : {},
      node.friendlySupportFlag ? friendlyView(node, node.battleDay) : {}
    );
  };

  /**
   * During a night battle.
   * @param {KC3Node} node
   * @param {string} [title] - tooltip of the day battle before it, which can name the enemy fleet
   */
  const nightView = (node, title = KC3Meta.term("BattleNightNeeded")) => Object.assign(
    { icon: flagIcon("yasen", true), title },
    node.friendlySupportFlag ? friendlyView(node) : {}
  );

  /**
   * The predicted battle rank.
   * @param {string} rank
   * @param {Object} [gauge] - damage of both sides in %
   * @param {string} [warning]
   */
  const ratingView = (rank, gauge = {}, warning = "") => ({
    icon: ratingIcon(rank),
    opacity: 0.5,
    title: [
      KC3Meta.term("BattleRating"),
      KC3Meta.term("BattleDamageGauges").format(
        gauge.enemy === undefined ? "?" : gauge.enemy,
        gauge.player === undefined ? "?" : gauge.player
      ),
      warning,
    ].compact().join("\n"),
  });

  // #endregion FLAGS

  // #region CONDITIONS

  const conditionView = (term, text, severity, title) => ({
    label: KC3Meta.term(term),
    text,
    severity: severity || "",
    title: title || "",
  });

  const detectionView = ({ detection }) =>
    conditionView("BattleDetection", detection[0], detection[1], detection[2]);

  const engagementView = ({ engagement }) =>
    conditionView("BattleEngangement", engagement[2] || engagement[0], engagement[1], engagement[3]);

  const airBattleView = (node) =>
    conditionView("BattleAirBattle", node.airbattle[0], node.airbattle[1], node.buildAirPowerMessage());

  /** One side of the contact: the plane, or a text if there is none. No text without data of the game. */
  const contactSide = (gearId, text) => {
    if (!(gearId > 0)) {
      return { text: text && KC3Meta.term("BattleContactNo") };
    }
    const gear = KC3Master.slotitem(gearId);
    return {
      icon: KC3Meta.itemIcon(gear.api_type[3]),
      title: KC3Meta.gearName(gear.api_name),
      gearId,
    };
  };

  const contactView = (node) => ({
    label: KC3Meta.term("BattleContact"),
    sides: [
      contactSide(node.fcontactId, node.fcontact),
      contactSide(node.econtactId, node.econtact),
    ],
  });

  const smokeView = (node) => {
    if (!KC3SortieManager.smokeRequested && !(node.smokeType > 0)) {
      return null;
    }
    return {
      isTriggered: node.smokeType > 0,
      level: node.smokeType || 0,
      title: KC3Meta.term("BattleSmokeScreen").format(node.smokeType),
    };
  };

  // #endregion CONDITIONS

  // #region PLANES

  /**
   * Plane counts before the battle, and the losses.
   * @param {Object} node - KC3Node
   * @param {boolean} [hasJets] - false for an air raid
   * @returns {Object[]} fighters of both sides, then bombers of both sides
   */
  const planesView = (node, hasJets = true) => {
    const count = (kind, side, index) => (hasJets && node[kind] ? node[kind][side][index] || 0 : 0);
    return emptyPlanes().map((view, index) => {
      const isFighter = index < 2;
      const side = index % 2 ? "abyssal" : "player";
      const planes = (isFighter ? node.planeFighters : node.planeBombers)[side];
      const jetKind = isFighter ? "planeJetFighters" : "planeJetBombers";
      if (!(count(jetKind, side, 0) > 0)) {
        return Object.assign(view, { before: planes[0], lost: planes[1] });
      }
      // The jets attack first, so their losses are not in the normal count
      const jetsLost = count("planeJetBombers", side, 1) + (isFighter ? count("planeJetFighters", side, 1) : 0);
      return Object.assign(view, {
        icon: KC3Meta.itemIcon(isFighter ? ICON_JET_FIGHTER : ICON_JET_BOMBER),
        before: planes[0] + jetsLost,
        lost: planes[1] + count(jetKind, side, 1),
      });
    });
  };

  // #endregion PLANES

  // #region AIR RAID

  const defenseView = (node) => {
    const bases = !node.fplaneFrom || node.fplaneFrom[0] === -1
      ? KC3Meta.term("BattleAirDefendNo")
      : KC3Meta.term("BattleAirDefendYes").format(node.fplaneFrom.join(","));
    const request = node.heavyDefenseRequest;
    if (request === undefined) {
      return conditionView("BattleAirDefend", bases, "", bases);
    }
    return Object.assign(
      conditionView("BattleAirDefend", bases, "", [
        `${bases} (${request})`,
        JSON.stringify(node.fplaneFromByWaves.map((value) => value || [])),
      ].join("\n")),
      { starColor: DEFENSE_REQUEST_COLORS[request] || "inherit" }
    );
  };

  const baseLossView = (node) => {
    const text = KC3Meta.airraiddamage(node.lostKind);
    if (node.lostKind === LOST_KIND_NONE) {
      return conditionView("BattleAirBaseLoss", text);
    }
    const damage = node.baseDamageByWaves
      ? `${node.baseDamage} [${node.baseDamageByWaves.join(",")}]`
      : node.baseDamage;
    const waves = node.lostKindByWaves
      ? `\n[${node.lostKindByWaves.map((kind) => KC3Meta.airraiddamage(kind) || "?").join(",")}]`
      : "";
    // https://wikiwiki.jp/kancolle/基地航空隊#airraid
    return conditionView("BattleAirBaseLoss", text, "bad",
      KC3Meta.term("BattleAirBaseLossTip").format(damage, Math.round(node.baseDamage * 0.9 + 0.1)) + waves);
  };

  /**
   * An air raid on the land bases.
   * @param {Object} node - KC3Node with `battleDestruction`
   * @returns {Object} value for `store.battle`
   */
  const airRaidView = (node) => Object.assign(empty(), {
    mode: "battle",
    isAirRaid: true,
    enemy: enemyView(node, { isCombined: false, hasHp: false }),
    formation: formationView(node),
    detection: defenseView(node),
    engagement: baseLossView(node),
    contact: contactView(node),
    airBattle: conditionView("BattleAirBattle",
      node.airbattleIdByWaves
        ? node.airbattleIdByWaves.map((id) => KC3Meta.airbattle(id)[0] || "?").join(",")
        : node.airbattle[0],
      node.airbattle[1], node.buildAirPowerMessage(true)),
    planes: planesView(node, false),
  });

  // #endregion AIR RAID

  return {
    empty,
    flagIcon,
    ratingIcon,
    enemyView,
    formationView,
    supportView,
    aaciView,
    nightChoiceView,
    nightView,
    ratingView,
    detectionView,
    engagementView,
    contactView,
    airBattleView,
    smokeView,
    planesView,
    airRaidView,
  };
})();
