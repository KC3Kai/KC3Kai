/* global KC3PanelApp */

/** Enemy fleets that the player met before at a node. */
KC3PanelApp.encounters = (() => {
  "use strict";

  const store = KC3PanelApp.store;

  /** Ships of the first enemy fleet */
  const FLEET_SIZE = 6;

  // #region VIEWS

  const shipView = (masterId) => ({
    masterId,
    icon: KC3Meta.abyssIcon(masterId),
    borderClass: KC3Meta.abyssShipBorderClass(masterId),
    title: `${masterId}: ${KC3Meta.abyssShipName(masterId)}`,
  });

  /** The enemy fleet that the game shows before the battle, without a formation. */
  const previewView = (fleets) => {
    const ids = [].concat(...fleets.map((fleet) => fleet.api_ship_ids || []));
    return {
      key: "preview",
      isCombined: ids.length > FLEET_SIZE,
      ships: ids.filter((id) => id > 0).map(shipView),
    };
  };

  /** True if the encounter can be the fleet of the preview. */
  const isMatched = (fleets, ids) => fleets.length > 0 && fleets.every(({ api_ship_ids: preview, api_kind: kind }, index) => {
    const known = index > 0 ? ids.slice(FLEET_SIZE, FLEET_SIZE * 2) : ids.slice(0, FLEET_SIZE);
    return preview.length > 0
      && preview.every((id, position) => id === known[position])
      && (kind > 0 || preview.length === known.filter((id) => id > 0).length);
  });

  const encounterTitle = (encounter, ids) => {
    const power = KC3Calc.enemyFighterPower(ids)[0];
    return [
      `${encounter.name || "???"} x${encounter.count || 1}`,
      KC3Meta.formationText(encounter.form),
      encounter.exp ? `${KC3Meta.term("PvpBaseExp")}: ${encounter.exp}` : "",
      power ? KC3Meta.term("InferredFighterPower").format(KC3Calc.fighterPowerIntervals(power)) : "",
    ].filter((line) => !!line).join("\n");
  };

  /**
   * @param {Object} encounter - database record
   * @param {Object[]} fleets - enemy preview of the node
   * @returns {Object|null} null for a wrong record, also from before the new abyssal ship ids
   */
  const encounterView = (encounter, fleets) => {
    const ids = JSON.parse(encounter.ke || null);
    if (!Array.isArray(ids) || !(encounter.form > 0)
      || ids.some((id) => id > 0 && !KC3Master.isAbyssalShip(id))) {
      return null;
    }
    return {
      key: `${encounter.form}-${encounter.ke}`,
      formation: encounter.form,
      formationIcon: KC3Meta.formationIcon(encounter.form),
      title: encounterTitle(encounter, ids),
      isCombined: ids.length > FLEET_SIZE,
      isMatched: isMatched(fleets, ids),
      ids,
      ships: ids.filter((id) => id > 0).map(shipView),
    };
  };

  // #endregion VIEWS

  /**
   * Show the known fleets of a node.
   * @param {Object} node - KC3Node, the current node
   */
  const load = (node) => {
    const { map_world: world, map_num: map, map_difficulty: difficulty } = KC3SortieManager;
    const fleets = node.enemyPreview || [];
    const preview = fleets.length > 0
      ? [
        previewView(fleets),
      ]
      : [];
    store.encounters = preview;
    // Only the encounters of this edge: other edges to the same node have their own records
    KC3Database.con.encounters
      .filter((record) => record.world === world && record.map === map
        && record.node === node.id && record.diff === difficulty)
      .toArray()
      .then((records) => {
        // The battle can start before the database answers
        if (store.battle.mode !== "encounters" || KC3SortieManager.currentNode() !== node) {
          return;
        }
        store.encounters = preview.concat(records
          .sort((record, other) => (other.count || 1) - (record.count || 1))
          .map((record) => encounterView(record, fleets))
          .filter((view) => !!view));
      })
      .catch((error) => console.error("Loading node encounters failed", error));
  };

  const openPage = () => {
    const { map_world: world, map_num: map, map_difficulty: difficulty } = KC3SortieManager;
    KC3PanelApp.services.openStrategyRoom(`encounters-${world}-${map}-0-${difficulty}`);
  };

  /**
   * Open the battle simulator with this enemy.
   * @param {Object} encounter - see `encounterView`
   * @param {boolean} isPopup
   */
  const simulate = ({ formation, ids }, isPopup) => {
    const data = KC3SortieManager.prepareSimData({
      formation,
      main: ids.slice(0, FLEET_SIZE),
      escort: ids.slice(FLEET_SIZE, FLEET_SIZE * 2),
    });
    if (data) {
      KC3PanelApp.services.openSimulator(data, isPopup);
    }
  };

  return {
    load,
    openPage,
    simulate,
  };
})();
