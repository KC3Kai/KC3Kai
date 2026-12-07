(() => {
  "use strict";
  /* global KC3Strategy2 */

  KC3Strategy2.pages = KC3Strategy2.pages || {};
  KC3Strategy2.pages.crafts = {
    term: "TabSubMenuCrafting",
    view: KC3Strategy2.components.ArsenalHistory,
    props: {
      mode: "crafts",
    },
  };
})();
