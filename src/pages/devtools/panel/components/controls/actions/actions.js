/* global KC3PanelApp */

(() => {
  "use strict";

  const { BUTTONS } = KC3PanelApp.controls;

  /**
   * One line of buttons.
   * @param {string[]} names - see `BUTTONS` in actions/controls.js
   * @param {Object} images - different images by button name
   * @returns {Object[]}
   */
  const moonButtons = (names, images) => names.map((name) =>
    Object.assign({}, BUTTONS.find((button) => button.name === name), images[name]));

  const ROWS = [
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
      "ss_panel",
    ], {
      alert_toggle: { image: "alertfairytea", imageActive: "alertfairy" },
      export: { image: "exportdeck2" },
      reload_quests: { image: "reload_quests2" },
      reload_quotes: { image: "reload_quotes2" },
    }),
  ];

  /** The buttons of Moonlight; the arrows and the wheel move a line that is too long. */
  KC3PanelApp.define("controls-actions", {
    mixins: [
      KC3PanelApp.strip,
    ],
    stripItems: ".control_btn",
    stripTime: 120,
    computed: {
      rows() {
        // The alert button does nothing while the alert or its sound is off
        return this.store.options.hasTaihaSound
          ? ROWS
          : ROWS.map((row) => row.filter(({ name }) => name !== "alert_toggle"));
      },
    },
  });
})();
