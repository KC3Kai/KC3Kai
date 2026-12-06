(() => {
  "use strict";
  /* global KC3Strategy2 */

  window.KC3Strategy2 = window.KC3Strategy2 || {
    components: {},
    pages: {},
    utils: {},
    constants: {},
  };

  KC3Strategy2.constants = {
    DEFAULT_TAB: "profile",
    MENU_GROUPS: [
      {
        title: "TabTopMenuPlayer",
        pages: [
          "profile",
          "resources",
          "consumables",
          "experience",
          "overlodger",
          "databackup",
        ],
      },
      {
        title: "TabTopMenuShips",
        pages: [
          "ships",
        ],
      },
      {
        title: "TabTopMenuEquipment",
        pages: [
          "gears",
        ],
      },
      {
        title: "TabTopMenuFleet",
        pages: [
          "fleet",
          "locking",
        ],
      },
      {
        title: "TabTopMenuBattles",
        pages: [
          "maps",
          "events",
          "eventstats",
        ],
      },
    ],
  };
})();
