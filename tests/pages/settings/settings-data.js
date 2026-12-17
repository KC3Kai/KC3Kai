/* global KC3SettingsData */
(() => {
  "use strict";

  /**
   * Load a JSON file of the source tree.
   * @param {string} url - path relative to this test page
   * @returns {*} parsed JSON
   */
  const loadJson = (url) => {
    const request = new XMLHttpRequest();
    request.open("GET", url, false);
    request.send();
    return JSON.parse(request.responseText);
  };

  /** Settings page data under test. */
  const groups = loadJson("../../../src/data/settings.json");

  /** Ids of every setting, hidden included. */
  const ids = () => KC3SettingsData.allSettings(groups).map((setting) => setting.id);

  QUnit.module("SettingsData");

  QUnit.test("settings.json is a list of groups", (assert) => {
    assert.strictEqual(groups.length, 8);
    assert.deepEqual(groups.map((group) => group.group), [
      "SettingsGroupGeneral",
      "SettingsGroupGameWindow",
      "SettingsGroupPanel",
      "SettingsGroupStrategyRoom",
      "SettingsGroupCacheProxy",
      "SettingsGroupAlerts",
      "SettingsGroupData",
      "SettingsGroupAdvanced",
    ]);
  });

  QUnit.test("every setting is kept once", (assert) => {
    assert.strictEqual(ids().length, 238);
    assert.strictEqual(new Set(ids()).size, 238);
  });

  QUnit.test("every setting has a default", (assert) => {
    const defaults = ConfigManager.defaults();
    const missing = ids()
      .filter((id) => !(id in defaults) && !KC3SettingsData.NO_DEFAULT_KEYS.includes(id));
    assert.deepEqual(missing, []);
  });

  QUnit.test("every default is a setting or internal", (assert) => {
    const settingIds = ids();
    const extra = Object.keys(ConfigManager.defaults())
      .filter((key) => !settingIds.includes(key) && !KC3SettingsData.INTERNAL_KEYS.includes(key));
    assert.deepEqual(extra, []);
  });

  QUnit.test("old anchors still exist", (assert) => {
    const anchors = groups.flatMap((group) => group.sections.flatMap((section) => [
      KC3SettingsData.anchorOf(section.section),
      ...(section.aliases || []),
      ...section.contents
        .filter((item) => item.heading)
        .map((item) => KC3SettingsData.anchorOf(item.heading)),
    ]));
    [
      "global",
      "errors",
      "gameinfo",
      "formulas",
      "screenshot",
      "alerts",
      "taihaalert",
      "requestverifier",
      "apigamescreen",
      "dmmgameplay",
      "dmmareaerrors",
      "cacheproxy",
      "datasynchronization",
      "databackupreminder",
      "tsundbsubmission",
      "kcrdbsubmission",
      "pushalerts",
      "poidbsubmission",
      "opendbsubmission",
      "panel",
      "hotkeys",
      "moonlight",
      "natsuiro",
      "murasaki",
      "strategyroom",
      "logging",
    ].forEach((anchor) => {
      assert.ok(anchors.includes(anchor), anchor);
    });
  });
})();
