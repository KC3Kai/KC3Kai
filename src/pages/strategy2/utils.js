(() => {
  "use strict";
  /* global KC3Strategy2, cancelAnimationFrame */

  const parseRoute = () => ({
    tabId: window.location.hash.substring(1) || KC3Strategy2.constants.DEFAULT_TAB,
    params: new URLSearchParams(window.location.search),
  });

  const formatDate = (date, isoMask, locale, localeOptions) =>
    ConfigManager.datetime_format === "iso"
      ? date.format(isoMask)
      : date.toLocaleString(locale, localeOptions);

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

  const gotoPage = (pageId, params) => {
    if (!Object.prototype.hasOwnProperty.call(KC3Strategy2.pages, pageId)) {
      return false;
    }
    const url = new URL(window.location.href);
    url.search = new URLSearchParams(params || {}).toString();
    url.hash = pageId;
    window.location.assign(url.href);
    return true;
  };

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
    formatDate,
    appendStyle,
    gotoPage,
    afterPaint,
  };

  KC3Strategy2.parseRoute = parseRoute;
})();
