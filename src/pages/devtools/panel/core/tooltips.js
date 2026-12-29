/* global KC3PanelApp, MutationObserver, Node */

/**
 * jQuery UI tooltips, made on the first hover only: a page with many tooltips costs nothing.
 * - `title="text"`: a simple tooltip
 * - `v-tip="() => html"`: content that is built when the tooltip opens
 * - `v-tip="{ build, options }"`: the same, with jQuery UI tooltip options
 */
KC3PanelApp.tooltips = (() => {
  "use strict";

  const SELECTOR = "[title]:not([disabled]),[titlealt]:not([disabled])";

  /** Elements that have an open tooltip */
  const openElements = new Set();

  // #region DIRECTIVE

  const setTip = (element, { value }) => {
    const { build, options } = typeof value === "function" ? { build: value } : value || {};
    element.tooltipBuild = build;
    element.tooltipOptions = options;
    // jQuery UI finds the element by this attribute
    if (build) {
      element.setAttribute("titlealt", "");
      return;
    }
    element.removeAttribute("titlealt");
  };

  /** Vue directive `v-tip`. */
  const directive = {
    mounted: setTip,
    updated: setTip,
  };

  // #endregion DIRECTIVE

  // #region WIDGETS

  /**
   * Make the tooltips of the elements under `root` on the first hover.
   * @param {Element} root - one listener here covers all children, also later ones
   */
  const lazyTooltips = (root) => {
    root.addEventListener("mouseover", (event) => {
      const target = event.target.closest(SELECTOR);
      if (!target || !root.contains(target) || $(target).tooltip("instance")) {
        return;
      }
      if (target.tooltipBuild) {
        $(target).lazyTooltip(target.tooltipBuild, target.tooltipOptions);
      } else {
        $(target).lazyInitTooltip(target.tooltipOptions);
      }
      // The new widget did not see this mouseover: open it with this event
      $(target).tooltip("open", $.event.fix(event));
    });
    $(root)
      .on("tooltipopen", (event) => openElements.add(event.target))
      .on("tooltipclose", (event) => openElements.delete(event.target));
  };

  /**
   * Close the open tooltips, before the content under them changes.
   * @param {string} [selector] - only inside this element
   */
  const close = (selector) => {
    openElements.forEach((element) => {
      if ((!selector || element.closest(selector)) && $(element).tooltip("instance")) {
        $(element).tooltip("close");
      }
    });
  };

  /**
   * Remove the tooltips of the elements that Vue removes under `root`.
   * jQuery does not see these removals: the tooltip would stay open.
   * @param {Element} root
   */
  const cleanRemoved = (root) => {
    const observer = new MutationObserver((mutations) => {
      for (const { removedNodes } of mutations) {
        $(removedNodes).filter((_, node) => node.nodeType === Node.ELEMENT_NODE && !node.isConnected).remove();
      }
    });
    observer.observe(root, { childList: true, subtree: true });
  };

  // #endregion WIDGETS

  // #region CONTENT

  /**
   * A text that a player wrote, for example a name or a comment.
   * @param {string} text
   * @returns {string} HTML
   */
  const textHtml = (text) => String(text ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;");

  /**
   * Lines with a name and a value, the values aligned in their own column.
   * @param {Array<[string, (string|number)]>} rows - name and value
   * @returns {string} HTML
   */
  const tableHtml = (rows) => {
    const rowsHtml = rows.map(([name, value]) => `<tr><td>${name}:</td><td>${value}</td></tr>`);
    return `<table class="tooltip_table">${rowsHtml.join("")}</table>`;
  };

  /**
   * Numbers in columns, with an icon above each column.
   * @param {string} heading - text above the names, can be empty
   * @param {string[]} icons - image paths, one for each column of numbers
   * @param {Array<Array<string|number>>} rows - name and values; a row with only a name uses all columns
   * @returns {string} HTML
   */
  const iconTableHtml = (heading, icons, rows) => {
    const iconsHtml = icons.map((icon) => `<th><img src="${icon}"></th>`).join("");
    const rowsHtml = rows.map(([name, ...values]) => (values.length
      ? `<tr><td>${name}</td>${values.map((value) => `<td>${value}</td>`).join("")}</tr>`
      : `<tr><td colspan="${icons.length + 2}">${name}</td></tr>`));
    return `<table class="tooltip_table tooltip_icon_table"><tr><td>${heading}</td>${iconsHtml}</tr>${rowsHtml.join("")}</table>`;
  };

  /**
   * The stats tooltip of a ship, as in the game.
   * @param {number} rosterId
   * @returns {string} HTML
   */
  const shipHtml = (rosterId) => {
    const box = $("#factory .ship_face_tooltip_outer").clone();
    $(".stat_icon img", box).each((_, img) => {
      $(img).attr("src", KC3Meta.statIcon(
        $(img).parent().data("stat"), ConfigManager.info_stats_iconset
      ));
    });
    KC3ShipManager.get(rosterId).htmlTooltip(box);
    return box.html();
  };

  /**
   * The tooltip of a gear on a ship.
   * @param {number} rosterId - ship
   * @param {number} gearId - gear roster id
   * @param {number} [slotSize] - planes in the slot
   * @returns {string} HTML
   */
  const gearHtml = (rosterId, gearId, slotSize) =>
    KC3GearManager.get(gearId).htmlTooltip(slotSize, KC3ShipManager.get(rosterId));

  // #endregion CONTENT

  return {
    directive,
    lazyTooltips,
    close,
    cleanRemoved,
    textHtml,
    tableHtml,
    iconTableHtml,
    shipHtml,
    gearHtml,
  };
})();
