(() => {
  "use strict";
  /* global Vue, KC3Strategy2 */

  const validTabId = (tabId) =>
    Object.prototype.hasOwnProperty.call(KC3Strategy2.pages, tabId)
      ? tabId
      : KC3Strategy2.constants.DEFAULT_TAB;

  const updateTitle = (tabId) => {
    const page = KC3Strategy2.pages[tabId];
    document.title = KC3Meta.term("StrategyRoomTitlePattern").format(
      KC3Meta.term("StrategyRoomTitle"),
      KC3Meta.term(page ? page.term : "StrategyRoomTitle")
    );
  };

  /**
   * Mount the root app with its template.
   * @param {string} template - the root template from strategy2.html
   */
  const mountApp = (template) => {
    const route = KC3Strategy2.utils.parseRoute();
    const initialTab = validTabId(route.tabId);
    if (route.tabId !== initialTab || !window.location.hash) {
      window.history.replaceState(null, "", `#${initialTab}`);
    }
    updateTitle(initialTab);

    const app = Vue.createApp({
      template,
      data: () => ({
        masterAvailable: KC3Master.available,
        currentTab: initialTab,
        tabKey: 0,
        menuTop: ConfigManager.sr_menu_top,
        widthMax: ConfigManager.sr_width_max,
      }),
      computed: {
        currentPage() {
          return KC3Strategy2.pages[this.currentTab]
            || KC3Strategy2.pages[KC3Strategy2.constants.DEFAULT_TAB];
        },
        currentComponent() {
          return this.currentPage.view;
        },
        menuGroups: () =>
          KC3Strategy2.constants.MENU_GROUPS
            .filter((group) => !group.devOnly || ConfigManager.devOnlyPages)
            .map((group) => ({
              title: group.title,
              pages: group.pages
                .filter((pageId) => KC3Strategy2.pages[pageId])
                .map((pageId) => ({
                  id: pageId,
                  term: KC3Strategy2.pages[pageId].term,
                })),
            }))
            .filter((group) => group.pages.length > 0),
      },
      mounted() {
        if (!this.menuTop) {
          // Feed the menu height to the sticky `top` in strategy2.css
          const menu = document.getElementById("menu");
          new ResizeObserver(() => {
            menu.style.setProperty("--menu-height", `${menu.offsetHeight}px`);
          }).observe(menu);
          return;
        }
        // Extend all dropdown columns to the tallest one when the panel opens
        $("#menu").on("mouseenter", () => {
          const lists = $("#menu").find(".submenu ul.menulist");
          const panelHeight = Math.max.apply(null, lists.map(function () {
            return $(this).outerHeight();
          }).get());
          lists.css("min-height", panelHeight);
        });
      },
      methods: {
        selectTab(tabId) {
          if (!KC3Strategy2.pages[tabId]) {
            return;
          }
          if (this.currentTab === tabId) {
            this.reloadTab();
            return;
          }
          window.history.pushState(null, "", `#${tabId}`);
          this.applyRoute();
        },
        reloadTab() {
          // jQuery UI puts tooltips on body, and Vue removes the old page
          // without jQuery, so its open tooltips get no close event
          $("body > .ui-tooltip").remove();
          KC3Strategy2.utils.expireStartupData();
          this.tabKey += 1;
        },
        /**
         * Scroll the window smoothly to the top or the bottom.
         * @param {boolean} bottom - true for the bottom
         */
        scrollToEdge(bottom) {
          window.scrollTo({
            top: bottom ? document.documentElement.scrollHeight : 0,
            behavior: "smooth",
          });
        },
        applyRoute() {
          const nextRoute = KC3Strategy2.utils.parseRoute();
          const tabId = validTabId(nextRoute.tabId);
          if (tabId !== nextRoute.tabId) {
            window.history.replaceState(null, "", `#${tabId}`);
          }
          this.currentTab = tabId;
          this.reloadTab();
          updateTitle(tabId);
          // the document stays, so the old scroll position stays too
          this.scrollToEdge(false);
        },
      },
    });
    app.config.globalProperties.$t = (key) => KC3Meta.term(key);
    const vm = app.mount("#app");
    // a hash change fires popstate too; a hashchange listener ran the route twice
    window.addEventListener("popstate", () => vm.applyRoute());
  };

  $(document).ready(() => {
    // Panel links open the SR version used last
    localStorage.srRecentVersion = "2";
    ConfigManager.load();
    KC3Master.init();
    KC3Meta.init("../../data/", true);
    // Localized weekday and month names for Date.getDayName/getMonthName
    KC3Translation.lazyInitDateNames();
    KC3Master.loadAbyssalShips("../../data/");
    KC3Master.loadSeasonalShips("../../data/");
    KC3Meta.defaultIcon("../../assets/img/ui/empty.png");
    PlayerManager.init();
    KC3ShipManager.load();
    KC3GearManager.load();
    KC3Database.init(PlayerManager.hq.id);
    RemodelDb.init();
    WhoCallsTheFleetDb.init("../../");

    // The theme stylesheet is loaded by theme-boot.js in the head
    $("body").addClass(ConfigManager.sr_theme || "dark");

    if (ConfigManager.sr_auto_width) {
      KC3Strategy2.utils.appendStyle("../strategy/themes/wider.css", "widerCSS");
    }
    if (ConfigManager.sr_menu_top) {
      $("body").addClass("menu_top");
    }

    fetch("strategy2.html")
      .then((response) => response.text())
      .then(mountApp);
  });
})();
