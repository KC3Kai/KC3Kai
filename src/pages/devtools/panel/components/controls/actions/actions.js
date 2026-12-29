/* global KC3PanelApp */

(() => {
  "use strict";

  const { controls } = KC3PanelApp;

  /** Buttons: class name, title term, image, action, and hotkey if there is one */
  const BUTTONS = [
    { name: "reload_iframe", term: "PanelReloadIframe", image: "refreshif", action: controls.reloadGame, hotkey: "hotkey_reload_iframe" },
    { name: "ss1", term: "PanelScreenshot", image: "cam1", action: controls.takeScreenshot, hotkey: "hotkey_screenshot" },
    { name: "mute", term: "PanelToggleSounds", image: "mute", action: controls.toggleSounds, hotkey: "hotkey_mute" },
    { name: "alert_toggle", term: "PanelToggleAlert", image: "alert", action: controls.toggleAlert, hotkey: "hotkey_alert" },
    { name: "resize", term: "PanelFitWindow", image: "fit", action: controls.fitScreen },
    { name: "export", term: "PanelExportToKCDB", image: "exportdeck", action: controls.exportFleets, hotkey: "hotkey_export" },
    { name: "reload_quests", term: "PanelReloadQuests", image: "reload_quests", action: controls.reloadQuests },
    { name: "reload_quotes", term: "PanelReloadQuotes", image: "reload_quotes", action: controls.reloadQuotes },
  ];

  /**
   * The buttons of Moonlight, in two lines.
   * @param {string[]} names - see `BUTTONS`
   * @param {Object} images - different images by button name
   * @returns {Object[]}
   */
  const moonButtons = (names, images) => names.map((name) =>
    Object.assign({}, BUTTONS.find((button) => button.name === name), images[name]));

  const ROWS_MOONLIGHT = [
    moonButtons([
      "ss1",
      "mute",
      "resize",
      "reload_iframe",
    ], {}),
    moonButtons([
      "alert_toggle",
      "export",
      "reload_quests",
      "reload_quotes",
    ], {
      alert_toggle: { image: "alertfairytea", imageActive: "alertfairy" },
      export: { image: "exportdeck2" },
      reload_quests: { image: "reload_quests2" },
      reload_quotes: { image: "reload_quotes2" },
    }),
  ];

  const ROWS = [
    BUTTONS,
  ];

  /** The strip has less room than its buttons, so the arrows and the wheel move it. */
  KC3PanelApp.define("controls-actions", {
    mixins: [
      KC3PanelApp.strip,
    ],
    stripItems: ".control_btn",
    stripTime: 120,
    computed: {
      rows() {
        return this.theme.isMoon ? ROWS_MOONLIGHT : ROWS;
      },
    },
  });
})();
