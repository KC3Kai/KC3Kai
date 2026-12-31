/**
 * Show CSS changes in the devtools panel without a reload, for development only.
 * Load the extension from `src`, then paste this into the console of the panel page.
 * It checks the CSS files each second and replaces only those that changed.
 * To stop: `clearInterval(cssWatch)`, or reload the panel.
 */
(() => {
  /** Last text of each CSS file by URL */
  const texts = new Map();

  /** Load the new file first, then remove the old one, so the panel does not flash. */
  const replaceLink = (link, url) => {
    const next = link.cloneNode();
    next.href = `${url}?v=${Date.now()}`;
    next.onload = () => link.remove();
    link.after(next);
    console.log("CSS updated", url);
  };

  const check = async (link) => {
    const url = link.href.split("?")[0];
    const text = await (await fetch(url, { cache: "no-store" })).text();
    const old = texts.get(url);
    texts.set(url, text);
    // An editor can empty the file for a moment while it saves
    if (old === undefined || old === text || !text) {
      return;
    }
    replaceLink(link, url);
  };

  clearInterval(window.cssWatch);
  window.cssWatch = setInterval(() => {
    document.querySelectorAll('link[rel="stylesheet"]').forEach((link) => {
      if (link.href.includes("/pages/devtools/")) {
        check(link);
      }
    });
  }, 1000);
})();
