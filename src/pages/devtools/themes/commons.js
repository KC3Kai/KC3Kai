/**
 * Utility functions for the Plain theme of KC3改. The other themes use the Vue page in `panel/`.
 *
 * Kanji `Kai` here helps both human and text editor to recognize this file as UTF-8 without BOM.
 * If you dont see a kanji there, please set your editor for re-loading with UTF-8 charset.
 */
(() => {
  "use strict";

  const ThemeUtils = {};

  window.KC3ThemeUtils = ThemeUtils;

  /** The fit-screen button resizes the window to the game. */
  ThemeUtils.addFitScreen = () => {
    $(".module.controls .btn_resize").on("click", () => {
      // Send fit-screen request to service to be forwarded to gameplay page
      (new RMsg("service", "fitScreen", {
        tabId: KC3GameTab.id
      })).execute();
    });
  };

  /**
   * Zoom the panel by pan_scale (1 = 100%), now and on each config change.
   * Dispatches `kc3panelscale` on window after each change, see KC3Network.fitEmbedHeight.
   */
  ThemeUtils.followPanelScale = function () {
    let appliedScale = null;
    const applyScale = () => {
      const value = Number(ConfigManager.pan_scale);
      // CSS zoom ignores 0 and negative values
      const scale = value > 0 ? value : 1;
      if (scale === appliedScale) {
        return;
      }
      appliedScale = scale;
      this.panelScale = scale;
      document.body.style.zoom = scale;
      window.dispatchEvent(new Event("kc3panelscale"));
      // The themes choose the layout on resize, see `panelWidth`
      $(window).trigger("resize");
    };
    applyScale();
    window.addEventListener("storage", (event) => {
      if (event.key !== ConfigManager.keyName()) {
        return;
      }
      ConfigManager.load();
      applyScale();
    });
  };

  /** The applied pan_scale zoom, see `followPanelScale`. */
  ThemeUtils.panelScale = 1;

  /**
   * The window width in zoomed panel px, for the layout choice:
   * at pan_scale 2, an 1200px window has room for 600px of panel.
   * @return {number}
   */
  ThemeUtils.panelWidth = function () {
    return $(window).width() / this.panelScale;
  };
})();
