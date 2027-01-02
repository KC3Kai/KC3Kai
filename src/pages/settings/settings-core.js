(() => {
  "use strict";
  /* global Vue, KC3SettingsHotkeys */

  /** Config key prefix of the alert sound types, see `playAlertSound`. */
  const ALERT_TYPE_KEY = "alert_type";

  /** Setting types the page shows as text. */
  const TEXT_TYPES = [
    "small_text",
    "long_text",
    "textarea",
    "json",
  ];

  /** Settings that change the texts of this page. */
  const LANGUAGE_KEYS = [
    "language",
    "info_troll",
  ];

  /**
   * Shared state: `tick` goes up after each save, so values read from ConfigManager render again;
   * `languageTick` goes up after a language change, so the texts render again;
   * `changedOnly` hides the settings at their default.
   */
  const state = Vue.reactive({ tick: 0, languageTick: 0, changedOnly: false });

  /** Values of `LANGUAGE_KEYS` that the page shows now. */
  let languageShown = "";

  const languageOf = (config) => JSON.stringify(LANGUAGE_KEYS.map((key) => config[key]));

  /**
   * Text of a term; a render that reads it follows the language.
   * @param {string} key - term key
   * @returns {string}
   */
  const term = (key) => (state.languageTick >= 0 ? KC3Meta.term(key) : key);

  /** Load the texts for the first time. */
  const initLanguage = () => {
    languageShown = languageOf(ConfigManager);
    KC3Meta.init("../../data/");
    KC3Translation.execute();
  };

  /** Load the texts again and render them, if the saved language is a different one. */
  const followLanguage = () => {
    const language = languageOf(ConfigManager);
    if (language === languageShown) {
      return;
    }
    languageShown = language;
    // jQuery UI puts tooltips on body, with the old texts
    $("body > .ui-tooltip").remove();
    KC3Translation.reload();
    state.languageTick += 1;
  };

  /**
   * Play the sound of an alert type after its setting changed, like the old page.
   * @param {string} id - changed config key
   */
  const playAlertSound = (id) => {
    if (id === "alert_volume") {
      KC3Notification.playSound(ConfigManager.alert_type, ConfigManager.alert_custom);
      return;
    }
    if (!id.startsWith(ALERT_TYPE_KEY)) {
      return;
    }
    const suffix = id.slice(ALERT_TYPE_KEY.length);
    KC3Notification.playSound(ConfigManager[ALERT_TYPE_KEY + suffix], ConfigManager[`alert_custom${suffix}`]);
  };

  /**
   * Saved value of a config key; a render that reads it follows saves.
   * @param {string} id - config key
   * @returns {*}
   */
  const valueOf = (id) => (state.tick >= 0 ? ConfigManager[id] : undefined);

  /**
   * Text of a setting value, for text fields and the value search.
   * @param {Object} setting - setting object
   * @returns {string} empty for a setting that is not text
   */
  const textOf = (setting) => {
    if (!TEXT_TYPES.includes(setting.type)) {
      return "";
    }
    const value = valueOf(setting.id);
    if (setting.type === "json") {
      return JSON.stringify(value);
    }
    return value === undefined || value === null ? "" : String(value);
  };

  /**
   * @param {string} id - config key
   * @returns {boolean} true when the saved value is not the default
   */
  const isChanged = (id) => JSON.stringify(valueOf(id)) !== JSON.stringify(ConfigManager.defaults()[id]);

  /**
   * Save one setting, after the dangerous-setting confirm.
   * @param {Object} setting - setting object
   * @param {*} value - new value
   * @param {function()} [beforeSet] - runs after the reload from storage, before the value is set
   * @returns {boolean} false when the user cancelled
   */
  const save = (setting, value, beforeSet) => {
    const id = setting.id;
    if (setting.chui
      && value !== ConfigManager[id]
      && value !== ConfigManager.defaults()[id]
      && !window.confirm(KC3Meta.term("SettingsChuuiWarningDangerousFeature"))) {
      state.tick += 1;
      return false;
    }
    ConfigManager.loadIfNecessary();
    if (beforeSet) {
      beforeSet();
    }
    ConfigManager[id] = value;
    ConfigManager.save();
    state.tick += 1;
    followLanguage();
    playAlertSound(id);
    return true;
  };

  /**
   * Reset one setting; a hotkey also takes its default key back from other actions.
   * @param {Object} setting - setting object
   */
  const reset = (setting) => {
    const id = setting.id;
    ConfigManager.resetValueOf(id);
    if (setting.type === "hotkey" && ConfigManager[id]) {
      KC3SettingsHotkeys.stealHotkey(ConfigManager[id], id);
      ConfigManager.save();
    }
    state.tick += 1;
    followLanguage();
  };

  /** Reset every hotkey to its default. */
  const resetAllHotkeys = () => {
    ConfigManager.loadIfNecessary();
    const defaults = ConfigManager.defaults();
    ConfigManager.hotkeyConfigs().forEach((key) => {
      ConfigManager[key] = defaults[key];
    });
    ConfigManager.save();
    state.tick += 1;
  };

  /**
   * Read the config again when another page saves it, so the page shows its values.
   * This page gets no event for its own saves.
   */
  window.addEventListener("storage", (event) => {
    if (event.key !== ConfigManager.keyName()) {
      return;
    }
    ConfigManager.load();
    state.tick += 1;
    followLanguage();
  });

  /**
   * Load a component template; the page mounts after all templates load.
   * @param {string} url - template path
   * @param {Object} options - component options
   * @returns {Promise<Object>} the options with the template
   */
  const loadComponent = (url, options) => fetch(url)
    .then((response) => response.text())
    .then((template) => Object.assign({}, options, { template }));

  window.KC3Settings = {
    /** Component name → Promise of its options, filled by components/*.js. */
    components: {},
    loadComponent,
    initLanguage,
    store: {
      state,
      term,
      valueOf,
      textOf,
      isChanged,
      save,
      reset,
      resetAllHotkeys,
    },
  };
})();
