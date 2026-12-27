/* global KC3PanelApp */

KC3PanelApp.define("controls-button", {
  // `button`: see `BUTTONS` in controls/actions
  props: [
    "button",
  ],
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
    classes() {
      const { name, imageActive } = this.button;
      return {
        active: name === "ss1" && this.store.isTakingScreenshot,
        // Moonlight has a different image, and no gray button
        disabled: name === "alert_toggle" && !imageActive && !this.store.options.hasTaihaSound,
        skew_it: this.store.options.isSkewed,
      };
    },
  },
});
