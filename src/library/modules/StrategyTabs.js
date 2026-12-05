(() => {
  "use strict";

  window.KC3StrategyTabs = {
    loading: false,
    pageParams: [],

    /**
     * Format a date in local time, as ISO or in the current locale,
     * depending on the `datetime_format` setting.
     * @param {Date} date
     * @param {String} isoMask format mask used by `Date.format` for ISO
     * @param {String} locale locale passed to `toLocaleString`
     * @param {Object} localeOptions options passed to `toLocaleString`
     * @returns {String}
     */
    formatDate: (date, isoMask, locale, localeOptions) =>
      ConfigManager.datetime_format === "iso"
        ? date.format(isoMask)
        : date.toLocaleString(locale, localeOptions),
  };

})();
