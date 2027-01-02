/* global KC3PanelApp */

KC3PanelApp.themes = (() => {
  "use strict";

  const store = KC3PanelApp.store;

  /** Theme table by theme id, see constants.js */
  const list = KC3PanelApp.constants.THEMES;

  // #region CONSTANTS

  /** CSS variable name to config key, without the theme suffix. */
  const STYLE_KEYS = {
    "--pan-box-bg": "pan_box_bcolor",
    "--pan-shiplist-bg": "pan_shiplist_bg",
    "--pan-ship-icon-bg": "pan_ship_icon_bg",
    "--pan-ship-icon-border": "pan_ship_icon_border",
    "--pan-drop-shadow": "pan_drop_shadow",
  };

  /** More colors of Moonlight, also without the suffix */
  const STYLE_KEYS_MOON = {
    "--pan-misc-bg": "pan_misc_bg",
    "--pan-outline": "pan_outline",
    "--pan-outline-bright": "pan_outline_bright",
  };

  /** Corner sizes of Moonlight in px by shape setting: large boxes, small boxes, bar frames, bars */
  const CORNERS = {
    shape_rect: { large: 0, small: 0, frame: 0, bar: 0 },
    shape_round: { large: 3, small: 2, frame: 3, bar: 2 },
    shape_rounder: { large: 5, small: 3, frame: 4, bar: 3 },
  };

  /** Hotkeys in the titles of the control buttons */
  const HOTKEYS_SHOWN = [
    "hotkey_reload_iframe",
    "hotkey_screenshot",
    "hotkey_mute",
    "hotkey_alert",
    "hotkey_export",
  ];

  /** Default `pan_bg_color`: Murasaki then shows its own background */
  const BG_COLOR_DEFAULT = "#def";

  const LINK_CLASS = "theme_css";

  // #endregion CONSTANTS

  /** Number of the newest `change` call, so an older one cannot win */
  let changeCount = 0;

  const isSupported = (id) => Object.prototype.hasOwnProperty.call(list, id);

  /**
   * The active theme.
   * @returns {Object} entry of `list`
   */
  const current = () => list[store.theme] || list.natsuiro;

  // #region APPEARANCE

  /**
   * Corner sizes from the settings of Moonlight.
   * @param {Object} config - ConfigManager
   * @returns {Object} CSS variables
   */
  const cornerVars = (config) => {
    const corners = (key) => CORNERS[config[key]] || CORNERS.shape_rect;
    const boxes = corners("pan_moon_element_shape");
    const bars = corners("pan_moon_bar_shape");
    return {
      "--pan-corner-large": `${boxes.large}px`,
      "--pan-corner-small": `${boxes.small}px`,
      "--pan-corner-frame": `${bars.frame}px`,
      "--pan-corner-bar": `${bars.bar}px`,
      "--pan-corner-button": `${corners("pan_moon_conbut_shape").large}px`,
    };
  };

  /**
   * Theme colors and sizes from the settings.
   * @param {string} id - theme id
   * @param {Object} config - ConfigManager
   * @returns {Object} CSS variables
   */
  const styleVars = (id, config) => {
    const { suffix, isMoon, colors: fixedColors } = list[id];
    if (fixedColors) {
      return Object.assign({}, fixedColors);
    }
    const keys = Object.assign({}, STYLE_KEYS, isMoon ? STYLE_KEYS_MOON : {});
    const colors = Object.fromEntries(
      Object.entries(keys).map(([name, key]) => [name, config[key + suffix]])
    );
    return Object.assign(colors, isMoon ? cornerVars(config) : {});
  };

  /**
   * Custom CSS of the user for this theme.
   * @param {string} id - theme id
   * @param {Object} config - ConfigManager
   * @returns {string}
   */
  const customCss = (id, config) => {
    const css = config["pan_custom_css" + list[id].suffix] || "";
    // Before 35.10.0 the ID of a ship was `ShipBox123`, now it is `ship-123`
    return css.replace(/#ShipBox(?=\d)/g, "#ship-");
  };

  /**
   * Page background from the settings, the same keys for all themes.
   * @param {string} id - theme id
   * @param {Object} config - ConfigManager
   * @returns {Object} body style; empty values remove the old ones
   */
  const bodyStyle = (id, config) => {
    const { isMurasaki, colors: fixedColors } = list[id];
    const hasFixedColors = !!fixedColors;
    const hasImage = !hasFixedColors && !!config.pan_bg_image;
    const isThemeDefault = hasFixedColors
      || isMurasaki && !hasImage && config.pan_bg_color === BG_COLOR_DEFAULT;
    return {
      backgroundColor: isThemeDefault ? "" : config.pan_bg_color,
      backgroundImage: hasImage ? `url(${config.pan_bg_image})` : "",
      backgroundSize: hasImage ? config.pan_bg_size : "",
      backgroundPosition: hasImage ? config.pan_bg_position : "",
      backgroundRepeat: hasImage ? "no-repeat" : "",
      backgroundAttachment: hasImage ? "fixed" : "",
    };
  };

  /**
   * Display settings that only Moonlight has.
   * @param {Object} config - ConfigManager
   * @returns {Object}
   */
  const moonOptions = (config) => ({
    barClasses: [
      config.pan_moon_bar_style,
      config.pan_moon_bar_colors,
    ],
    hasBarIndicators: !!config.pan_moon_bar_indicators,
    isSkewed: !!config.pan_moon_conbut_skew,
    hasSmallFont: !!config.moon_small_font,
    hasLighting: !!config.moon_lighting_effect,
  });

  /**
   * Display settings that the components read.
   * @param {string} id - theme id
   * @param {Object} config - ConfigManager
   * @returns {Object}
   */
  const options = (id, config) => {
    const isOn = (key) => !!config[key + list[id].suffix];
    return Object.assign({
      variant: config["pan_theme_variant" + list[id].suffix] || "",
      isVertical: config["pan_layout" + list[id].suffix] === "vertical",
      hasAnimation: !!config.pan_animation,
      hasHpMetrics: isOn("pan_hp_bar_metrics"),
      isCompactQuests: isOn("pan_compact_quests"),
      hasWideBases: isOn("pan_wider_lbas"),
      hasQuestTab: !!config.info_quest_activity,
      hasGaugeBlink: !!config.info_blink_gauge,
      hasTaihaSound: !!config.alert_taiha && !!config.alert_taiha_sound,
      hasAlertAnimation: !config.alert_taiha_noanim,
      hotkeys: Object.fromEntries(HOTKEYS_SHOWN.map((key) => [key, config[key]])),
    }, list[id].isMoon ? moonOptions(config) : {});
  };

  /** Apply the colors, options and custom CSS of the active theme. */
  const applyAppearance = () => {
    const id = store.theme;
    if (!id) {
      return;
    }
    store.styleVars = Object.assign(styleVars(id, ConfigManager), {
      "--pan-opacity": ConfigManager.pan_opacity / 100,
    });
    store.options = KC3PanelApp.keepEqual(store.options, options(id, ConfigManager));
    KC3PanelApp.activity.checkQuestTab();
    KC3PanelApp.moon.applyConfig();
    Object.assign(document.body.style, bodyStyle(id, ConfigManager));
    let style = document.getElementById("pan_custom_css");
    if (!style) {
      style = document.createElement("style");
      style.id = "pan_custom_css";
      document.head.append(style);
    }
    style.textContent = customCss(id, ConfigManager);
  };

  // #endregion APPEARANCE

  // #region CHANGE

  /**
   * Load CSS files without applying them.
   * @param {string[]} hrefs - in cascade order
   * @returns {Promise<HTMLLinkElement[]>} rejects if one file does not load
   */
  const loadCss = (hrefs) => {
    const links = hrefs.map((href) => {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.className = LINK_CLASS;
      // Not applied to the screen until the change is ready
      link.media = "print";
      link.href = href;
      return link;
    });
    const loads = links.map((link) => new Promise((resolve, reject) => {
      link.addEventListener("load", resolve);
      link.addEventListener("error", () => reject(new Error(`Theme CSS not loaded: ${link.href}`)));
    }));
    // Before panel.css, which must win over the theme files
    const panelLink = document.getElementById("panel_css");
    links.forEach((link) => document.head.insertBefore(link, panelLink));
    return Promise.all(loads).then(() => links).catch((error) => {
      links.forEach((link) => link.remove());
      throw error;
    });
  };

  /**
   * Change the theme. Only the style and `store.theme` change: no reload, no game data.
   * @param {string} id - theme id
   * @returns {Promise<boolean>} true if this theme is active now
   */
  const change = (id) => {
    changeCount += 1;
    const changeId = changeCount;
    if (!isSupported(id)) {
      return Promise.resolve(false);
    }
    if (id === store.theme) {
      return Promise.resolve(true);
    }
    return loadCss(list[id].css).then((links) => {
      if (changeId !== changeCount) {
        links.forEach((link) => link.remove());
        return false;
      }
      // All in one task, so no frame has two themes or none
      document.querySelectorAll(`link.${LINK_CLASS}`).forEach((element) => {
        if (!links.includes(element) && element.media === "all") {
          element.remove();
        }
      });
      links.forEach((link) => {
        link.media = "all";
      });
      store.theme = id;
      applyAppearance();
      KC3PanelApp.layout.update();
      KC3PanelApp.moonStats.update();
      return true;
    }).catch((error) => {
      console.error("Panel theme change", error);
      return false;
    });
  };

  // #endregion CHANGE

  return {
    list,
    isSupported,
    current,
    styleVars,
    customCss,
    bodyStyle,
    options,
    applyAppearance,
    change,
  };
})();
