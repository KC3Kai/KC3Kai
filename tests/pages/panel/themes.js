/* global KC3PanelApp */
(() => {
  "use strict";

  Object.assign(KC3PanelApp, window.KC3PanelStubs);

  const themes = KC3PanelApp.themes;
  const store = KC3PanelApp.store;
  const activeLinks = () => Array.from(document.querySelectorAll("link.theme_css"));

  QUnit.module("panel > themes", {
    beforeEach() {
      activeLinks().forEach((link) => link.remove());
      store.theme = "";
      themes.list.natsuiro.css = [
        "data:text/css,.classic{}",
        "data:text/css,.natsuiro{}",
      ];
      themes.list.murasaki.css = [
        "data:text/css,.murasaki{}",
      ];
      themes.list.moonlight.css = [
        "data:text/css,.classic{}",
        "data:text/css,.moonlight{}",
      ];
      Object.assign(window.ConfigManager, {
        pan_opacity: 50,
        pan_shiplist_bg: "red",
        pan_shiplist_bg_murasaki: "blue",
        pan_custom_css: ".a{}",
        pan_custom_css_murasaki: ".b{}",
        pan_bg_color: "#def",
        pan_bg_image: "",
        pan_shiplist_bg_moon: "green",
        pan_custom_css_moon: ".c{}",
        pan_moon_element_shape: "shape_round",
        pan_moon_bar_shape: "shape_rounder",
        pan_moon_conbut_shape: "unknown",
        pan_moon_consumables: [
          true,
          false,
        ],
      });
    },
  });

  QUnit.test("isSupported", (assert) => {
    assert.ok(themes.isSupported("natsuiro"));
    assert.ok(themes.isSupported("murasaki"));
    assert.ok(themes.isSupported("moonlight"));
    ["plain", "", undefined, "x", "toString"].forEach((id) => {
      assert.notOk(themes.isSupported(id), String(id));
    });
  });

  QUnit.test("isMoon is only for moonlight", (assert) => {
    const moonThemes = Object.keys(themes.list).filter((id) => themes.list[id].isMoon);
    assert.deepEqual(moonThemes, ["moonlight"]);
  });

  QUnit.test("each theme reads its own config keys", (assert) => {
    assert.equal(themes.styleVars("natsuiro", window.ConfigManager)["--pan-shiplist-bg"], "red");
    assert.equal(themes.styleVars("murasaki", window.ConfigManager)["--pan-shiplist-bg"], "blue");
    assert.equal(themes.styleVars("moonlight", window.ConfigManager)["--pan-shiplist-bg"], "green");
    assert.equal(themes.customCss("natsuiro", window.ConfigManager), ".a{}");
    assert.equal(themes.customCss("murasaki", window.ConfigManager), ".b{}");
    assert.equal(themes.customCss("moonlight", window.ConfigManager), ".c{}");
  });

  QUnit.test("corners come from the shape settings, only in moonlight", (assert) => {
    const corners = themes.styleVars("moonlight", window.ConfigManager);
    assert.equal(corners["--pan-corner-large"], "3px");
    assert.equal(corners["--pan-corner-small"], "2px");
    assert.equal(corners["--pan-corner-frame"], "4px");
    assert.equal(corners["--pan-corner-bar"], "3px");
    assert.equal(corners["--pan-corner-button"], "0px");
    assert.notOk("--pan-corner-large" in themes.styleVars("natsuiro", window.ConfigManager));
  });

  QUnit.test("the default background color is ignored only by murasaki", (assert) => {
    assert.equal(themes.bodyStyle("natsuiro", window.ConfigManager).backgroundColor, "#def");
    assert.equal(themes.bodyStyle("murasaki", window.ConfigManager).backgroundColor, "");
  });

  QUnit.test("change swaps the CSS file and the colors", async (assert) => {
    assert.ok(await themes.change("natsuiro"));
    assert.ok(await themes.change("murasaki"));
    assert.equal(store.theme, "murasaki");
    assert.equal(store.styleVars["--pan-shiplist-bg"], "blue");
    assert.equal(activeLinks().length, 1);
    assert.equal(activeLinks()[0].media, "all");
    assert.equal(document.getElementById("pan_custom_css").textContent, ".b{}");
  });

  QUnit.test("the shared CSS file comes before the theme file", async (assert) => {
    await themes.change("murasaki");
    assert.ok(await themes.change("moonlight"));
    assert.deepEqual(activeLinks().map((link) => link.href), themes.list.moonlight.css);
    assert.ok(activeLinks().every((link) => link.media === "all"));
  });

  QUnit.test("change to moonlight reads its page settings", async (assert) => {
    window.ConfigManager.RotationPage = 5;
    assert.ok(await themes.change("moonlight"));
    assert.equal(store.rotation, 5);
    assert.equal(store.rotation2, 1);
    assert.deepEqual([...store.consumableGroups], [true, false]);
    assert.notStrictEqual(store.consumableGroups, window.ConfigManager.pan_moon_consumables);
  });

  QUnit.test("the last of two fast changes wins", async (assert) => {
    await themes.change("natsuiro");
    const results = await Promise.all([
      themes.change("murasaki"),
      themes.change("natsuiro"),
    ]);
    assert.deepEqual(results, [false, true]);
    assert.equal(store.theme, "natsuiro");
    assert.equal(activeLinks().length, 2);
  });

  QUnit.test("plain and unknown themes keep the active theme", async (assert) => {
    await themes.change("natsuiro");
    assert.notOk(await themes.change("plain"));
    assert.notOk(await themes.change("x"));
    assert.equal(store.theme, "natsuiro");
    assert.equal(activeLinks().length, 2);
  });

  QUnit.test("a CSS file that does not load keeps the active theme", async (assert) => {
    await themes.change("natsuiro");
    themes.list.murasaki.css = [
      "data:text/css,.murasaki{}",
      "missing.css",
    ];
    assert.notOk(await themes.change("murasaki"));
    assert.equal(store.theme, "natsuiro");
    assert.equal(activeLinks().length, 2);
    assert.ok(activeLinks().every((link) => link.media === "all"));
  });
})();
