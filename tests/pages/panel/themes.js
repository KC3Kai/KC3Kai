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
      themes.list.yozora.css = [
        "data:text/css,.yozora{}",
      ];
      Object.assign(window.ConfigManager, {
        pan_opacity: 50,
        pan_shiplist_bg: "red",
        pan_shiplist_bg_murasaki: "blue",
        pan_custom_css: ".a{}",
        pan_custom_css_murasaki: ".b{}",
        pan_custom_css_yozora: ".d{}",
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

  QUnit.test("custom css can still use the old ship IDs", (assert) => {
    const convert = (css) => themes.customCss("natsuiro", { pan_custom_css: css });
    assert.equal(convert("#ShipBox12 .a, .b#ShipBox3{}"), "#ship-12 .a, .b#ship-3{}");
    const unchanged = "#ship-1, #ShipBox, #ShipBoxes, .ShipBox1, [id='ShipBox1']{}";
    assert.equal(convert(unchanged), unchanged);
    assert.equal(convert(undefined), "");
  });

  QUnit.test("yozora has fixed colors and its own custom css", async (assert) => {
    const config = window.ConfigManager;
    assert.ok(themes.isSupported("yozora"));
    assert.equal(Object.keys(themes.list).pop(), "yozora");
    assert.deepEqual(themes.styleVars("yozora", config), themes.list.yozora.colors);
    // Every color that Natsuiro sets has a new value, so none of the old ones stays
    Object.keys(themes.styleVars("natsuiro", config)).forEach((name) => {
      assert.ok(themes.list.yozora.colors[name], name);
    });
    const withImage = Object.assign({}, config, { pan_bg_image: "x.png" });
    assert.equal(themes.bodyStyle("yozora", withImage).backgroundImage, "");
    assert.equal(themes.bodyStyle("yozora", config).backgroundColor, "");
    await themes.change("natsuiro");
    assert.ok(await themes.change("yozora"));
    assert.equal(document.getElementById("pan_custom_css").textContent, ".d{}");
    await themes.change("natsuiro");
    assert.equal(document.getElementById("pan_custom_css").textContent, ".a{}");
  });

  QUnit.test("only yozora reads its variant and its vertical layout", (assert) => {
    const config = Object.assign({}, window.ConfigManager, {
      pan_theme_variant_yozora: "light",
      pan_layout_yozora: "vertical",
    });
    const isOnlyYozora = (option) => {
      const ids = Object.keys(themes.list).filter((id) => themes.options(id, config)[option]);
      assert.deepEqual(ids, ["yozora"], option);
    };
    isOnlyYozora("variant");
    isOnlyYozora("isVertical");
    assert.equal(themes.options("yozora", config).variant, "light");
    assert.notOk(themes.options("yozora", window.ConfigManager).isVertical);
  });

  QUnit.test("only murasaki has its own item pages", (assert) => {
    const ids = Object.keys(themes.list).filter((id) => themes.list[id].isMurasaki);
    assert.deepEqual(ids, ["murasaki"]);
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

  QUnit.test("the animation setting is the same for all themes", (assert) => {
    Object.keys(themes.list).forEach((id) => {
      assert.strictEqual(themes.options(id, { pan_animation: true }).hasAnimation, true, id);
      assert.strictEqual(themes.options(id, { pan_animation: false }).hasAnimation, false, id);
    });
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
