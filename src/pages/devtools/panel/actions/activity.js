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
   * @param {Object} view - plain values for the component
   */
  const showResult = (kind, view) => {
    resultCount += 1;
    store.result = { id: resultCount, kind, view };
    showTab("activity");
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
    checkQuestTab,
  };
})();
