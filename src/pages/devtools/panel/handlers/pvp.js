/* global KC3PanelApp */

/** Lists of the PvP opponents, before the battle. */
KC3PanelApp.pvp = (() => {
  "use strict";

  const { store, handlers, activity, fleetSelect } = KC3PanelApp;

  // #region CONSTANTS

  /** The list gives the rank as a Japanese text; the index is the rank id */
  const RANKS = [
    "",
    "元帥",
    "大将",
    "中将",
    "少将",
    "大佐",
    "中佐",
    "新米中佐",
    "少佐",
    "中堅少佐",
    "新米少佐",
  ];

  /** Battle rating by the state of the opponent; 0 = not fought */
  const STATE_RATINGS = [
    "",
    "E",
    "D",
    "C",
    "B",
    "A",
    "S",
  ];

  /** Each player has this number of gear slots more than the API says */
  const GEAR_SLOTS_FIXED = 3;

  // #endregion CONSTANTS

  // #region OPPONENTS

  const friends = () => (ConfigManager.pan_pvp_friends || "").split(/[\r\n]/).filter((name) => !!name);

  const enemyView = (enemy) => ({
    id: enemy.api_member_id || enemy.api_id,
    name: enemy.api_enemy_name,
    isFriend: friends().includes(enemy.api_enemy_name),
    level: enemy.api_enemy_level,
    rank: KC3Meta.rank(RANKS.indexOf(enemy.api_enemy_rank)),
    comment: enemy.api_enemy_comment,
    medals: enemy.api_medals,
    rating: STATE_RATINGS[enemy.api_state] || "",
    shipIcon: KC3Meta.shipIcon(enemy.api_enemy_flag_ship),
    shipName: KC3Meta.shipName(enemy.api_enemy_flag_ship),
  });

  /**
   * Add or remove a friend mark, and save it in the settings.
   * @param {string} name - name of the opponent
   */
  const toggleFriend = (name) => {
    const names = friends();
    const index = names.indexOf(name);
    if (index >= 0) {
      names.splice(index, 1);
    } else {
      names.push(name);
    }
    ConfigManager.pan_pvp_friends = names.join("\n");
    ConfigManager.save();
    const view = store.result.view;
    store.result = Object.assign({}, store.result, {
      view: Object.assign({}, view, {
        enemies: view.enemies.map((enemy) => Object.assign({}, enemy, { isFriend: names.includes(enemy.name) })),
      }),
    });
  };

  handlers.PvPList = (data) => {
    if (!ConfigManager.info_pvp_info) {
      return;
    }
    activity.showResult("pvp-list", () => ({
      kind: KC3Meta.term(`PvpListCreateType${data.api_create_kind}`),
      enemies: Object.values(data.api_list).map(enemyView),
    }));
  };

  // #endregion OPPONENTS

  // #region OPPONENT FLEET

  const shipView = (ship) => ({
    id: ship.api_id,
    masterId: ship.api_ship_id,
    icon: KC3Meta.shipIcon(ship.api_ship_id),
    type: KC3Meta.stype(KC3Master.ship(ship.api_ship_id).api_stype),
    name: KC3Meta.shipName(ship.api_ship_id),
    level: ship.api_level,
    stars: 1 + ship.api_star,
  });

  /**
   * Exp of the battle for the selected fleet.
   * @param {Object} fleet - KC3Fleet of the player
   * @param {Object[]} apiShips - the first two ships of the opponent give the exp
   * @returns {{exp: Object, ctBonus: number, ctBonusSub: number}}
   */
  const expOf = (fleet, apiShips) => {
    const { ctBonus, ctBonusSub } = fleet.lookupKatoriClassBonus();
    const levels = apiShips.slice(0, 2).map((ship) => (ship.api_id > 0 ? ship.api_level : 0));
    const exp = fleet.estimatePvpBaseExp(levels[0] || 0, levels[1] || 0, ctBonus, ctBonusSub);
    return { exp, ctBonus, ctBonusSub };
  };

  /**
   * @param {Object} values - see `expOf`
   * @returns {{expText: string, expTitle: string}}
   */
  const expView = ({ exp, ctBonus, ctBonusSub }) => {
    const singleText = exp.baseMin < exp.base ? `${exp.rankSingameMin}~${exp.rankSingame}` : exp.rankSingame;
    return {
      expText: exp.rankS || "?",
      expTitle: [
        `${KC3Meta.term("PvpBaseExp")}: ${exp.base}`,
        `SS/S: ${exp.rankS}`,
        `A/B: ${exp.rankA}`,
        `C: ${exp.rankC}`,
        `D: ${exp.rankD}`,
        ctBonus !== 1 ? `${KC3Meta.term("PvpDispBaseExpWoCT").format(ctBonus)}: ${singleText}` : "",
        ctBonusSub !== 1 ? `${KC3Meta.term("PvpExpForSSwAsahi").format(ctBonusSub)}: ${exp.expectedSub}` : "",
      ].filter((line) => !!line).join("\n"),
    };
  };

  handlers.PvPFleet = (data) => {
    if (!ConfigManager.info_pvp_info) {
      return;
    }
    const selected = store.selectedFleet;
    const fleet = PlayerManager.fleets[selected >= fleetSelect.COMBINED ? 0 : selected - 1];
    const ships = Object.values(data.api_deck.api_ships);
    const knownShips = ships.filter((ship) => ship.api_id > 0);
    const formation = fleet.predictOpponentFormation(knownShips.map((ship) => ship.api_ship_id));
    const expValues = expOf(fleet, ships);
    activity.showResult("pvp-fleet", () => Object.assign({
      name: data.api_nickname,
      level: data.api_level,
      rank: KC3Meta.rank(data.api_rank),
      exp: data.api_experience[0],
      comment: data.api_cmt,
      shipSlots: data.api_ship.join(" /"),
      gearSlots: `${data.api_slotitem[0]} /${GEAR_SLOTS_FIXED + data.api_slotitem[1]}`,
      furniture: data.api_furniture,
      fleetName: data.api_deckname,
      ships: knownShips.map(shipView),
      formationIcon: KC3Meta.formationIcon(formation),
      formationText: KC3Meta.formationText(formation),
    }, expView(expValues)));
  };

  // #endregion OPPONENT FLEET

  return {
    toggleFriend,
  };
})();
