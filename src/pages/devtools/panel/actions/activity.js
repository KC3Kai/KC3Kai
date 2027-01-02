/* global KC3PanelApp */

/** Tabs and result boxes of the activity module. */
KC3PanelApp.activity = (() => {
  "use strict";

  const store = KC3PanelApp.store;

  /** Tab ids with the end of their term, for example `NatsuiroBasic` */
  const TABS = [
    { id: "basic", term: "Basic" },
    { id: "battle", term: "Battle" },
    { id: "quest", term: "Quest" },
    { id: "expeditionPlanner", term: "Exped" },
    { id: "activity", term: "Activity" },
  ];

  let resultCount = 0;

  /** Makes the view of `store.result`, see `showResult` */
  let makeResultView = null;

  /**
   * The tabs that the user can see.
   * @returns {Object[]} entries of `TABS`
   */
  const tabs = () => TABS.filter(({ id }) => {
    if (id === "quest") {
      return store.options.hasQuestTab;
    }
    // Moonlight has no tab for the results
    return id !== "activity" || !KC3PanelApp.themes.current().isMoon;
  });

  const showTab = (id) => {
    KC3PanelApp.tooltips.close(".module.activity");
    store.tab = id;
    if (id === "expeditionPlanner") {
      KC3PanelApp.handlers.UpdateExpeditionPlanner();
    }
  };

  /**
   * Go to the next or the previous tab.
   * @param {number} direction - 1 or -1
   */
  const stepTab = (direction) => {
    const list = tabs();
    const index = list.findIndex(({ id }) => id === store.tab);
    showTab(list[(index + direction).wrap(0, list.length - 1)].id);
  };

  /**
   * Show the result of a game action in the "activity" tab.
   * @param {string} kind - component name without `result-`
   * @param {Function} makeView - returns plain values for the component. A language change calls it again:
   *   read the values that can change later before this call, not in the function.
   */
  const showResult = (kind, makeView) => {
    resultCount += 1;
    makeResultView = makeView;
    store.result = { id: resultCount, kind, view: makeView() };
    showTab("activity");
  };

  /** Make the texts of the shown result again, after a language change. */
  const updateTexts = () => {
    if (!store.result) {
      return;
    }
    const view = KC3PanelApp.language.withNewTexts(store.result.view, makeResultView());
    store.result = Object.assign({}, store.result, { view });
  };

  /** Leave the quest tab if the setting hides it. */
  const checkQuestTab = () => {
    if (store.tab === "quest" && !store.options.hasQuestTab) {
      showTab("basic");
    }
  };

  return {
    tabs,
    showTab,
    stepTab,
    showResult,
    updateTexts,
    checkQuestTab,
  };
})();
