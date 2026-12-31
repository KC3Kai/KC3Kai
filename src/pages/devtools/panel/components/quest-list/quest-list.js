/* global KC3PanelApp */

/** Quests on one page of the game */
const QUEST_PAGE_SIZE = 5;

KC3PanelApp.define("quest-list", {
  computed: {
    /** The filtered quests, by page as in the game. */
    pages() {
      const categories = KC3Quest.getCategoriesByFilter(this.store.questFilter || -1);
      const quests = this.store.questList.filter(({ category }) =>
        !categories.length || categories.includes(category));
      return Array.from({ length: Math.ceil(quests.length / QUEST_PAGE_SIZE) }, (_, index) =>
        quests.slice(index * QUEST_PAGE_SIZE, (index + 1) * QUEST_PAGE_SIZE));
    },
  },
  methods: {
    toggleFilter(id) {
      this.store.questFilter = this.store.questFilter === id ? 0 : id;
    },
    scrollTop() {
      this.$refs.list.scrollTop = 0;
    },
  },
});
