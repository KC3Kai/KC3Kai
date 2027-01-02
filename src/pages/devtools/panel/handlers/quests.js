/* global KC3PanelApp */

(() => {
  "use strict";

  const store = KC3PanelApp.store;

  /** Filter buttons of the quest list, in the order of the game. */
  KC3PanelApp.QUEST_FILTERS = [
    { id: 1, term: "QuestFilterSortie" },
    { id: 2, term: "QuestFilterPvP" },
    { id: 3, term: "QuestFilterExped" },
    { id: 4, term: "QuestFilterArsenal" },
    { id: 5, term: "QuestFilterOthers" },
  ];

  /**
   * @param {Object} quest - KC3Quest
   * @returns {Object}
   */
  const questView = (quest) => ({
    id: quest.id,
    status: quest.status,
    hasMeta: !!quest.meta,
    name: quest.meta ? quest.meta().name : KC3Meta.term("UntranslatedQuest"),
    color: quest.getColor(),
    labelClass: quest.getLabelClass(),
    progress: quest.progress,
    isUntracked: !quest.tracking,
    isComplete: !!quest.isComplete(),
    track: quest.outputShort(false, true),
    trackTitle: quest.outputShort(true),
  });

  // #region EVENTS

  /** The quests in progress. */
  KC3PanelApp.handlers.Quests = () => {
    KC3QuestManager.load();
    store.quests = KC3PanelApp.keepEqualItems(
      store.quests, KC3QuestManager.getActives().map(questView), "id"
    );
  };

  /**
   * The quest screen of the game is open.
   * @param {Object[]} data - quests of the API
   */
  KC3PanelApp.handlers.QuestList = (data) => {
    if (!ConfigManager.info_quest_activity) {
      return;
    }
    KC3PanelApp.activity.showTab("quest");
    store.questList = (Array.isArray(data) ? data : [])
      .map((apiQuest) => ({ quest: KC3QuestManager.get(apiQuest.api_no), category: apiQuest.api_category }))
      .filter(({ quest }) => !!quest)
      .map(({ quest, category }) => Object.assign(questView(quest), { category }));
  };

  // #endregion EVENTS

  /** Make all shown quests again, after their texts changed. */
  KC3PanelApp.updateQuestViews = () => {
    KC3PanelApp.handlers.Quests();
    store.questList = store.questList.map((view) =>
      Object.assign(questView(KC3QuestManager.get(view.id)), { category: view.category }));
  };

  /**
   * Change a quest between complete and in progress.
   * @param {number} id
   */
  KC3PanelApp.toggleQuest = (id) => {
    KC3QuestManager.get(id).toggleCompletion();
    KC3PanelApp.handlers.Quests();
  };
})();
