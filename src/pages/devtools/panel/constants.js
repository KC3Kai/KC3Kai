/* global KC3PanelApp */

KC3PanelApp.constants = (() => {
  "use strict";

  const DEBUG = {
    /** Ribbon type (1 or 2) to show on every ship; 0 shows the real ribbons */
    ribbon: 0,
  };

  /** Folder of the newest translations, one folder in it for each language */
  const LANG_URL = "https://raw.githubusercontent.com/KC3Kai/kc3-translations/master/data/";

  /** Newest quest meta: unlocks, tracking, rewards and title hashes */
  const QUEST_META_URL = "https://raw.githubusercontent.com/KC3Kai/KC3Kai/develop/src/data/quests_meta.json";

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
   * - hasNodeArrows: arrows move the nodes of a long sortie; without them, the first nodes go out
   * - hasAnimation: the ship boxes, the gear and the battle view slide with the CSS rules of the theme
   * - hasSummaryColumns: the fleet summary has two lines with more values
   * - colors: fixed CSS variables; the color and background settings do not apply then
   * - isMoon: set below, only for `moonlight`, which has the components of `components/moon`
   * - isMurasaki: set below, only for `murasaki`, which has its own item pages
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
      hasNodeArrows: false,
      hasAnimation: false,
      hasSummaryColumns: false,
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
      hasNodeArrows: false,
      hasAnimation: false,
      hasSummaryColumns: false,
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
      hasNodeArrows: false,
      hasAnimation: false,
      hasSummaryColumns: false,
    },
    yozora: {
      css: [
        "../themes/yozora/yozora.css",
      ],
      suffix: "_yozora",
      shipLongComponent: "ship-card",
      shipShortComponent: "ship-card",
      termPrefix: "Natsuiro",
      hasLayout: false,
      isFluid: true,
      hasNodeArrows: true,
      hasAnimation: true,
      hasSummaryColumns: true,
      colors: {
        "--pan-box-bg": "var(--theme-box)",
        "--pan-shiplist-bg": "transparent",
        "--pan-ship-icon-bg": "var(--theme-base)",
        "--pan-ship-icon-border": "transparent",
        "--pan-drop-shadow": "transparent",
      },
    },
  };

  Object.entries(THEMES).forEach(([id, theme]) => {
    theme.isMoon = id === "moonlight";
    theme.isMurasaki = id === "murasaki";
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
    LANG_URL,
    QUEST_META_URL,
    THEMES,
    ICONS_RESOURCE,
  };
})();
