(() => {
  "use strict";

  /** SR2 query names of the SR1 hash values `page-a-b`, in order. */
  const SR2_PARAM_NAMES = {
    mstship: ["id"],
    mstgear: ["id"],
    encounters: ["world", "map", "clear", "diff"],
  };

  window.StrategyRoomHelper = {
    /**
     * Extension path of an SR page for the given SR version.
     * @param {string} tabPath - SR1 hash, such as `mstship-5`
     * @param {string} version - `"2"` for SR2, else SR1
     * @return {string} path such as `pages/strategy2/strategy2.html#mstship?id=5`
     */
    resolvePath: (tabPath, version) => {
      if (version !== "2") {
        return "pages/strategy/strategy.html#" + tabPath;
      }
      const [page, ...values] = tabPath.split("-");
      const query = new URLSearchParams();
      (SR2_PARAM_NAMES[page] || []).forEach((name, index) => {
        if (values[index] !== undefined) {
          query.set(name, values[index]);
        }
      });
      const search = query.toString();
      return "pages/strategy2/strategy2.html#" + page + (search ? "?" + search : "");
    },
  };
})();
