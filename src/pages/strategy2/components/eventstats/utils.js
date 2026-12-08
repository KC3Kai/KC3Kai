var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.eventStatsUtils = (() => {
  "use strict";
  /* global KC3Meta */

  // Modern battle API from Fall 2017 (World 40) onwards.
  const HANDLABLE_WORLD = 40;

  /**
   * Format a number with locale separators.
   * @param {number} value
   * @returns {string}
   */
  const formatNumber = (value) => value.toLocaleString();

  /**
   * Build the event world dropdown options from saved map data.
   * Only worlds that have saved maps are listed, in `eventWorldTerm` order (newest first).
   * @param {Object} maps - `localStorage.maps` keyed as `m<world><mapnum>`.
   * @param {Array} worldTerms - `KC3Meta.eventWorldTerm()` entries.
   * @returns {Array} options `{ id, label, title }` in display order.
   */
  const buildWorldOptions = (maps, worldTerms) => {
    const worldIds = new Set();
    Object.keys(maps).forEach((mapId) => {
      const world = Number(mapId.slice(1, -1));
      if (KC3Meta.isEventWorld(world)) {
        worldIds.add(world);
      }
    });
    return worldTerms
      .filter((world) => worldIds.has(world.id))
      .map((world) => ({
        id: world.id,
        label: `[${world.id}] ${KC3Meta.term(world.label)}`,
        title: world.tooltip ? KC3Meta.term(world.tooltip) : null,
      }));
  };

  /**
   * Sum 8-material consumption rows into one total.
   * @param {Array} rows - objects carrying a `data` array of 8 values.
   * @returns {Array} total of 8 values.
   */
  const consumptionTotal = (rows) => rows.reduce(
    (acc, row) => acc.map((value, index) => value + (row.data[index] || 0)),
    [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
    ]
  );

  /**
   * Pick the five largest counter entries.
   * @param {Object} counter - `{ key: count }` map.
   * @returns {Array} `{ key, value }` entries, largest first.
   */
  const topFive = (counter) => Object.keys(counter)
    .map((key) => ({
      key,
      value: counter[key],
    }))
    .sort((first, second) => second.value - first.value)
    .slice(0, 5);

  return {
    HANDLABLE_WORLD,
    formatNumber,
    buildWorldOptions,
    consumptionTotal,
    topFive,
  };
})();
