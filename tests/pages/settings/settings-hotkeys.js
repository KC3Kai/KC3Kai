/* global KC3SettingsHotkeys */
(() => {
  "use strict";

  QUnit.module("SettingsHotkeys", {
    beforeEach: () => {
      localStorage.removeItem(ConfigManager.keyName());
      ConfigManager.load();
    },
    afterEach: () => {
      localStorage.removeItem(ConfigManager.keyName());
    },
  });

  QUnit.test("sameHotkey compares code and every modifier", (assert) => {
    assert.true(KC3SettingsHotkeys.sameHotkey({ code: "KeyQ", alt: true }, { code: "KeyQ", alt: true, mod: false }));
    assert.false(KC3SettingsHotkeys.sameHotkey({ code: "KeyQ", alt: true }, { code: "KeyQ" }));
    assert.false(KC3SettingsHotkeys.sameHotkey({ code: "KeyQ" }, { code: "KeyW" }));
    assert.false(KC3SettingsHotkeys.sameHotkey(null, { code: "KeyQ" }));
  });

  QUnit.test("isReservedHotkey blocks browser keys", (assert) => {
    ["Tab", "F5", "F11", "F12"].forEach((code) => {
      assert.true(KC3SettingsHotkeys.isReservedHotkey({ code }), code);
    });
    assert.true(KC3SettingsHotkeys.isReservedHotkey({ code: "KeyW", mod: true }));
    assert.true(KC3SettingsHotkeys.isReservedHotkey({ code: "F4", alt: true }));
    assert.false(KC3SettingsHotkeys.isReservedHotkey({ code: "KeyW" }));
    assert.false(KC3SettingsHotkeys.isReservedHotkey({ code: "F8", shift: true }));
  });

  QUnit.test("stealHotkey clears the same binding on other actions", (assert) => {
    const binding = { code: "KeyM", mod: false, alt: true, shift: false };
    ConfigManager.hotkey_mute = binding;
    ConfigManager.hotkey_alert = Object.assign({}, binding);
    KC3SettingsHotkeys.stealHotkey(binding, "hotkey_alert");
    assert.strictEqual(ConfigManager.hotkey_mute, null);
    assert.deepEqual(ConfigManager.hotkey_alert, binding);
    assert.notStrictEqual(ConfigManager.hotkey_toggle, null);
  });
})();
