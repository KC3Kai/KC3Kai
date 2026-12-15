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
    // Keep "," readable; it needs no escape
    const query = new URLSearchParams(params || {}).toString().replace(/%2C/g, ",");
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

  /**
   * Show in-page state in the URL without a remount or a scroll.
   * @param {string} pageId - Registered page id.
   * @param {Object} [params] - Query params of the page.
   */
  const replaceRoute = (pageId, params) => {
    const url = new URL(window.location.href);
    url.search = "";
    url.hash = hashRoute(pageId, params);
    window.history.replaceState(null, "", url.href);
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
   * True until the first tab reload: the data loaded at page start-up is
   * still fresh.
   * @type {boolean}
   */
  let startupFresh = true;
  /**
   * Take the start-up data once: true for the first caller before any tab
   * reload or tab change, false after.
   * @returns {boolean} true when the caller may skip reloading the managers.
   */
  const takeStartupData = () => {
    const fresh = startupFresh;
    startupFresh = false;
    return fresh;
  };
  /**
   * Mark the start-up data as used; the next tab loads its own data.
   */
  const expireStartupData = () => {
    startupFresh = false;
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

  // #region STORAGE

  /**
   * Saved settings over their defaults. A missing or bad value reads as the defaults.
   * @param {string} key - localStorage key
   * @param {Object} [defaults]
   * @return {Object} a new object
   */
  const loadSettings = (key, defaults = {}) =>
    Object.assign({}, defaults, localStorage.getObject(key) || {});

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
      if (!target || !root.contains(target) || $(target).tooltip("instance")) {
        return;
      }
      // The new widget did not see this mouseover: open it with this event
      $(target).lazyInitTooltip().tooltip("open", $.event.fix(event));
    });
  };

  // #endregion

  // #region FORMAT

  const formatDate = (date, isoMask, locale, localeOptions) =>
    ConfigManager.datetime_format === "iso"
      ? date.format(isoMask)
      : date.toLocaleString(locale, localeOptions);

  /**
   * Improvement star label: `★1` .. `★9`, `★m` for 10 and more, empty for none.
   * @param {number} stars
   * @returns {string}
   */
  const starLabel = (stars) => {
    if (!stars || stars < 1) {
      return "";
    }
    return "★" + (stars >= 10 ? "m" : stars);
  };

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

  /**
   * Chain named comparators: the first non-zero result wins.
   * @param {Object} comparators - `{ name: (l, r) => number }`
   * @param {string[]} names - keys in order; a repeated name is used once
   * @param {boolean} reverse - reverse every key
   * @returns {Function} `(l, r) => number`
   */
  const makeComparator = (comparators, names, reverse) => {
    const keys = names.filter((name, index) => names.indexOf(name) === index);
    const sign = reverse ? -1 : 1;
    return (l, r) => {
      for (const name of keys) {
        const c = comparators[name](l, r);
        if (c) {
          return sign * c;
        }
      }
      return 0;
    };
  };

  /**
   * Next sorter after a header click: the same column reverses, a new one sorts up.
   * @param {{name: string, reverse: boolean}} sorter - current sorter
   * @param {string} name - clicked column
   * @returns {{name: string, reverse: boolean}} a new sorter
   */
  const toggleSorter = (sorter, name) => ({
    name,
    reverse: sorter.name === name && !sorter.reverse,
  });

  /**
   * Item of a list `step` places away from `current`, wrapping at both ends.
   * An item not in the list (index -1) goes to the first or last one.
   * @param {Array} list - Items in order.
   * @param {*} current - Current item.
   * @param {number} step - -1 for previous, 1 for next.
   * @returns {*} The next item.
   */
  const stepIn = (list, current, step) => {
    const index = list.indexOf(current);
    const next = index < 0
      ? (step > 0 ? 0 : list.length - 1)
      : (index + step + list.length) % list.length;
    return list[next];
  };

  /**
   * Ship names show the full class name: the option is on and the auto-width page is wide enough.
   * @returns {boolean}
   */
  const showsFullClassName = () => !!ConfigManager.info_ship_class_name
    && !!ConfigManager.sr_auto_width
    && $("#wrapper").width() >= 1000;

  // #endregion

  // #region MAP PICKERS

  /**
   * Compare worlds in the classic picker order: regular worlds (world 7 after world 3),
   * then event worlds, newest first.
   * @param {number|string} world1
   * @param {number|string} world2
   * @returns {number} sort order, for `Array.sort`
   */
  const compareWorld = (world1, world2) => {
    const isEvent1 = KC3Meta.isEventWorld(world1);
    const isEvent2 = KC3Meta.isEventWorld(world2);
    if (isEvent1 !== isEvent2) {
      return isEvent1 ? 1 : -1;
    }
    if (isEvent1) {
      return Number(world2) - Number(world1);
    }
    // world 7 goes between world 3 and world 4
    const rank = (world) => (Number(world) === 7 ? 3.5 : Number(world));
    return rank(world1) - rank(world2);
  };

  /** Map records from `localStorage.maps`, by `m<id>` key; empty when missing or bad. */
  const loadMaps = () => localStorage.getObject("maps") || {};

  /**
   * Maps from `localStorage.maps` in the `compareWorld` order, then by map number.
   * @returns {Object} maps by `m<id>` key, in display order
   */
  const loadSortedMaps = () => {
    const maps = loadMaps();
    const result = {};
    Object.keys(maps)
      .sort((id1, id2) => compareWorld(id1.slice(1, -1), id2.slice(1, -1))
        || Number(id1.slice(-1)) - Number(id2.slice(-1))
      )
      .forEach((id) => {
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

  // #region SEARCH

  /**
   * Prepare an option for `searchIdName`: call once per option, not per search.
   * @param {{id: number, name: string, raw: string, icon: string, extraNames: (string[]|undefined)}} option
   *   `extraNames`: more names to search, such as the reading of a ship name
   * @return {Object} the option with `idText` and a lowercased search `key`
   */
  const searchOption = (option) => Object.assign({}, option, {
    idText: String(option.id),
    key: [option.name, option.raw, ...(option.extraNames || [])].join("\n").toLowerCase(),
  });

  /**
   * Picker option of a ship master id; the readings (yomi and its romaji) are searched too.
   * @param {number} shipId - master id
   * @return {Object} result of `searchOption`
   */
  const shipOption = (shipId) => {
    const shipMst = KC3Master.ship(shipId);
    const yomi = shipMst.api_yomi || "";
    return searchOption({
      id: shipId,
      name: KC3Meta.shipName(shipId),
      raw: shipMst.api_name || "",
      extraNames: yomi ? [yomi, wanakana.toRomaji(yomi)] : [],
      icon: KC3Meta.shipIcon(shipId, undefined, false),
    });
  };

  /**
   * Picker option of a gear master id.
   * @param {number} gearId - master id
   * @return {Object} result of `searchOption`
   */
  const gearOption = (gearId) => {
    const gearMst = KC3Master.slotitem(gearId);
    return searchOption({
      id: gearId,
      name: KC3Meta.gearName(gearMst.api_name),
      raw: gearMst.api_name || "",
      icon: KC3Meta.itemIcon((gearMst.api_type || [])[3] || 0),
    });
  };

  /**
   * Find options by id or name: exact id first, then ids that hold the text,
   * then names, raw names or extra names that hold it (case-insensitive); id asc in a group.
   * An empty query returns all options: the `recent` ids first, in their order, then the rest by id.
   * @param {string} query - typed text
   * @param {Object[]} options - results of `searchOption`
   * @param {number[]} [recent] - ids shown first for an empty query; ids not in `options` are skipped
   * @return {Object[]} the matched options, sorted
   */
  const searchIdName = (query, options, recent = []) => {
    const text = String(query || "").trim().toLowerCase();
    const groups = [
      [],
      [],
      [],
    ];
    options.forEach((option) => {
      if (!text || option.idText === text) {
        groups[0].push(option);
      } else if (option.idText.includes(text)) {
        groups[1].push(option);
      } else if (option.key.includes(text)) {
        groups[2].push(option);
      }
    });
    const sorted = [].concat(...groups.map((group) => group.sort((a, b) => a.id - b.id)));
    if (text || !recent.length) {
      return sorted;
    }
    const byId = new Map(sorted.map((option) => [option.id, option]));
    const first = recent.map((id) => byId.get(id)).filter((option) => option);
    return first.concat(sorted.filter((option) => !recent.includes(option.id)));
  };

  /**
   * Put an id first in a recent list: the old copy is removed, the list is cut at `max`.
   * @param {number[]} ids - recent ids, newest first; not an array = empty
   * @param {number} id - picked id; 0 changes nothing
   * @param {number} max - most ids kept
   * @return {number[]} a new list
   */
  const pushRecent = (ids, id, max) => {
    const list = Array.isArray(ids) ? ids.filter((v) => v !== id) : [];
    return (id ? [id].concat(list) : list).slice(0, max);
  };

  // #endregion

  return {
    parseRoute,
    hashRoute,
    gotoPage,
    openPage,
    replaceRoute,

    afterPaint,
    takeStartupData,
    expireStartupData,
    afterTheme,
    pinList,

    loadSettings,

    renderHtml,
    componentTooltip,
    lazyTooltips,

    formatDate,
    starLabel,

    appendStyle,
    openPicker,
    makeComparator,
    toggleSorter,
    stepIn,
    showsFullClassName,

    compareWorld,
    loadMaps,
    loadSortedMaps,
    mapPickerOptions,

    difficultyValue,
    difficultyName,
    difficultyAbbr,

    searchOption,
    shipOption,
    gearOption,
    searchIdName,
    pushRecent,
  };
})();
