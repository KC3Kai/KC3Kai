/* global KC3PanelApp */

(() => {
  "use strict";

  const { store, keepEqual, keepEqualItems, fleetSelect } = KC3PanelApp;

  // #region SHIPS

  /**
   * What one fleet does in the current sortie.
   * @param {number} fleetNumber - 1 to 4
   * @returns {{isSent: boolean, isEscort: boolean}} isEscort: 2nd fleet of a sent combined fleet
   */
  const sortieRole = (fleetNumber) => {
    const isEscort = fleetNumber === 2 && KC3SortieManager.isCombinedSortie();
    return {
      isEscort,
      isSent: !isEscort && KC3SortieManager.fleetSent === fleetNumber,
    };
  };

  /**
   * Battle marks of a ship at the current node: used damecon, star shell, and so on.
   * @param {Object} role - see `sortieRole`
   * @param {number} index - position in the fleet, from 0
   * @returns {Object} flags for `KC3PanelApp.shipView`
   */
  const battleFlags = (role, index) => {
    const isOnSortie = KC3SortieManager.isOnSortie();
    const isUsed = role.isSent || role.isEscort;
    if (!isUsed || !(isOnSortie || KC3SortieManager.isPvP())) {
      return {};
    }
    const node = KC3SortieManager.currentNode();
    const dameCons = role.isEscort ? node.dameConConsumedEscort : node.dameConConsumed;
    const cutins = ConfigManager.info_compass && ConfigManager.info_battle
      ? node.sortieSpecialCutins || []
      : [];
    return {
      dameConConsumed: isOnSortie && (dameCons || [])[index],
      // The escort fleet fires the star shell of a combined fleet
      isStarShellUsed: node.flarePos === index + 1
        && role.isEscort === KC3SortieManager.isCombinedSortie(),
      noAirBombingDamage: KC3SortieManager.isPlayerNotTakenAirBombingDamage(node, index, role.isEscort),
      hasSmoke: node.smokeType > 0,
      isSpecialCutin: Number(cutins[index]) === (role.isEscort ? 2 : 1),
    };
  };

  /**
   * View values of all ships of a fleet.
   * @param {number} fleetNumber - 1 to 4
   * @param {Object[]} before - shown ships, kept if they are equal
   * @returns {Object[]}
   */
  const fleetShips = (fleetNumber, before) => {
    const role = sortieRole(fleetNumber);
    const ships = PlayerManager.fleets[fleetNumber - 1].ships
      .map((rosterId, index) => ({ rosterId, index }))
      .filter(({ rosterId }) => rosterId > 0)
      .map(({ rosterId, index }) => KC3PanelApp.shipView(rosterId, battleFlags(role, index)));
    return keepEqualItems(before, ships, "rosterId");
  };

  /**
   * Rows of the longest move between two ship lists.
   * @param {Object[]} before - shown ships
   * @param {Object[]} after - new ships
   * @param {number} rows - result of the last change, kept if no ship has a new place: the
   *   boxes can still slide when the same data comes again
   * @returns {number} 1 or more
   */
  const moveRows = (before, after, rows) => {
    const idsBefore = before.map(({ rosterId }) => rosterId);
    const idsAfter = after.map(({ rosterId }) => rosterId);
    if (idsBefore.join() === idsAfter.join()) {
      return rows;
    }
    const moves = idsAfter
      .filter((id) => idsBefore.includes(id))
      .map((id) => Math.abs(idsAfter.indexOf(id) - idsBefore.indexOf(id)));
    return Math.max(1, ...moves);
  };

  const updateShips = () => {
    const isCombined = store.selectedFleet === fleetSelect.COMBINED;
    const { main, escort, moveRowsMain, moveRowsEscort } = store.fleet;
    const id = isCombined ? 1 : store.selectedFleet;
    const mainNew = fleetShips(id, main);
    const escortNew = isCombined ? fleetShips(2, escort) : [];
    store.fleet = {
      id,
      isCombined,
      main: mainNew,
      escort: escortNew,
      moveRowsMain: moveRows(main, mainNew, moveRowsMain),
      moveRowsEscort: moveRows(escort, escortNew, moveRowsEscort),
    };
  };

  // #endregion SHIPS

  // #region BUTTONS

  /** The fleet that must be ready before a sortie, as in `api_get_member/sortie_conditions`. */
  const checkedFleet = () => {
    const fleetNumber = ConfigManager.alert_pre_sortie;
    return fleetNumber > 0 && fleetNumber <= 2 && PlayerManager.fleets[2].isStrikingForce()
      ? 3
      : fleetNumber;
  };

  /** States of the fleet buttons. */
  const updateButtons = () => {
    const checked = checkedFleet();
    store.fleetButtons = keepEqualItems(store.fleetButtons, PlayerManager.fleets.map((fleet, index) => ({
      number: index + 1,
      title: fleet.name || "",
      isChecked: checked === index + 1,
      classes: {
        onExped: fleet.isOnExped(),
        needsSupply: !fleet.isSupplied(),
        hasTaiha: fleet.hasTaiha(),
      },
    })));
    store.combinedType = Number(PlayerManager.combinedFleet) || 0;
  };

  // #endregion BUTTONS

  // #region SUMMARY

  /** The fleets of the shown summary. The land base view keeps the summary of the last fleet view. */
  let summaryFleets = [];

  const updateSummary = () => {
    summaryFleets = fleetSelect.fleets();
    store.summary = keepEqual(store.summary, KC3PanelApp.fleetSummary.view(summaryFleets));
  };

  /** Make the texts of the summary again, after a language change. */
  KC3PanelApp.updateSummaryTexts = () => {
    if (!summaryFleets.length) {
      return;
    }
    store.summary = KC3PanelApp.language.withNewTexts(store.summary, KC3PanelApp.fleetSummary.view(summaryFleets));
  };

  // #endregion SUMMARY

  // #region EVENTS

  /**
   * @param {Object} [data]
   * @param {number|string} [data.switchTo] - view that the game shows, see `fleetSelect.follow`
   * @param {boolean} [data.quickStatus] - only the buttons and the alert
   */
  KC3PanelApp.handlers.Fleet = (data = {}) => {
    if (data.switchTo !== undefined && fleetSelect.follow(data.switchTo)) {
      return;
    }
    KC3PanelApp.timers.setExpeditionFaces();
    KC3PanelApp.taihaAlert.update();
    updateButtons();
    KC3PanelApp.landBases.updateStatus();
    if (KC3PanelApp.planner.followStart()) {
      return;
    }
    if (store.selectedFleet === fleetSelect.LBAS || data.quickStatus) {
      return;
    }
    KC3PanelApp.handlers.UpdateExpeditionPlanner();

    updateShips();
    updateSummary();
    KC3PanelApp.moonStats.update();
    store.status = ConfigManager.info_fleetstat
      ? keepEqual(store.status, KC3PanelApp.fleetStatus.view(summaryFleets))
      : null;
    KC3PanelApp.timers.update();
  };

  // #endregion EVENTS
})();
