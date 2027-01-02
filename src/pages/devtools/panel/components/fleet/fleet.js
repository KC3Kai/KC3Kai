/* global KC3PanelApp */

KC3PanelApp.define("fleet", {
  /** A removed ship slides out of its old place, also when the ships above it are removed at the same time. */
  beforeUpdate() {
    this.$el.querySelectorAll(".lship, .sship").forEach((box) => {
      box.style.setProperty("--old-top", `${box.offsetTop}px`);
      box.style.setProperty("--old-height", `${box.offsetHeight}px`);
    });
  },
});
