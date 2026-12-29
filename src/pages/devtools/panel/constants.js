/* global KC3PanelApp */

KC3PanelApp.constants = (() => {
  "use strict";

  const DEBUG = {
    /** Ribbon type (1 or 2) to show on every ship; 0 shows the real ribbons */
    ribbon: 0,
  };

  /**
   * Themes of this page. `plain` is a different page, so it is not here.
   * - css: theme style files in load order. `classic.css` has the same rules of Natsuiro and
   *   Moonlight; the rules of all themes are in `common.css`, which index.html loads
   * - suffix: end of the theme's own config keys
   * - shipLongComponent: Vue component of one ship in a single fleet
   * - shipShortComponent: Vue component of one ship in a combined fleet
   * - termPrefix: start of the tab terms
   * - hasLayout: the wrapper has a layout class, see layout.js
   * - isFluid: grid and flex style, so no float `clear` elements, and bars in %
   * - isMoon: set below, only for `moonlight`, which has the components of `components/moon`
   */
  const THEMES = {
    natsuiro: {
      css: [
        "css/classic.css",
        "../themes/natsuiro/natsuiro.css",
      ],
      suffix: "",
      shipLongComponent: "ship-long",
      shipShortComponent: "ship-short",
      termPrefix: "Natsuiro",
      hasLayout: true,
      isFluid: false,
    },
    moonlight: {
      css: [
        "css/classic.css",
        "../themes/moonlight/moonlight.css",
      ],
      suffix: "_moon",
      shipLongComponent: "moon-ship-long",
      shipShortComponent: "moon-ship-short",
      termPrefix: "Natsuiro",
      hasLayout: true,
      isFluid: false,
    },
    murasaki: {
      css: [
        "../themes/murasaki/murasaki.css",
      ],
      suffix: "_murasaki",
      shipLongComponent: "ship-card",
      shipShortComponent: "ship-card",
      termPrefix: "Murasaki",
      hasLayout: false,
      isFluid: true,
    },
  };

  Object.entries(THEMES).forEach(([id, theme]) => {
    theme.isMoon = id === "moonlight";
  });

  /** Columns of the cost tooltips */
  const ICONS_RESOURCE = [
    "/assets/img/client/fuel.png",
    "/assets/img/client/ammo.png",
    "/assets/img/client/steel.png",
    "/assets/img/client/bauxite.png",
  ];

  return {
    DEBUG,
    THEMES,
    ICONS_RESOURCE,
  };
})();
