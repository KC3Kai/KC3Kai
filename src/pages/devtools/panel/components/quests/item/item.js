/* global KC3PanelApp */

KC3PanelApp.define("quests-item", {
  props: [
    "quest",
  ],
  methods: {
    tip() {
      const { id, name, hasMeta } = this.quest;
      return hasMeta
        ? KC3QuestManager.buildHtmlTooltip(id, KC3QuestManager.get(id).meta(), false, false)
        : name;
    },
  },
});
