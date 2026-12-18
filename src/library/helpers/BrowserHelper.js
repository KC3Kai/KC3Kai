(() => {
  "use strict";

  /** Result of `isFirefox` for this browser, computed once. @type {?boolean} */
  let isFirefoxResult = null;

  window.BrowserHelper = {
    /**
     * Check a user agent with bowser: Firefox, or any other browser (treated as Chrome).
     * @param {string} userAgent - user agent text
     * @returns {boolean} true for Firefox
     */
    isFirefoxAgent: (userAgent) => {
      // bowser throws on an empty user agent, e.g. an empty override in Firefox
      if (!userAgent) {
        return false;
      }
      return bowser.getParser(userAgent).getBrowserName() === "Firefox";
    },

    /**
     * Check this browser by `navigator.userAgent`. Opera and other Chromium browsers are not Firefox,
     * even when they define a `browser` global.
     * @returns {boolean} true on Firefox
     */
    isFirefox: () => {
      if (isFirefoxResult === null) {
        isFirefoxResult = BrowserHelper.isFirefoxAgent(navigator.userAgent);
      }
      return isFirefoxResult;
    },
  };
})();
