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
    { name: "reload_quotes", term: "PanelReloadQuotes", image: "reload_quotes", action: controls.reloadQuotes },
    { name: "reload_quests", term: "PanelReloadQuests", image: "reload_quests", action: controls.reloadQuests },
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
      "reload_quotes",
      "reload_quests",
    ], {
      alert_toggle: { image: "alertfairytea", imageActive: "alertfairy" },
      export: { image: "exportdeck2" },
      reload_quotes: { image: "reload_quotes2" },
      reload_quests: { image: "reload_quests2" },
    }),
  ];

  const ROWS = [
    BUTTONS,
  ];

  /** The strip has less room than its buttons, so the arrows and the wheel move it. */
  KC3PanelApp.define("controls-actions", {
    data: () => ({
      isAtStart: true,
      isAtEnd: false,
    }),
    computed: {
      rows() {
        return this.theme.isMoon ? ROWS_MOONLIGHT : ROWS;
      },
    },
    mounted() {
      const { strip } = this.$refs;
      this.observer = new ResizeObserver(() => this.updateEnds());
      [strip, ...strip.querySelectorAll(".control_btn")].forEach((element) => this.observer.observe(element));
    },
    unmounted() {
      this.observer.disconnect();
    },
    methods: {
      /** Read the ends from the real position: custom CSS can hide buttons or change their size. */
      updateEnds() {
        const { strip } = this.$refs;
        this.isAtStart = strip.scrollLeft < 1;
        this.isAtEnd = strip.scrollLeft > strip.scrollWidth - strip.clientWidth - 1;
      },

      /**
       * Move the strip by one button.
       * @param {number} direction - 1 or -1
       */
      move(direction) {
        const { strip } = this.$refs;
        const [first, second] = [...strip.querySelectorAll(".control_btn")].filter((button) => button.offsetWidth);
        if (!second) {
          return;
        }
        // From button to button, with the space between them
        const size = second.offsetLeft - first.offsetLeft;
        const index = Math.round(strip.scrollLeft / size) + direction;
        strip.scroll({ left: index * size, behavior: "smooth" });
      },
    },
  });
})();
