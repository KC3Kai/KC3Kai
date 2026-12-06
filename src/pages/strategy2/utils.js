(() => {
  "use strict";
  /* global KC3Strategy2, cancelAnimationFrame */

  /* ROUTING
  ------------------------------*/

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

  /* FORMAT
  ------------------------------*/

  const formatDate = (date, isoMask, locale, localeOptions) =>
    ConfigManager.datetime_format === "iso"
      ? date.format(isoMask)
      : date.toLocaleString(locale, localeOptions);

  /* HELPERS
  ------------------------------*/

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

  /* LIFECYCLE
  ------------------------------*/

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

  KC3Strategy2.utils = {
    parseRoute,
    hashRoute,
    gotoPage,
    formatDate,
    appendStyle,
    afterPaint,
  };

  KC3Strategy2.parseRoute = parseRoute;
})();
