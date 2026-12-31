/* global KC3PanelApp */

(() => {
  "use strict";

  const PAGES = KC3PanelApp.moon.PAGES_SECOND;

  const BUTTONS = [
    { name: "Layout", icon: "layout", page: PAGES.LAYOUTS },
    { name: "Expedition", icon: "timer2", page: PAGES.TIMERS },
    { name: "Consumables", icon: "cog", page: PAGES.CONSUMABLES },
    { name: "Back", icon: "export", page: PAGES.MAIN },
    { name: "Hidden", icon: "sunkblack", page: PAGES.HIDDEN },
  ];

  /** The second box: a page with the reminders, and pages instead of it. */
  KC3PanelApp.define("moon-rotation-second", {
    computed: {
      PAGES: () => PAGES,
      buttons: () => BUTTONS,
    },
  });
})();
