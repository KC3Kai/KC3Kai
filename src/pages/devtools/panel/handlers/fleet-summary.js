/* global KC3PanelApp */

/** Total values of the shown fleet: level, LoS, air power, anti-air, speed and transport points. */
KC3PanelApp.fleetSummary = (() => {
  "use strict";

  const { store, fleetSelect } = KC3PanelApp;

  // #region CONSTANTS

  /** Node factors of the LoS formula 33, the same numbers as in `ConfigManager.elosFormula` */
  const LINE_OF_SIGHT_FACTORS = [
    1,
    2,
    3,
    4,
  ];

  const FORMATIONS_SINGLE = [
    1,
    2,
    3,
    4,
    5,
    6,
  ];

  const FORMATIONS_COMBINED = [
    11,
    12,
    13,
    14,
  ];

  // #endregion CONSTANTS

  const isCombined = () => store.selectedFleet === fleetSelect.COMBINED;

  /** The air power of the combined fleet against a combined enemy fleet */
  const isCombinedAir = () => isCombined() && !!ConfigManager.air_combined;

  // #region VIEW

  const antiAir = ([main, escort], formation) => (escort
    ? Math.floor(AntiAir.fleetCombinedAdjustedAntiAir(
      main, escort, AntiAir.getFormationModifiers(formation)
    ))
    : main.adjustedAntiAir(formation));

  /**
   * The possible formations of the shown fleet.
   * @returns {Array<{id: number, name: string, antiAir: number}>}
   */
  const formations = () => {
    const fleets = fleetSelect.fleets();
    return (isCombined() ? FORMATIONS_COMBINED : FORMATIONS_SINGLE).map((id) => ({
      id,
      name: KC3Meta.formationText(id),
      antiAir: antiAir(fleets, id),
    }));
  };

  const speed = (fleets) => {
    // `speed()` also updates `minSpeed`
    const texts = fleets.map((fleet) => fleet.speed());
    return fleets.length > 1
      ? KC3Meta.shipSpeed(Math.min(...fleets.map((fleet) => fleet.minSpeed)))
      : texts[0];
  };

  const sumFloorOne = (values) => Math.qckInt("floor", values.sumValues(), 1);

  const lineOfSight = (fleets) => sumFloorOne(fleets.map((fleet) => fleet.eLoS()));

  const transport = (fleets) => {
    const [pointsA, pointsS] = KC3PanelApp.fleetStatus.transportPoints(fleets);
    return [
      { rank: "S", points: pointsS },
      { rank: "A", points: pointsA },
    ];
  };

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
    lineOfSightFormula: Number(ConfigManager.elosFormula),
    lineOfSightFactors: LINE_OF_SIGHT_FACTORS.map((factor) =>
      sumFloorOne(fleets.map((fleet) => fleet.eLos4(factor)))),
    lineOfSightIcon: `/assets/img/stats/los${ConfigManager.elosFormula}.png`,
    air: airPower(fleets),
    isCombinedAir: isCombinedAir(),
    antiAir: antiAir(fleets, ConfigManager.aaFormation),
    formation: ConfigManager.aaFormation,
    formationText: KC3Meta.formationText(ConfigManager.aaFormation),
    formationTitle: KC3Meta.formationText(ConfigManager.aaFormation) + KC3Meta.term("PanelFormationTip"),
    speed: speed(fleets),
    transport: transport(fleets),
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

  const setFormation = (id) => changeMode(() => {
    ConfigManager.loadIfNecessary();
    ConfigManager.aaFormation = id;
    ConfigManager.save();
  });

  // #endregion ACTIONS

  return {
    view,
    lineOfSight,
    airPower,
    formations,
    tips,
    nextLineOfSight,
    nextAir,
    nextAirMode,
    nextFormation,
    setFormation,
  };
})();
