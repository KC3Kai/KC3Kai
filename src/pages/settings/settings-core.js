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

  /**
   * Shared state: `tick` goes up after each save, so values read from ConfigManager render again;
   * `changedOnly` hides the settings at their default.
   */
  const state = Vue.reactive({ tick: 0, changedOnly: false });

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
   * Read the config again when another page saves it, so the page shows its values;
   * a new language reloads the page. This page gets no event for its own saves.
   */
  window.addEventListener("storage", (event) => {
    if (event.key !== ConfigManager.keyName()) {
      return;
    }
    const language = ConfigManager.language;
    ConfigManager.load();
    if (ConfigManager.language !== language) {
      window.location.reload();
      return;
    }
    state.tick += 1;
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
    store: {
      state,
      valueOf,
      textOf,
      isChanged,
      save,
      reset,
      resetAllHotkeys,
    },
  };
})();
