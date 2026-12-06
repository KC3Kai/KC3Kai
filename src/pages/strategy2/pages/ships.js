(() => {
  "use strict";
  /* global KC3Strategy2 */

  KC3Strategy2.pages = KC3Strategy2.pages || {};
  KC3Strategy2.pages.ships = {
    term: "TabSubMenuShipList",
    view: KC3Strategy2.components.Ships,
    props: {
      columns: KC3Strategy2.shipListConstants.COLUMNS.ships,
      filterLayout: KC3Strategy2.shipListConstants.FILTER_LAYOUTS.ships,
    },
  };
})();
