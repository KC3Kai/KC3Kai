/* global KC3PanelApp */

KC3PanelApp.hotkeys = (() => {
  "use strict";

  const store = KC3PanelApp.store;

  /** Actions by config key. */
  const ACTIONS = {
    hotkey_fleet_1: () => KC3PanelApp.fleetSelect.selectLater(1),
    hotkey_fleet_2: () => KC3PanelApp.fleetSelect.selectLater(2),
    hotkey_fleet_3: () => KC3PanelApp.fleetSelect.selectLater(3),
    hotkey_fleet_4: () => KC3PanelApp.fleetSelect.selectLater(4),
    hotkey_fleet_combined: () => KC3PanelApp.fleetSelect.selectLater(KC3PanelApp.fleetSelect.COMBINED),
    hotkey_lbas: () => KC3PanelApp.fleetSelect.selectLater(KC3PanelApp.fleetSelect.LBAS),
    hotkey_activity_basic: () => KC3PanelApp.activity.showTab("basic"),
    hotkey_activity_battle: () => KC3PanelApp.activity.showTab("battle"),
    hotkey_activity_quest: () => {
      if (!ConfigManager.info_quest_activity) {
        return;
      }
      if (store.tab !== "quest") {
        KC3PanelApp.activity.showTab("quest");
        return;
      }
      // After the last filter: no filter
      store.questFilter = (store.questFilter + 1) % (KC3PanelApp.QUEST_FILTERS.length + 1);
    },
    hotkey_activity_exped: () => KC3PanelApp.activity.showTab("expeditionPlanner"),
    hotkey_reload_iframe: () => KC3PanelApp.controls.reloadGame(),
    hotkey_mute: () => KC3PanelApp.controls.toggleSounds(),
    hotkey_alert: () => KC3PanelApp.controls.toggleAlert(),
    hotkey_screenshot: () => KC3PanelApp.controls.takeScreenshot(),
    hotkey_export: (event) => KC3PanelApp.controls.exportFleets(event),
  };

  // #region HANDLE

  const swallow = (event) => {
    event.stopPropagation();
    event.preventDefault();
  };

  /**
   * @param {KeyboardEvent|Object} event - a key of the panel, or the same values from the game frame
   */
  const handle = (event) => {
    ConfigManager.loadIfNecessary();
    // The toggle key always works, also while the hotkeys are off
    if (ConfigManager.hotkeyMatches(ConfigManager.hotkey_toggle, event)) {
      swallow(event);
      if (!event.repeat) {
        KC3PanelApp.startup.callService("toggleHotkeys");
      }
      return;
    }
    if (ConfigManager.hotkeys_enabled === false) {
      return;
    }
    // Tab would scroll the panel
    if (ConfigManager.eventCode(event) === "Tab") {
      swallow(event);
      return;
    }
    // The modifier keys select the export mode, so the export hotkey ignores them
    const actionKey = Object.keys(ACTIONS).find((key) =>
      ConfigManager.hotkeyMatches(ConfigManager[key], event, key === "hotkey_export"));
    if (!actionKey) {
      return;
    }
    swallow(event);
    ACTIONS[actionKey](event);
  };

  /** Hotkeys of the game frame, sent by the content script. */
  const listenGameFrame = () => {
    RMsg.addListener((request, sender, respond) => {
      if (request.identifier !== "kc3_devtools" || request.action !== "hotkey") {
        return false;
      }
      // On Firefox the embedded panel gets them from the background, with tabId
      const senderTabId = sender.tab ? sender.tab.id : request.tabId;
      // An idle panel must not handle the hotkey a second time
      if (!senderTabId || senderTabId !== KC3GameTab.id || !KC3GameTab.isHost()) {
        return false;
      }
      handle({
        code: request.code,
        ctrlKey: !!request.ctrlKey,
        altKey: !!request.altKey,
        shiftKey: !!request.shiftKey,
        metaKey: !!request.metaKey,
        stopPropagation: () => {},
        preventDefault: () => {},
      });
      respond({ handled: true });
      return true;
    });
  };

  // #endregion HANDLE

  /**
   * Tell the user when another page turns the hotkeys on or off.
   * @param {StorageEvent} event - change of the config
   */
  const notifyToggle = (event) => {
    // No value means the default, on
    const isEnabled = (config) => JSON.parse(config || "{}").hotkeys_enabled !== false;
    if (isEnabled(event.oldValue) === isEnabled(event.newValue)) {
      return;
    }
    KC3PanelApp.services.notify(ConfigManager.hotkeyTitle(
      KC3Meta.term(isEnabled(event.newValue) ? "HotkeysEnabled" : "HotkeysDisabled"),
      ConfigManager.hotkey_toggle
    ));
  };

  const init = () => {
    document.addEventListener("keydown", handle);
    listenGameFrame();
  };

  return {
    init,
    notifyToggle,
  };
})();
