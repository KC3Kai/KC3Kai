(() => {
  "use strict";
  /* global KC3Settings, KC3SettingsHotkeys */

  /** Time a success mark stays, in ms. */
  const NOTE_OK_TIME = 1500;

  /** Time an error note stays, in ms. */
  const NOTE_ERROR_TIME = 5000;

  /** Note mark of a saved value. */
  const SAVED_MARK = "✓";

  /** Note mark of a reset value. */
  const RESET_MARK = "↺";

  /** Config key prefix of the custom alert sound URLs, which get a play button. */
  const CUSTOM_SOUND_KEY = "alert_custom";

  /** Config key of the Taiha alert sound URL, which also gets a play button. */
  const TAIHA_SOUND_KEY = "alert_taiha_sound_src";

  /** Sound the play button plays now; a new play stops it. */
  let playingSound = null;

  const store = KC3Settings.store;

  /**
   * Error text of a value out of its `bound`, the same rules as the old page.
   * @param {Object} bound - `{ type, min, max, length_min, length_max }`
   * @param {string} value - typed value
   * @returns {string} empty when valid
   */
  const boundError = (bound, value) => {
    const isNumber = (text) => !(isNaN(text) || text === "" || text === null || text === false);
    const isInteger = (text) => isNumber(text)
      && Number.isFinite(Number(text))
      && Math.floor(Number(text)) === Number(text);
    if ((bound.type === "Number" && !isNumber(value))
      || (bound.type === "Integer" && !isInteger(value))) {
      return KC3Meta.term("SettingsErrorSuper");
    }
    const order = (typeKey, compareKey, limit) => KC3Meta.term("SettingsErrorOrder")
      .replace("%TYP", KC3Meta.term(typeKey))
      .replace("%CMP", KC3Meta.term(compareKey))
      .replace("%VAL", limit);
    if (String(value).length > (Number(bound.length_max) || Infinity)) {
      return order("SettingsErrorLength", "SettingsErrorAbove", bound.length_max);
    }
    if (String(value).length < (Number(bound.length_min) || 0)) {
      return order("SettingsErrorLength", "SettingsErrorBelow", bound.length_min);
    }
    if (isInteger(bound.max) && value > Number(bound.max)) {
      return order("SettingsErrorValue", "SettingsErrorAbove", bound.max);
    }
    if (isInteger(bound.min) && value < Number(bound.min)) {
      return order("SettingsErrorValue", "SettingsErrorBelow", bound.min);
    }
    return "";
  };

  /**
   * Error text of a typed regexp-checked value.
   * @param {Object} options - `{ invalidregexp, validregexp }`
   * @param {string} text - typed value
   * @returns {string} empty when valid
   */
  const regexpError = (options, text) => {
    if (!text || !(options.invalidregexp || options.validregexp)) {
      return "";
    }
    const bad = options.invalidregexp && new RegExp(options.invalidregexp).exec(text);
    const good = options.validregexp && new RegExp(options.validregexp).exec(text);
    return bad !== null || good === null ? KC3Meta.term("SettingsErrorSuper") : "";
  };

  /**
   * Error text of a typed JSON value.
   * @param {string} text - typed value
   * @returns {string} empty when valid
   */
  const jsonError = (text) => {
    try {
      JSON.parse(text);
      return "";
    } catch (error) {
      return KC3Meta.term("SettingsErrorSuper");
    }
  };

  /**
   * Value to save from a typed text, cast like the old page.
   * @param {Object} setting - setting object
   * @param {string} text - typed value
   * @returns {*}
   */
  const parseText = (setting, text) => {
    if (setting.type === "json") {
      return JSON.parse(text);
    }
    const type = setting.type === "small_text" && setting.bound && setting.bound.type;
    return type && type !== "String" ? Number(text) : text;
  };

  KC3Settings.components["settings-row"] = KC3Settings.loadComponent("components/row/row.html", {
    props: {
      setting: { type: Object, required: true },
      flash: { type: Boolean, default: false },
    },

    data: () => ({
      /** Note on the row: `{ id, text, error, reset }`, or null; a new `id` plays the effect again. */
      note: null,
      recording: false,
      /** Text in a text field; a render does not put the saved text back over a change not saved yet. */
      draft: "",
    }),

    watch: {
      text: {
        handler(text) {
          this.draft = text;
        },
        immediate: true,
      },
    },

    computed: {
      /** @returns {Object} setting options, never undefined */
      options() {
        return this.setting.options || {};
      },

      /** @returns {*} saved value */
      value() {
        return store.valueOf(this.setting.id);
      },

      /** @returns {string} text of a text field */
      text() {
        return store.textOf(this.setting);
      },

      /** @returns {boolean} true when the saved value is not the default */
      isChanged() {
        return store.isChanged(this.setting.id);
      },

      /** @returns {boolean} true for a custom sound URL, which gets a play button */
      isSound() {
        return this.setting.id.startsWith(CUSTOM_SOUND_KEY) || this.setting.id === TAIHA_SOUND_KEY;
      },

      /** @returns {string} label of a saved hotkey */
      hotkeyLabel() {
        return ConfigManager.hotkeyLabel(this.value);
      },

      /** @returns {string} tooltip of the row; the tooltip shows its newlines and tabs */
      tooltip() {
        return this.options.tooltip ? this.$t(this.options.tooltip) : "";
      },
    },

    unmounted() {
      this.stopCapture();
      clearTimeout(this.noteTimer);
    },

    methods: {
      /**
       * Show a note for a short time.
       * @param {string} [error] - error text; none for a success mark
       * @param {string} [mark] - success mark
       */
      showNote(error, mark = SAVED_MARK) {
        clearTimeout(this.noteTimer);
        this.note = {
          id: Date.now(),
          text: error || mark,
          error: !!error,
          reset: !error && mark === RESET_MARK,
        };
        this.noteTimer = setTimeout(() => {
          this.note = null;
        }, error ? NOTE_ERROR_TIME : NOTE_OK_TIME);
      },

      /**
       * Save the setting and show the success mark.
       * @param {*} value - new value
       * @param {function()} [beforeSet] - see `KC3Settings.store.save`
       * @returns {boolean} false when the user cancelled
       */
      save(value, beforeSet) {
        const saved = store.save(this.setting, value, beforeSet);
        if (saved) {
          this.showNote();
        }
        return saved;
      },

      /** A click anywhere on a switch row toggles it. */
      rowClick(event) {
        if (this.setting.type !== "check" || this.setting.disabled || event.target.closest(".settings-reset")) {
          return;
        }
        this.save(!ConfigManager[this.setting.id]);
      },

      /**
       * @param {*} choice - choice value
       * @returns {boolean} true for a choice that Firefox cannot use, from `options.disabled_firefox`
       */
      isChoiceOff(choice) {
        return BrowserHelper.isFirefox() && (this.options.disabled_firefox || []).includes(choice);
      },

      /**
       * @param {*} choice - choice value
       * @returns {(string|undefined)} term of the tooltip for a deprecated choice, from `options.deprecated`
       */
      deprecatedTerm(choice) {
        return (this.options.deprecated || {})[choice];
      },

      /** Save a radio choice; a new language reloads the page. */
      choose(value) {
        if (this.save(value) && this.setting.id === "language") {
          window.location.reload();
        }
      },

      /** Save a dropdown choice, cast by `options.casting`. */
      changeDropdown(event) {
        const casting = this.options.casting;
        this.save(typeof casting === "string" ? window[casting](event.target.value) : event.target.value);
      },

      /** Check and save a text field; then the field shows the saved text. */
      changeText(event) {
        const text = event.target.value;
        const error = this.setting.type === "json" ? jsonError(text)
          : this.setting.type === "small_text" ? boundError(this.setting.bound || {}, text)
          : this.setting.type === "long_text" ? regexpError(this.options, text)
          : "";
        if (error) {
          this.showNote(error);
          this.draft = this.text;
          return;
        }
        this.save(parseText(this.setting, text));
        this.draft = this.text;
      },

      /** Reset to the default. */
      reset() {
        store.reset(this.setting);
        this.showNote("", RESET_MARK);
      },

      /** Listen for one key and save it as the binding of this hotkey. */
      startCapture() {
        if (this.setting.disabled || this.recording) {
          return;
        }
        this.recording = true;
        this.captureHandler = (event) => {
          event.stopPropagation();
          event.preventDefault();
          if (ConfigManager.eventCode(event) === "Escape") {
            this.stopCapture();
            return;
          }
          const binding = ConfigManager.hotkeyFromEvent(event);
          if (!binding) {
            return;
          }
          if (KC3SettingsHotkeys.isReservedHotkey(binding)) {
            this.showNote(this.$t("SettingsHotkeyReserved"));
            return;
          }
          this.stopCapture();
          this.save(binding, () => KC3SettingsHotkeys.stealHotkey(binding, this.setting.id));
        };
        document.addEventListener("keydown", this.captureHandler, true);
      },

      /** Stop listening for a key. */
      stopCapture() {
        if (this.captureHandler) {
          document.removeEventListener("keydown", this.captureHandler, true);
          this.captureHandler = null;
        }
        this.recording = false;
      },

      /** Play the URL in the field, saved or not, at the alert volume; show an error when it cannot play. */
      playSound() {
        if (playingSound) {
          playingSound.pause();
        }
        playingSound = new Audio(this.draft.trim());
        playingSound.volume = ConfigManager.alert_volume / 100;
        playingSound.play().catch((error) => {
          console.debug("Sound preview", error);
          // A new play stopped this one; that is no error
          if (error.name === "AbortError") {
            return;
          }
          this.showNote(this.$t("SettingsSoundPlayError"));
        });
      },

      /** Unassign the hotkey. */
      clearHotkey() {
        this.save(null);
      },
    },
  });
})();
