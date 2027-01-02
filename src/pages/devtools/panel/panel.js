/* global Vue, KC3PanelApp */

(() => {
  "use strict";

  const { store, themes, handlers } = KC3PanelApp;

  // #region CONSTANTS

  /** Used when the saved theme is not a theme of this page */
  const THEME_DEFAULT = "natsuiro";

  /** Events that also work before the game starts */
  const START_EVENTS = [
    "GameStart",
    "HomeScreen",
    "CatBomb",
  ];

  // #endregion CONSTANTS

  /**
   * The saved theme, or the default one if this page does not have it.
   * @returns {string} theme id
   */
  const savedTheme = () => (themes.isSupported(ConfigManager.pan_theme) ? ConfigManager.pan_theme : THEME_DEFAULT);

  // #region LISTENERS

  const listenGame = () => {
    KC3Network.initConfigs();
    KC3Network.addGlobalListener((event, data) => {
      const handler = handlers[event];
      if (handler && (store.isRunning || START_EVENTS.includes(event))) {
        handler(data);
      }
    });
    KC3Network.listen();
  };

  /** The settings page saves the config: apply it here, without a reload. */
  const followConfig = () => {
    window.addEventListener("storage", (event) => {
      if (event.key !== ConfigManager.keyName()) {
        return;
      }
      ConfigManager.load();
      KC3PanelApp.language.applyConfig();
      KC3PanelApp.layout.applyScale();
      KC3PanelApp.layout.update();
      themes.applyAppearance();
      // `plain` is a different page: keep the active theme until the panel opens again
      if (ConfigManager.pan_theme !== "plain") {
        themes.change(savedTheme());
      }
      KC3PanelApp.hotkeys.notifyToggle(event);
      if (store.isRunning) {
        handlers.Fleet({ quickStatus: true });
      }
    });
  };

  // #endregion LISTENERS

  // #region APP

  /**
   * Mount the root app. All templates can use these names:
   * - `store`: see store.js
   * - `theme`: the active theme, see themes.js
   * - `$panel`: KC3PanelApp, for the actions
   * - `$t(key)`: a translated term
   * - `v-tip`: see tooltips.js
   * @param {string} template - the root template from panel.html
   */
  const mountApp = (template) => {
    const root = document.getElementById("app");
    const app = Vue.createApp({
      template,
      // Vue DevTools shows the data of a component, but not `globalProperties`
      data: () => ({ store }),
    });
    // As the browser does: a line break between two inline elements is a space
    app.config.compilerOptions.whitespace = "preserve";
    const properties = app.config.globalProperties;
    properties.store = store;
    properties.$panel = KC3PanelApp;
    // Reads the tick, so each component with a term renders again after a language change
    properties.$t = (key) => (store.languageTick >= 0 ? KC3Meta.term(key) : key);
    Object.defineProperty(properties, "theme", { get: themes.current });
    app.directive("tip", KC3PanelApp.tooltips.directive);
    Object.entries(KC3PanelApp.components).forEach(([name, component]) => {
      app.component(name, component);
    });
    app.mount(root);
    KC3PanelApp.tooltips.lazyTooltips(root);
    KC3PanelApp.tooltips.cleanRemoved(root);
  };

  /** Theme values on the root element, used by panel.css. */
  const followTheme = () => {
    const root = document.getElementById("app");
    root.dataset.host = KC3GameTab.host;
    Vue.watchEffect(() => {
      const { isFluid, isMoon } = themes.current();
      const { variant, isVertical, hasAnimation, hasSmallFont, hasLighting } = store.options;
      root.className = isFluid ? "fluid" : "float";
      root.classList.toggle("moon", isMoon);
      root.classList.toggle("has_lighting", !!hasLighting);
      root.classList.toggle("is_vertical", !!isVertical);
      root.dataset.theme = store.theme;
      // On the page root, because the theme variables there are also for the tooltips
      if (variant) {
        document.documentElement.dataset.themeVariant = variant;
      } else {
        delete document.documentElement.dataset.themeVariant;
      }
      // Also on the page root, where vars.css calculates the times. Empty: the value of the CSS files counts
      document.documentElement.style.setProperty("--theme-motion", hasAnimation ? "" : "0");
      // The tooltips are outside of the root element
      document.body.classList.toggle("moon_small_font", !!hasSmallFont);
      Object.entries(store.styleVars).forEach(([name, value]) => root.style.setProperty(name, value));
    }, { flush: "sync" });
  };

  // #endregion APP

  document.addEventListener("DOMContentLoaded", () => {
    KC3PanelApp.startup.initManagers();
    KC3PanelApp.language.init();
    KC3PanelApp.startup.updateQuestTexts();
    KC3PanelApp.layout.init();
    followTheme();

    Promise.all([
      fetch("panel.html").then((response) => response.text()),
      KC3PanelApp.loadComponents(),
      themes.change(savedTheme()),
    ]).then(([template]) => {
      mountApp(template);
      KC3PanelApp.timers.init();
      KC3PanelApp.planner.applyConfig();
      KC3PanelApp.hotkeys.init();
      followConfig();
      listenGame();
      KC3PanelApp.startup.followTab();
      KC3PanelApp.startup.activateGame();
    });
  });
})();
