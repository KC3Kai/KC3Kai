/* global KC3PanelApp */

/** Total values of the shown fleet: level, LoS, air power, anti-air and speed. */
KC3PanelApp.fleetSummary = (() => {
  "use strict";

  const { store, fleetSelect } = KC3PanelApp;

  const isCombined = () => store.selectedFleet === fleetSelect.COMBINED;

  /** The air power of the combined fleet against a combined enemy fleet */
  const isCombinedAir = () => isCombined() && !!ConfigManager.air_combined;

  // #region VIEW

  const antiAir = ([main, escort]) => (escort
    ? Math.floor(AntiAir.fleetCombinedAdjustedAntiAir(
      main, escort, AntiAir.getFormationModifiers(ConfigManager.aaFormation)
    ))
    : main.adjustedAntiAir(ConfigManager.aaFormation));

  const speed = (fleets) => {
    // `speed()` also updates `minSpeed`
    const texts = fleets.map((fleet) => fleet.speed());
    return fleets.length > 1
      ? KC3Meta.shipSpeed(Math.min(...fleets.map((fleet) => fleet.minSpeed)))
      : texts[0];
  };

  const lineOfSight = (fleets) =>
    Math.qckInt("floor", fleets.map((fleet) => fleet.eLoS()).sumValues(), 1);

  const airPower = ([main, escort]) => (escort
    ? KC3Calc.getFleetsFighterPowerText(main, escort, true)
    : KC3Calc.getFleetsFighterPowerText(main));

  /**
   * @param {Object[]} fleets - see `fleetSelect.fleets`
   * @returns {Object}
   */
  const view = (fleets) => ({
    level: fleets.map((fleet) => fleet.totalLevel()).sumValues(),
    lineOfSight: lineOfSight(fleets),
    lineOfSightIcon: `/assets/img/stats/los${ConfigManager.elosFormula}.png`,
    air: airPower(fleets),
    isCombinedAir: isCombinedAir(),
    antiAir: antiAir(fleets),
    formation: ConfigManager.aaFormation,
    formationTitle: KC3Meta.formationText(ConfigManager.aaFormation) + KC3Meta.term("PanelFormationTip"),
    speed: speed(fleets),
  });

  // #endregion VIEW

  // #region TOOLTIPS

  /** Tooltip texts, calculated when they open. */
  const tips = {
    level() {
      const [main, escort] = fleetSelect.fleets();
      const exp = main.estimatePvpBaseExp();
      const firstFleetText = store.selectedFleet === 1
        ? KC3Meta.term("FirstFleetLevelTip").format(exp.base, exp.rankSingame)
        : "";
      return firstFleetText + "\n" + KC3Calc.buildFleetsTotalStatsText(main, escort);
    },

    lineOfSight() {
      const [main, escort] = fleetSelect.fleets();
      return escort
        ? KC3Calc.buildFleetsElosText(main, escort, fleetSelect.COMBINED)
        : KC3Calc.buildFleetsElosText(main);
    },

    air() {
      const [main, escort] = fleetSelect.fleets();
      return KC3Calc.buildFleetsFighterPowerText(main, escort, isCombined(), store.summary.air)
        + KC3Calc.buildFleetsAirstrikePowerText(main, escort, isCombined())
        + KC3Calc.buildFleetsContactChanceText(main, escort, isCombined(), isCombinedAir() ? 6 : 4);
    },

    antiAir() {
      return KC3Meta.term("PanelFleetAATip")
        + "\n" + KC3Calc.buildFleetsAdjustedAntiAirText(...fleetSelect.fleets());
    },

    speed: () => KC3Calc.buildFleetsSpeedText(...fleetSelect.fleets()),
  };

  // #endregion TOOLTIPS

  // #region ACTIONS

  /**
   * Change a setting and show the new values.
   * @param {Function} change
   */
  const changeMode = (change) => {
    if (store.selectedFleet === fleetSelect.LBAS) {
      return;
    }
    change();
    KC3PanelApp.handlers.Fleet();
  };

  const nextLineOfSight = () => changeMode(() => ConfigManager.scrollElosMode());

  const nextAirMode = () => changeMode(() => ConfigManager.scrollFighterPowerMode());

  const toggleCombinedAir = () => changeMode(() => {
    ConfigManager.loadIfNecessary();
    ConfigManager.air_combined = !ConfigManager.air_combined;
    ConfigManager.save();
  });

  const nextAir = () => (isCombined() ? toggleCombinedAir() : nextAirMode());

  const nextFormation = () => changeMode(() => ConfigManager.scrollAntiAirFormation(isCombined()));

  // #endregion ACTIONS

  return {
    view,
    lineOfSight,
    airPower,
    tips,
    nextLineOfSight,
    nextAir,
    nextAirMode,
    nextFormation,
  };
})();
