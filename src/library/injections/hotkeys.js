/**
 * hotkeys.js
 * KC3改 shared hotkey handling.
 *
 * Loaded in both game contexts: the DMM game page and the game frame.
 * Swallows bound keys, and forwards all key events to the devtools panel.
 * See Manifest File [manifest.json] under "content_scripts"
 */
(() => {
  "use strict";

  /** Hotkey bindings, kept in sync with the extension config */
  let hotkeyBindings = {};
  /** True while hotkeys are enabled */
  let hotkeysEnabled = true;

  /**
   * Get the physical key code of a keyboard event.
   * jQuery 2.2.4 does not copy the native `code` property onto its wrapper.
   * @param {KeyboardEvent|jQuery.Event} ev - keyboard event
   * @returns {string} key code, or an empty string
   */
  const eventCode = (ev) => {
    const code = ev.code || (ev.originalEvent && ev.originalEvent.code) || "";
    return code;
  };

  const matchesBinding = (binding, ev) => {
    return !!binding
      && !!binding.code
      && binding.code === eventCode(ev)
      && Boolean(binding.mod) === Boolean(ev.ctrlKey || ev.metaKey)
      && Boolean(binding.alt) === Boolean(ev.altKey)
      && Boolean(binding.shift) === Boolean(ev.shiftKey);
  };

  /** Check for a held key, jQuery does not copy `repeat` to its wrapper. */
  const isRepeat = (ev) => {
    return !!(ev.repeat || (ev.originalEvent && ev.originalEvent.repeat));
  };

  const isHotkeyBound = (ev) => {
    return Object.keys(hotkeyBindings).some((key) => {
      return matchesBinding(hotkeyBindings[key], ev);
    });
  };

  const isToggleKey = (ev) => matchesBinding(hotkeyBindings.hotkey_toggle, ev);

  const updateHotkeyBindings = (config) => {
    if (!config) {
      return;
    }
    hotkeysEnabled = config.hotkeys_enabled !== false;
    const bindings = Object.keys(config).reduce((result, key) => {
      if (key.indexOf("hotkey_") === 0) {
        result[key] = config[key];
      }
      return result;
    }, {});
    hotkeyBindings = bindings;
  };

  const forward = (ev) => {
    const message = new RMsg("devtools", "hotkey", {
      code: eventCode(ev),
      ctrlKey: ev.ctrlKey,
      altKey: ev.altKey,
      shiftKey: ev.shiftKey,
      metaKey: ev.metaKey,
    });
    message.execute();
  };

  /**
   * Start listening for key events.
   * @param {?function(KeyboardEvent|jQuery.Event): boolean} handleLocal -
   *   optional handler for keys this context acts on. Returning true
   *   swallows the key and stops the forward to the devtools panel.
   */
  const init = (handleLocal) => {
    // A content script cannot read extension storage
    const configRequest = new RMsg("service", "getConfig", {}, (response) => {
      updateHotkeyBindings(response && response.value);
    });
    configRequest.execute();

    RMsg.addListener((request) => {
      const isConfigChanged = request.identifier === "kc3_gamescreen"
        && request.action === "configManagerChanged";
      if (isConfigChanged) {
        updateHotkeyBindings(request.config || {});
      }
      return true;
    });

    $(document).on("keydown", (ev) => {
      // The toggle key always works, also while hotkeys are off
      if (isToggleKey(ev)) {
        if (!isRepeat(ev)) {
          hotkeysEnabled = !hotkeysEnabled;
          (new RMsg("service", "toggleHotkeys", {}, (response) => {
            if (response && typeof response.enabled === "boolean") {
              hotkeysEnabled = response.enabled;
            }
          })).execute();
        }
        ev.stopPropagation();
        ev.preventDefault();
        return;
      }
      // Let the game receive every key while hotkeys are off
      if (!hotkeysEnabled) {
        return;
      }
      const handled = !!handleLocal && handleLocal(ev);
      const bound = isHotkeyBound(ev);
      const shouldSwallow = handled || bound;
      if (shouldSwallow) {
        ev.stopPropagation();
        ev.preventDefault();
      }
      if (!handled) {
        forward(ev);
      }
    });
  };

  window.KC3Hotkeys = {
    init,
  };

})();
