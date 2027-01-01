/* global KC3PanelApp */

KC3PanelApp.define("controls-button", {
  // `button`: see `BUTTONS` in actions/controls.js
  props: {
    button: Object,
    isInMenu: Boolean,
  },
  computed: {
    image() {
      const { name, image, imageActive } = this.button;
      if (name === "alert_toggle" && imageActive && this.store.isAlertActive) {
        return `/assets/img/ui/${imageActive}.png`;
      }
      return `/assets/img/ui/${image}${name === "mute" && this.store.isMuted ? "-x" : ""}.png`;
    },
    title() {
      const { term, hotkey } = this.button;
      const text = KC3Meta.term(term);
      return hotkey ? ConfigManager.hotkeyTitle(text, this.store.options.hotkeys[hotkey]) : text;
    },
    tipOptions() {
      // Beside the menu, so it covers no other button
      if (this.isInMenu) {
        return { position: { my: "right top", at: "left-8 top", of: ".control_menu" } };
      }
      return {};
    },
    classes() {
      const { name } = this.button;
      return {
        active: name === "ss1" && this.store.isTakingScreenshot,
        // This button stops the sound
        alert_playing: name === "alert_toggle" && this.store.isAlertActive,
        skew_it: this.store.options.isSkewed,
      };
    },
  },
});
