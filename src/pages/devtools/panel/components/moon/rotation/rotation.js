/* global KC3PanelApp */

(() => {
  "use strict";

  const { PAGES } = KC3PanelApp.moon;

  const BUTTONS = [
    { name: "SumStats", icon: "sumicon", page: PAGES.STATS },
    { name: "Quests", icon: "wall_of_text", page: PAGES.QUESTS },
    { name: "Expedition", icon: "timer2", page: PAGES.TIMERS },
    { name: "Back", icon: "export", page: PAGES.MAIN },
    { name: "Hidden", icon: "sunkblack", page: PAGES.HIDDEN },
  ];

  /** The first box: a page with the HQ and fleet values, and pages instead of it. */
  KC3PanelApp.define("moon-rotation", {
    computed: {
      PAGES: () => PAGES,
      buttons: () => BUTTONS,
    },
  });
})();
