var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.graphConstants = (() => {
  "use strict";

  return {
    WORKER_PATH: "library/workers/graph-data.js",
    DATE_MASK: "yyyy-mm-dd",
    DATE_OPTIONS: {
      year: "numeric",
      month: "long",
      day: "numeric",
    },
    DEFAULT_FILTERS: {
      daysBack: 30,
      interval: 24,
      startZero: true,
      showTooltips: true,
      delta: false,
    },
    INTERVAL_OPTIONS: [
      { value: 1, term: "GraphIntervalOption1" },
      { value: 3, term: "GraphIntervalOption2" },
      { value: 6, term: "GraphIntervalOption3" },
      { value: 12, term: "GraphIntervalOption4" },
      { value: 24, term: "GraphIntervalOption5" },
      { value: 72, term: "GraphIntervalOption6" },
      { value: 168, term: "GraphIntervalOption7" },
      { value: 336, term: "GraphIntervalOption8" },
      { value: 504, term: "GraphIntervalOption9" },
      { value: 672, term: "GraphIntervalOption10" },
      { value: 720, term: "GraphIntervalOption11" },
    ],
    PRESETS: {
      day: { days: 1, interval: 1 },
      week: { days: 7, interval: 24 },
      month: { days: 30, interval: 24 },
    },
  };
})();
