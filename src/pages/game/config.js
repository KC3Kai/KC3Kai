(() => {
  "use strict";

  window.KC3GameConfig = {
    /** Hotkeys shown on the game start page, in display order. */
    hotkeys: [
      { keys: ["hotkey_toggle"], term: "SettingsHotkeyToggle" },
      { keys: ["hotkey_reload_iframe"], term: "GameHotkeyReloadIframe" },
      { keys: ["hotkey_screenshot"], term: "GameHotkeyScreenshot" },
      { keys: ["hotkey_mute"], term: "GameHotkeyMute" },
      { keys: ["hotkey_alert"], term: "GameHotkeyAlert", more: true },
      { keys: ["hotkey_clear_overlays"], term: "GameHotkeyClear", more: true },
      {
        keys: [
          "hotkey_activity_basic",
          "hotkey_activity_battle",
          "hotkey_activity_quest",
          "hotkey_activity_exped",
        ],
        term: "GameHotkeyActivityTabs",
        more: true,
      },
    ],
  };

})();
