/* global KC3PanelApp */

/** Selection of the fleet or land base view. */
KC3PanelApp.fleetSelect = (() => {
  "use strict";

  const store = KC3PanelApp.store;

  const COMBINED = 5;

  const LBAS = 6;

  /** Milliseconds to wait for the next wheel step before the view changes */
  const STEP_DELAY = 100;

  let stepTimer = 0;

  /** The selected single fleet number; the main fleet for the combined fleet and land bases. */
  const singleFleet = () => (store.selectedFleet > 4 ? 1 : store.selectedFleet);

  /**
   * The fleets of the current view.
   * @returns {Object[]} main fleet and, for the combined fleet, escort fleet
   */
  const fleets = () => {
    if (store.selectedFleet === COMBINED) {
      return PlayerManager.fleets.slice(0, 2);
    }
    return [
      PlayerManager.fleets[singleFleet() - 1],
    ];
  };

  /** Show the data of the selected view. */
  const refresh = () => {
    clearTimeout(stepTimer);
    KC3PanelApp.planner.applyConfig();
    if (store.selectedFleet === LBAS) {
      KC3PanelApp.handlers.Lbas();
      return;
    }
    KC3PanelApp.handlers.Fleet();
  };

  /**
   * @param {number|string} target - 1 to 6, "combined" or "lbas"
   */
  const select = (target) => {
    store.selectedFleet = { combined: COMBINED, lbas: LBAS }[target] || Number(target);
    refresh();
  };

  /**
   * Select, and show the data after the user stops. For the wheel and the hotkeys.
   * @param {number} number - 1 to 6
   */
  const selectLater = (number) => {
    clearTimeout(stepTimer);
    const isAtOnce = [store.selectedFleet, number].includes(LBAS);
    store.selectedFleet = number;
    if (isAtOnce) {
      // To the land bases: the wheel can scroll the list. From them: the previous fleet does not show.
      refresh();
      return;
    }
    stepTimer = setTimeout(refresh, STEP_DELAY);
  };

  /**
   * Select the next or the previous view.
   * @param {number} direction - 1 or -1
   */
  const step = (direction) => selectLater((store.selectedFleet + direction).wrap(1, LBAS));

  /**
   * The nearest element that scrolls by itself.
   * @param {Element} target
   * @param {Element} container - the search stops here
   * @returns {?Element}
   */
  const findScrollable = (target, container) => {
    for (let element = target; element && element !== container; element = element.parentElement) {
      const isScroller = /auto|scroll|overlay/.test(window.getComputedStyle(element).overflowY);
      if (isScroller && element.scrollHeight > element.clientHeight) {
        return element;
      }
    }
    return null;
  };

  /**
   * True if the wheel scrolls a list under the mouse, which is not at its end.
   * The listener must not be passive, or the list can be at its end before this check.
   * @param {WheelEvent} event
   * @returns {boolean}
   */
  const canListScroll = (event) => {
    const scrollable = findScrollable(event.target, event.currentTarget);
    if (!scrollable) {
      return false;
    }
    const { scrollTop, clientHeight, scrollHeight } = scrollable;
    return event.deltaY > 0 ? scrollTop + clientHeight < scrollHeight - 1 : scrollTop > 0;
  };

  /**
   * The wheel changes the view, but a list under the mouse scrolls to its end first.
   * @param {WheelEvent} event
   */
  const onWheel = (event) => {
    if (canListScroll(event)) {
      return;
    }
    step(event.deltaY > 0 ? 1 : -1);
  };

  /**
   * Select the view that the game shows, if the setting and the current view permit it.
   * @param {number|string} target - 1 to 4, "combined" or "lbas"
   * @returns {boolean} true if the view changed
   */
  const follow = (target) => {
    if (!ConfigManager.info_auto_fleet_view) {
      return false;
    }
    const isShown = {
      [COMBINED]: ["combined", 1, 2],
      [LBAS]: ["lbas"],
    }[store.selectedFleet] || [store.selectedFleet];
    if (isShown.includes(typeof target === "string" && !isNaN(target) ? Number(target) : target)) {
      return false;
    }
    select(target);
    return true;
  };

  return {
    COMBINED,
    LBAS,
    singleFleet,
    fleets,
    refresh,
    select,
    selectLater,
    canListScroll,
    onWheel,
    follow,
  };
})();
