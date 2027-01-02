/* global KC3PanelApp */
(() => {
  "use strict";

  const { startup } = KC3PanelApp;

  const realFetch = window.fetch;

  const META = { 101: { unlock: [102] } };

  /** Live files by the end of the path */
  let files = {};

  let urls = [];

  QUnit.module("panel > live quest texts", {
    beforeEach() {
      Object.assign(ConfigManager, { checkLiveQuests: true, language: "scn" });
      Object.assign(KC3Meta, { _quests: {}, _questsMeta: {} });
      files = {
        "en/quests.json": {
          101: { name: "First", desc: "Two ships", memo: "Note", hash: 1 },
          102: { name: "Second", hash: 2 },
        },
        "scn/quests.json": { 101: { name: "一" } },
        "quests_meta.json": META,
      };
      urls = [];
      window.fetch = (url) => {
        const name = Object.keys(files).find((file) => url.includes(`/${file}?v=`));
        urls.push(name);
        return Promise.resolve({ ok: !!name, status: 404, json: () => Promise.resolve(files[name]) });
      };
    },

    afterEach() {
      window.fetch = realFetch;
    },
  });

  QUnit.test("another language is laid over the newest English texts", (assert) => {
    KC3Meta._quests = { 101: { name: "First", hash: 1 }, 900: { name: "Local" } };
    return startup.updateQuestTexts().then(() => {
      assert.deepEqual(KC3Meta._quests, {
        101: { name: "一", desc: "Two ships" },
        102: { name: "Second", hash: 2 },
        900: { name: "Local" },
      }, "no English memo or hash on a translated quest");
      assert.deepEqual(KC3Meta._questsMeta, META);
    });
  });

  QUnit.test("English needs only its own file", (assert) => {
    ConfigManager.language = "en";
    return startup.updateQuestTexts().then(() => {
      assert.deepEqual(urls, ["en/quests.json", "quests_meta.json"]);
      assert.deepEqual(KC3Meta._quests, files["en/quests.json"]);
    });
  });

  QUnit.test("no meta download when the texts are the same", (assert) => {
    KC3Meta._quests = { 101: { name: "一", desc: "Two ships" }, 102: { name: "Second", hash: 2 } };
    return startup.updateQuestTexts().then(() => {
      assert.deepEqual(urls, ["en/quests.json", "scn/quests.json"]);
    });
  });

  QUnit.test("an old text keeps its old hash, a new text gets the new hash", (assert) => {
    KC3Meta._quests = { 801: { name: "二〇二六年" }, 802: { name: "令和八年" } };
    KC3Meta._questsMeta = { 801: { hash: 2026 }, 802: { hash: 2026 } };
    files["scn/quests.json"] = { 801: { name: "二〇二六年" }, 802: { name: "令和九年" } };
    files["quests_meta.json"] = { 801: { hash: 2027, unlock: [802] }, 802: { hash: 2027 } };
    return startup.updateQuestTexts().then(() => {
      assert.deepEqual(KC3Meta._questsMeta, { 801: { hash: 2026, unlock: [802] }, 802: { hash: 2027 } });
    });
  });

  QUnit.test("the local texts stay when a file is missing or the setting is off", (assert) => {
    const quests = { 101: { name: "Local" } };
    KC3Meta._quests = quests;
    delete files["scn/quests.json"];
    return startup.updateQuestTexts().then(() => {
      assert.strictEqual(KC3Meta._quests, quests);
      urls = [];
      ConfigManager.checkLiveQuests = false;
      return startup.updateQuestTexts();
    }).then(() => {
      assert.deepEqual(urls, []);
    });
  });
})();
