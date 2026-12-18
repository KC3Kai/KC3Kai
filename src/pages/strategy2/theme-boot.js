/* jshint evil: true */
/**
 * Load the SR theme stylesheet from the head, before the first paint, so a dark theme
 * does not flash a white page. The CSP blocks inline scripts, so this is a file.
 * `document.write` adds a parser-inserted link, which blocks rendering in Chrome and Firefox;
 * a link added with `createElement` does not.
 */
(() => {
  "use strict";

  /** Raw config: ConfigManager is not loaded yet. */
  const config = JSON.parse(localStorage.config || "{}");

  /** Same as strategy2.js: "dark" when not set. */
  const themeName = config.sr_theme || "dark";

  document.write(`<link id="themeCSS" href="../strategy/themes/${themeName}.css" rel="stylesheet" type="text/css">`);
})();
