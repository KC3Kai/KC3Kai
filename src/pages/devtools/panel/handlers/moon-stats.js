/* global KC3PanelApp */

/** Total stats of the shown fleet, which only Moonlight shows. */
KC3PanelApp.moonStats = (() => {
  "use strict";

  const { store, fleetSelect } = KC3PanelApp;

  /** Stat names of `KC3Fleet.totalStats`, with the improvement bonus of expeditions */
  const STATS = [
    "fp",
    "tp",
    "aa",
    "as",
    "ls",
  ];

  /**
   * @param {Object[]} fleets - see `fleetSelect.fleets`
   * @returns {Array<{name: string, value: number, improved: number}>}
   */
  const view = (fleets) => {
    const stats = Object.sumValuesByKey(...fleets.map((fleet) => fleet.totalStats(true, false, false)));
    const statsExped = Object.sumValuesByKey(...fleets.map((fleet) => fleet.totalStats(true, "exped", true)));
    return STATS.map((name) => ({
      name,
      value: stats[name],
      improved: Math.qckInt("floor", statsExped[name], 1),
    }));
  };

  /** Only for the active Moonlight theme: the other themes do not pay for these values. */
  const update = () => {
    if (!KC3PanelApp.themes.current().isMoon
      || !store.isRunning
      || store.selectedFleet === fleetSelect.LBAS) {
      return;
    }
    store.moonStats = KC3PanelApp.keepEqual(store.moonStats, view(fleetSelect.fleets()));
  };

  return {
    update,
  };
})();
