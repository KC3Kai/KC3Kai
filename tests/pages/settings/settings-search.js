/* global KC3SettingsSearch */
(() => {
  "use strict";

  /** Small page data: two groups with the settings the tests search for. */
  const groups = [
    {
      group: "GroupGame",
      sections: [
        {
          section: "SectionScreenshot",
          contents: [
            {
              id: "ss_mode",
              name: "OutputMode",
              type: "radio",
              options: {
                choices: [
                  [0, "Download"],
                  [1, "Imgur"],
                  [2, "New Tab"],
                ],
              },
            },
            {
              id: "api_gameScale",
              name: "GameScale",
              type: "small_text",
              options: { tooltip: "ScaleTip" },
            },
          ],
        },
      ],
    },
    {
      group: "GroupData",
      sections: [
        {
          section: "SectionAlerts",
          contents: [
            { id: "alert_taiha_sound", name: "TaihaSound", type: "check" },
            { id: "cache_proxy_url", name: "ProxyUrl", type: "long_text" },
            { heading: "SettingsOpenDBSubmission", hide: 1 },
            { id: "OpenDBSubmission_enabled", name: "OpenDbEnable", type: "check" },
            { id: "info_boss", name: "BossInfo", type: "check", hide: 1 },
          ],
        },
      ],
    },
  ];

  /** English text of the fixture terms. */
  const TERMS = {
    GroupGame: "Game Window",
    GroupData: "Alerts",
    SectionScreenshot: "Screenshot",
    SectionAlerts: "Alerts",
    OutputMode: "Output Mode",
    GameScale: "Game Player Scale",
    ScaleTip: "Zoom of the game frame",
    TaihaSound: "Taiha Alert Sound",
    ProxyUrl: "URL Origin",
    OpenDbEnable: "OpenDB",
    SettingsOpenDBSubmission: "OpenDB",
    BossInfo: "Boss info",
  };

  /**
   * Fixture term lookup.
   * @param {string} key - term key
   * @returns {string} English text, or the key
   */
  const term = (key) => TERMS[key] || key;

  /** Search index of the fixture. */
  const index = KC3SettingsSearch.buildIndex(groups, term);

  /** Search options: one text value, one changed setting. */
  const options = {
    valueOf: (id) => (id === "cache_proxy_url" ? "http://localhost:8099/" : ""),
    isChanged: (id) => id === "api_gameScale",
    labels: {
      choice: "Choice",
      tooltip: "Tooltip",
      config: "Config",
      value: "Value",
    },
  };

  /**
   * Ids of the search results.
   * @param {string} query - search text
   * @returns {string[]}
   */
  const ids = (query) => KC3SettingsSearch.search(index, query, options).map((result) => result.id);

  QUnit.module("SettingsSearch");

  QUnit.test("index has the place of each setting", (assert) => {
    const entry = index.find((item) => item.id === "ss_mode");
    assert.strictEqual(entry.name, "Output Mode");
    assert.strictEqual(entry.where, "Game Window › Screenshot");
    assert.deepEqual(entry.choices, ["Download", "Imgur", "New Tab"]);
  });

  QUnit.test("matches the name and the place without a reason", (assert) => {
    const results = KC3SettingsSearch.search(index, "screenshot", options);
    assert.deepEqual(results.map((result) => result.id), ["ss_mode", "api_gameScale"]);
    assert.strictEqual(results[0].why, "");
  });

  QUnit.test("matches a choice label", (assert) => {
    const results = KC3SettingsSearch.search(index, "imgur", options);
    assert.deepEqual(results.map((result) => result.id), ["ss_mode"]);
    assert.strictEqual(results[0].why, "Choice: Download | Imgur | New Tab");
  });

  QUnit.test("matches words in any order", (assert) => {
    assert.deepEqual(ids("sound taiha"), ["alert_taiha_sound"]);
    assert.deepEqual(ids("taiha missing"), []);
  });

  QUnit.test("matches the tooltip, the config id and the value", (assert) => {
    assert.strictEqual(KC3SettingsSearch.search(index, "zoom", options)[0].why, "Tooltip: Zoom of the game frame");
    assert.strictEqual(KC3SettingsSearch.search(index, "API_GAMESCALE", options)[0].why, "Config: api_gameScale");
    assert.strictEqual(KC3SettingsSearch.search(index, "localhost", options)[0].why, "Value: http://localhost:8099/");
  });

  QUnit.test("cuts a long reason around the word", (assert) => {
    const long = KC3SettingsSearch.matchOne(
      { id: "x", name: "X", where: "", choices: [], tip: `${"a".repeat(40)} needle ${"b".repeat(40)}` },
      ["needle"],
      "",
      options.labels
    );
    assert.strictEqual(long, `Tooltip: …${"a".repeat(19)} needle ${"b".repeat(29)}…`);
  });

  QUnit.test(":changed keeps only changed settings", (assert) => {
    assert.deepEqual(ids(":changed"), ["api_gameScale"]);
    assert.deepEqual(ids(":changed sound"), []);
    assert.deepEqual(KC3SettingsSearch.parse(":changed Foo  bar"), { changed: true, words: ["foo", "bar"] });
  });

  QUnit.test("skips hidden settings and empty queries", (assert) => {
    assert.deepEqual(ids("opendb"), []);
    assert.deepEqual(ids("boss"), []);
    assert.deepEqual(ids("   "), []);
  });
})();
