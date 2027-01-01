/* global KC3PanelApp */

/** Past battles and air raids of the sortie: `store.battle` is the live view, the node entries keep the old ones. */
KC3PanelApp.battleHistory = (() => {
  "use strict";

  const store = KC3PanelApp.store;

  /** Modes of `store.battle` that are worth a look back; the others have no battle yet */
  const MODES_KEPT = [
    "battle",
    "resource",
    "text",
  ];

  // #region KEEP

  const updateNode = (index, values) => {
    const nodes = store.sortie.nodes.slice();
    nodes[index] = Object.assign({}, nodes[index], values);
    store.sortie = Object.assign({}, store.sortie, { nodes });
  };

  /** Keep the live view in the last node, before the fleet goes to the next one. */
  const keepBattle = () => {
    const index = store.sortie.nodes.length - 1;
    const { battle } = store;
    // An air raid has its own entry
    if (index < 0 || battle.isAirRaid || !MODES_KEPT.includes(battle.mode)) {
      return;
    }
    updateNode(index, {
      // The simulator uses the current fleet, so it is wrong for a past battle
      battle: Object.assign({}, battle, { night: Object.assign({}, battle.night, { canSimulate: false }) }),
    });
  };

  /**
   * @param {number} index - position of the node in the sortie
   * @param {Object} view - see `battleView.airRaidView`
   * @param {Object} enemy - data for the tooltips; a battle on the same node replaces it in KC3Node
   */
  const keepRaid = (index, view, enemy) => updateNode(index, { raid: { view, enemy } });

  // #endregion KEEP

  // #region VIEWS

  /**
   * All views in time order; on one node the air raid is before the battle.
   * @returns {{index: number, isAirRaid: boolean, isLive: boolean}[]} the last one is the live view
   */
  const steps = () => {
    const { nodes } = store.sortie;
    const last = nodes.length - 1;
    const list = [];
    nodes.forEach(({ raid, battle }, index) => {
      if (raid && !(index === last && store.battle.isAirRaid)) {
        list.push({ index, isAirRaid: true, isLive: false });
      }
      if (battle && index !== last) {
        list.push({ index, isAirRaid: false, isLive: false });
      }
    });
    list.push({ index: last, isAirRaid: !!store.battle.isAirRaid, isLive: true });
    return list;
  };

  /** Position of the shown view in `steps`. */
  const currentStep = (list) => {
    const selection = store.battleSelection;
    const position = selection
      ? list.findIndex(({ index, isAirRaid }) => index === selection.index && isAirRaid === selection.isAirRaid)
      : -1;
    return position < 0 ? list.length - 1 : position;
  };

  /**
   * The step that shows.
   * @returns {{index: number, isAirRaid: boolean, isLive: boolean}}
   */
  const shownStep = () => {
    const list = steps();
    return list[currentStep(list)];
  };

  /**
   * The view that the battle page shows.
   * @returns {Object} see `battleView.empty`
   */
  const view = () => {
    const selection = store.battleSelection;
    if (!selection) {
      return store.battle;
    }
    const { raid, battle } = store.sortie.nodes[selection.index];
    return selection.isAirRaid ? raid.view : battle;
  };

  /**
   * The entry of the node that shows, if it is not the newest one.
   * @returns {Object|null}
   */
  const pastNode = () => {
    const { nodes } = store.sortie;
    const selection = store.battleSelection;
    return selection && selection.index < nodes.length - 1 ? nodes[selection.index] : null;
  };

  const isViewable = (index) => steps().some((step) => step.index === index);

  // #endregion VIEWS

  // #region SELECT

  const goLive = () => {
    store.battleSelection = null;
  };

  const show = ({ index, isAirRaid, isLive }) => {
    KC3PanelApp.tooltips.close(".module.activity");
    store.battleSelection = isLive ? null : { index, isAirRaid };
  };

  /**
   * Show a node, the battle first. Again on the same node: change between battle and air raid.
   * @param {number} index - position of the node in the sortie
   */
  const select = (index) => {
    const list = steps();
    const views = list.filter((step) => step.index === index);
    if (!views.length) {
      return;
    }
    const position = views.indexOf(list[currentStep(list)]);
    show(position < 0 ? views[views.length - 1] : views[(position + 1) % views.length]);
  };

  /**
   * Show the next or the previous view.
   * @param {number} direction - 1 or -1
   */
  const step = (direction) => {
    const list = steps();
    const target = list[currentStep(list) + direction];
    if (target) {
      show(target);
    }
  };

  /**
   * One view for each wheel step, but a list under the mouse scrolls to its end first.
   * @param {WheelEvent} event
   */
  const onWheel = (event) => {
    if (!event.deltaY || KC3PanelApp.fleetSelect.canListScroll(event)) {
      return;
    }
    step(event.deltaY > 0 ? 1 : -1);
  };

  // #endregion SELECT

  return {
    keepBattle,
    keepRaid,
    shownStep,
    view,
    pastNode,
    isViewable,
    goLive,
    select,
    step,
    onWheel,
  };
})();
