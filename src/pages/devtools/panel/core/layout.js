/* global KC3PanelApp */

/** Zoom and layout of the panel. */
KC3PanelApp.layout = (() => {
  "use strict";

  const store = KC3PanelApp.store;

  /** Panel width for the wide layout */
  const WIDTH_WIDE_MIN = 800;

  /** Layout by `pan_layout`, for Moonlight */
  const LAYOUTS = {
    1: "horizontal",
    2: "vertical",
    3: "compact",
    4: "tall",
  };

  let appliedScale = null;

  /** Choose the layout of the active theme. */
  const update = () => {
    if (KC3PanelApp.themes.current().isMoon) {
      store.layout = LAYOUTS[ConfigManager.pan_layout] || LAYOUTS[1];
      return;
    }
    // In zoomed panel px: at scale 2, a 1200px window has room for 600px of panel
    const width = document.documentElement.clientWidth / appliedScale;
    const scrollBarWidth = (window.innerWidth - document.documentElement.clientWidth) || 0;
    store.layout = width >= WIDTH_WIDE_MIN - scrollBarWidth ? "vertical" : "horizontal";
  };

  /**
   * Class of the wrapper: the theme files and the custom CSS of users know the first letter only.
   * @returns {?string} `h`, `v`, `c` or `t`; null if the theme has no layouts
   */
  const cssClass = () => KC3PanelApp.themes.current().hasLayout ? store.layout.charAt(0) : null;

  /** Zoom the panel by `pan_scale` (1 = 100%). KC3Network.fitEmbedHeight listens to the event. */
  const applyScale = () => {
    const value = Number(ConfigManager.pan_scale);
    // CSS zoom ignores 0 and negative values
    const scale = value > 0 ? value : 1;
    if (scale === appliedScale) {
      return;
    }
    appliedScale = scale;
    document.body.style.zoom = scale;
    window.dispatchEvent(new Event("kc3panelscale"));
    update();
  };

  const init = () => {
    applyScale();
    window.addEventListener("resize", update);
  };

  return {
    init,
    applyScale,
    update,
    cssClass,
  };
})();
