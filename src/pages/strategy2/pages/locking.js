(() => {
  "use strict";
  /* global KC3Strategy2 */

  KC3Strategy2.pages = KC3Strategy2.pages || {};
  KC3Strategy2.pages.locking = {
    term: "TabSubMenuLocking",
    view: KC3Strategy2.components.Locking,
    props: {
      columns: KC3Strategy2.shipListConstants.COLUMNS.locking,
      filterLayout: KC3Strategy2.shipListConstants.FILTER_LAYOUTS.locking,
    },
  };
})();
