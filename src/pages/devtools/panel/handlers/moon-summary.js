/* global KC3PanelApp */

/** Fleet values that only Moonlight shows. */
KC3PanelApp.moonSummary = (() => {
  "use strict";

  const { store, fleetSelect } = KC3PanelApp;

  // #region CONSTANTS

  /** Node factors of the LoS formula 33 */
  const LINE_OF_SIGHT_FACTORS = [
    1,
    2,
    3,
    4,
  ];

  /** Stat names of `KC3Fleet.totalStats`, with the improvement bonus of expeditions */
  const STATS = [
    "fp",
    "tp",
    "aa",
    "as",
    "ls",
  ];

  // #endregion CONSTANTS

  const floorOne = (value) => Math.qckInt("floor", value, 1);

  /**
   * @param {Object[]} fleets - see `fleetSelect.fleets`
   * @returns {Object}
   */
  const view = (fleets) => {
    const [rankA, rankS] = KC3PanelApp.fleetStatus.transportPoints(fleets);
    const stats = Object.sumValuesByKey(...fleets.map((fleet) => fleet.totalStats(true, false, false)));
    const statsExped = Object.sumValuesByKey(...fleets.map((fleet) => fleet.totalStats(true, "exped", true)));
    return {
      lineOfSight: LINE_OF_SIGHT_FACTORS.map((factor) =>
        `x${factor}: ${floorOne(fleets.map((fleet) => fleet.eLos4(factor)).sumValues())}`),
      formationText: KC3Meta.formationText(ConfigManager.aaFormation),
      transportRankA: `A: ${rankA}`,
      transportRankS: `S: ${rankS}`,
      transportTitle: KC3PanelApp.fleetStatus.transportTitle(fleets),
      stats: STATS.map((name) => ({
        name,
        value: stats[name],
        improved: floorOne(statsExped[name]),
      })),
    };
  };

  /** Only for the active Moonlight theme: the other themes do not pay for these values. */
  const update = () => {
    if (!KC3PanelApp.themes.current().isMoon
      || !store.isRunning
      || store.selectedFleet === fleetSelect.LBAS) {
      return;
    }
    store.moonSummary = KC3PanelApp.keepEqual(store.moonSummary, view(fleetSelect.fleets()));
  };

  return {
    update,
  };
})();
