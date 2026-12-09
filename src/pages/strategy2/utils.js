var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.utils = (() => {
  "use strict";
  /* global Vue, cancelAnimationFrame */

  // #region ROUTING

  /**
   * Parse the current route. The hash may carry page parameters:
   * `#events?world=62&map=1&p=10`. Legacy search params are still read.
   */
  const parseRoute = () => {
    const hash = window.location.hash.substring(1);
    const separator = hash.indexOf("?");
    const tabId = (separator >= 0 ? hash.slice(0, separator) : hash)
      || KC3Strategy2.constants.DEFAULT_TAB;
    const params = new URLSearchParams(window.location.search);
    if (separator >= 0) {
      new URLSearchParams(hash.slice(separator + 1)).forEach((value, key) => {
        params.set(key, value);
      });
    }
    return {
      tabId,
      params,
    };
  };

  /** Build a hash route, with a query only when there are params. */
  const hashRoute = (pageId, params) => {
    const query = new URLSearchParams(params || {}).toString();
    return query ? `#${pageId}?${query}` : `#${pageId}`;
  };

  const gotoPage = (pageId, params) => {
    if (!Object.prototype.hasOwnProperty.call(KC3Strategy2.pages, pageId)) {
      return false;
    }
    const url = new URL(window.location.href);
    url.search = "";
    url.hash = hashRoute(pageId, params);
    window.location.assign(url.href);
    return true;
  };

  /**
   * Open a page in a new browser tab.
   * @param {string} pageId - Registered page id.
   * @param {Object} [params] - Query params of the page.
   */
  const openPage = (pageId, params) => {
    chrome.tabs.create({
      url: chrome.runtime.getURL("/pages/strategy2/strategy2.html") + hashRoute(pageId, params),
      active: true,
    });
  };

  // #endregion

  // #region FORMAT

  const formatDate = (date, isoMask, locale, localeOptions) =>
    ConfigManager.datetime_format === "iso"
      ? date.format(isoMask)
      : date.toLocaleString(locale, localeOptions);

  // #endregion

  // #region HELPERS

  const appendStyle = (href, id) => {
    const link = document.createElement("link");
    if (id) {
      link.id = id;
    }
    link.rel = "stylesheet";
    link.type = "text/css";
    link.href = href;
    $("head").append(link);
  };

  /**
   * Open the dropdown of a `<select>`, like a user click. Needs a recent user action
   * (call it from a change or click handler). Does nothing on Chrome before 121
   * (no `HTMLSelectElement.showPicker`) or when the browser refuses.
   * @param {?HTMLSelectElement} element
   */
  const openPicker = (element) => {
    if (!element || typeof element.showPicker !== "function") return;
    try {
      element.showPicker();
    } catch (error) {
      // NotAllowedError without user activation, NotSupportedError when hidden or disabled
    }
  };

  // #endregion

  // #region LIFECYCLE

  /**
   * Run a data load after the page has painted. The timer covers windows
   * where animation frames are paused.
   * @param {Function} fn - Function to run.
   * @param {number} [timeout=200] - Fallback delay in milliseconds.
   * @returns {Function} Cancels the scheduled run.
   */
  const afterPaint = (fn, timeout = 200) => {
    let done = false;
    let frame = 0;
    let tick = 0;
    let timer = 0;
    const run = () => {
      if (done) {
        return;
      }
      done = true;
      fn();
    };
    frame = requestAnimationFrame(() => {
      frame = 0;
      tick = setTimeout(run, 0);
    });
    timer = setTimeout(run, timeout);
    return () => {
      done = true;
      if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
      if (tick) {
        clearTimeout(tick);
        tick = 0;
      }
      if (timer) {
        clearTimeout(timer);
        timer = 0;
      }
    };
  };

  /**
   * Run a function once the theme stylesheet has loaded. It also shows the body,
   * so before it loads nothing has a size.
   * @param {Function} fn - Function that measures the layout.
   */
  const afterTheme = (fn) => {
    const theme = document.getElementById("themeCSS");
    if (theme && !theme.sheet) {
      theme.addEventListener("load", fn, { once: true });
    } else {
      fn();
    }
  };

  /**
   * Pin a sticky list where it starts at page load, down to 21px above the
   * window bottom. The start is measured, as the page title height depends on the theme.
   * @param {HTMLElement} [list] - The sticky list; its parent is the list column.
   */
  const pinList = (list) => {
    if (!list) {
      return;
    }
    const pin = () => {
      const column = list.parentElement;
      const top = column.getBoundingClientRect().top
        + window.scrollY
        + parseFloat(window.getComputedStyle(column).paddingTop);
      list.style.top = `${top}px`;
      list.style.height = `calc(100vh - ${top + 21}px)`;
    };
    afterTheme(pin);
  };

  // #endregion

  // #region MAP PICKERS

  /**
   * Maps from `localStorage.maps` in the classic picker order: regular worlds
   * (world 7 after world 3), then event worlds, newest first.
   * @returns {Object} maps by `m<id>` key, in display order
   */
  const loadSortedMaps = () => {
    const maps = localStorage.getObject("maps") || {};
    const regularMaps = Object.keys(maps).filter((id) => !KC3Meta.isEventWorld(id.slice(1, -1)));
    const eventMaps = Object.keys(maps).filter((id) => KC3Meta.isEventWorld(id.slice(1, -1)));
    const result = {};
    regularMaps.sort((id1, id2) => {
      const m1 = id1.slice(-1), m2 = id2.slice(-1);
      let w1 = id1.slice(1, -1), w2 = id2.slice(1, -1);
      if (w1 === "7") w1 = "3.5";
      if (w2 === "7") w2 = "3.5";
      return Number(w1) - Number(w2) || Number(m1) - Number(m2);
    }).forEach((id) => {
      result[id] = maps[id];
    });
    eventMaps.sort((id1, id2) => {
      const m1 = id1.slice(-1), m2 = id2.slice(-1);
      const w1 = id1.slice(1, -1), w2 = id2.slice(1, -1);
      return Number(w2) - Number(w1) || Number(m1) - Number(m2);
    }).forEach((id) => {
      result[id] = maps[id];
    });
    return result;
  };

  /**
   * World or map select options, one per value, from `loadSortedMaps`.
   * @param {Object} maps - sorted maps
   * @param {number} [worldId] - gives the maps of this world; omit for the worlds
   * @returns {Array<{value: string, text: string, title: ?string}>}
   */
  const mapPickerOptions = (maps, worldId) => {
    const isMap = worldId !== undefined;
    const options = [];
    Object.values(maps).forEach((map) => {
      const world = String(map.id).slice(0, -1);
      const mapNo = String(map.id).slice(-1);
      if (isMap && world != worldId) return;
      const value = isMap ? mapNo : world;
      if (options.some((option) => option.value === value)) return;
      const eventTerm = KC3Meta.eventWorldTerm(world);
      let text = isMap ? KC3Meta.mapToDesc(world, mapNo) : KC3Meta.worldToDesc(world);
      if (!isMap && eventTerm.label) {
        text = "[{0}] {1}".format(world, KC3Meta.term(eventTerm.label));
      }
      options.push({
        value,
        text,
        title: !isMap && eventTerm.tooltip ? KC3Meta.term(eventTerm.tooltip) : null,
      });
    });
    return options;
  };

  // #endregion

  // #region DIFFICULTY

  /**
   * Shift from a game `diff` value to its `constants.DIFFICULTIES` index:
   * 0 for event worlds before casual (easy 1 .. hard 3), else 1 (casual 1 .. hard 4).
   * Non-event worlds use the new set, like the classic encounters page.
   * @param {number} world
   * @returns {number}
   */
  const difficultyShift = (world) => (
    KC3Meta.isEventWorld(world) && world < KC3Strategy2.constants.CASUAL_IMPL_WORLD ? 0 : 1
  );

  /**
   * Game `diff` value of a difficulty name in a world.
   * @param {number} world
   * @param {string} name - a `constants.DIFFICULTIES` entry
   * @returns {number} 0 when the world has no such difficulty (casual before world 41)
   */
  const difficultyValue = (world, name) => {
    const index = KC3Strategy2.constants.DIFFICULTIES.indexOf(name);
    if (index < 0) return 0;
    return index + difficultyShift(world);
  };

  /**
   * Difficulty name of a game `diff` value in a world.
   * @param {number} world
   * @param {number} diff - game `diff` / `api_rank`, 0 for none
   * @returns {string} a `constants.DIFFICULTIES` entry, or "" for none or unknown
   */
  const difficultyName = (world, diff) => {
    if (!diff) return "";
    return KC3Strategy2.constants.DIFFICULTIES[diff - difficultyShift(world)] || "";
  };

  /**
   * Short difficulty label (`EventRank<Name>Abbr` term) of a game `diff` value.
   * @param {number} world
   * @param {number} diff
   * @returns {string} "" for none or unknown
   */
  const difficultyAbbr = (world, diff) => {
    const name = difficultyName(world, diff);
    return name ? KC3Meta.term("EventRank" + name.charAt(0).toUpperCase() + name.slice(1) + "Abbr") : "";
  };

  // #endregion

  // #region TOOLTIP

  /** Fetched component templates, by URL */
  const templates = {};

  /**
   * Mount a component outside the page and return its HTML, for tooltip content.
   * @param {Object} component - Vue options with a `templateUrl`
   * @param {Object} props
   * @returns {Promise<string>}
   */
  const renderHtml = (component, props) => {
    const url = component.templateUrl;
    templates[url] = templates[url] || fetch(url).then((response) => response.text());
    return templates[url].then((template) => {
      const element = document.createElement("div");
      const app = Vue.createApp(Object.assign({}, component, { template }), props);
      app.mount(element);
      const html = element.innerHTML;
      app.unmount();
      return html;
    });
  };

  /**
   * Tooltips built on hover from a component, through `renderHtml`.
   * @param {jQuery} $elements
   * @param {Object} component - Vue options with a `templateUrl`
   * @param {Function} props - `(element) => props`, or a falsy value for no tooltip
   */
  const componentTooltip = ($elements, component, props) => $elements.lazyTooltip(() => "", {
    content(response) {
      const value = props(this);
      if (value) {
        renderHtml(component, value).then(response);
      }
    },
  });

  /**
   * Styled tooltips for the `[title]` elements under `root`, made on the first hover.
   * Same look as `createChildrenTooltips`, but nothing is made before a hover.
   * @param {Element} root - one listener here covers all children, also later ones
   */
  const lazyTooltips = (root) => {
    root.addEventListener("mouseover", (event) => {
      const target = event.target.closest("[title]:not([disabled])");
      if (!target || !root.contains(target) || $(target).tooltip("instance") !== undefined) {
        return;
      }
      // The new widget did not see this mouseover: open it with this event
      $(target).lazyInitTooltip().tooltip("open", $.event.fix(event));
    });
  };

  // #endregion

  return {
    parseRoute,
    hashRoute,
    gotoPage,
    openPage,
    formatDate,
    appendStyle,
    openPicker,
    afterPaint,
    afterTheme,
    pinList,
    loadSortedMaps,
    mapPickerOptions,
    difficultyValue,
    difficultyName,
    difficultyAbbr,
    renderHtml,
    componentTooltip,
    lazyTooltips,
  };
})();
