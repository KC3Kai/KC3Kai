(() => {
  "use strict";

  /** Keys the browser keeps for itself, without a modifier. */
  const RESERVED_CODES = [
    "Tab",
    "F5",
    "F11",
    "F12",
  ];

  /** Keys the browser keeps with Ctrl (Cmd on Mac): close tab, new tab, new window. */
  const RESERVED_MOD_CODES = [
    "KeyW",
    "KeyT",
    "KeyN",
  ];

  /**
   * Compare two bindings by key code and all modifiers.
   * @param {?Object} a - first binding
   * @param {?Object} b - second binding
   * @returns {boolean} true if both bindings are equal
   */
  const sameHotkey = (a, b) => !!a && !!b
    && a.code === b.code
    && Boolean(a.mod) === Boolean(b.mod)
    && Boolean(a.alt) === Boolean(b.alt)
    && Boolean(a.shift) === Boolean(b.shift);

  /**
   * Check if the browser or the panel reserves a binding.
   * @param {Object} binding - binding to check
   * @returns {boolean} true if the binding is reserved
   */
  const isReservedHotkey = (binding) => {
    const code = binding.code;
    if (RESERVED_CODES.includes(code)) {
      return true;
    }
    if (binding.mod && RESERVED_MOD_CODES.includes(code)) {
      return true;
    }
    if (binding.mod && code === "KeyQ" && ConfigManager.isMacPlatform()) {
      return true;
    }
    return !!binding.alt && code === "F4";
  };

  /**
   * Clear every other action that uses this binding. The caller saves ConfigManager.
   * @param {Object} binding - new binding
   * @param {string} exceptKey - config key that keeps the binding
   */
  const stealHotkey = (binding, exceptKey) => {
    ConfigManager.hotkeyConfigs().forEach((key) => {
      if (key !== exceptKey && sameHotkey(ConfigManager[key], binding)) {
        ConfigManager[key] = null;
      }
    });
  };

  window.KC3SettingsHotkeys = {
    sameHotkey,
    isReservedHotkey,
    stealHotkey,
  };
})();
