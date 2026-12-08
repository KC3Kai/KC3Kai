var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.sortieLogConstants = (() => {
  "use strict";

  return {
    STORAGE_KEY: "srMaps",
    DEFAULT_SETTINGS: {
      regular: {
        world: 0,
        map: 0,
      },
      event: {
        world: 0,
        map: 0,
      },
      loadLedger: false,
      bossArrival: false,
      onlyBattle: false,
      evalShipState: true,
      evalYasen: false,
      clearMode: "all",
    },
    PAGE_SIZES: [
      100,
      50,
      20,
      10,
      5,
    ],
    DEFAULT_PAGE_SIZE: 20,
    // Row and batch helper buttons in display order.
    // `section` toggles the F/N/S panels; the rest toggle node detail sections.
    TOGGLES: [
      {
        target: "sortie_roster",
        label: "F",
        tip: "BattleHistoryToggleButtonFtip",
        section: true,
      },
      {
        target: "sortie_nodes",
        label: "N",
        tip: "BattleHistoryToggleButtonNtip",
        section: true,
      },
      {
        target: "sortie_stat",
        label: "S",
        tip: "BattleHistoryToggleButtonStip",
        section: true,
      },
      {
        target: "node_enemy",
        label: "E",
        tip: "BattleHistoryToggleButtonEtip",
        section: false,
      },
      {
        target: "node_conds",
        label: "C",
        tip: "BattleHistoryToggleButtonCtip",
        section: false,
      },
      {
        target: "node_planes",
        label: "A",
        tip: "BattleHistoryToggleButtonAtip",
        section: false,
      },
    ],
    BATTLE: {
      INVALID: 0,
      BASIC: 1,
      NIGHT: 2,
      AERIAL: 4,
      NIGHT2DAY: 8,
    },
    CASUAL_IMPL_WORLD: 41,
    LEDGER_LIMIT: 2,
    LEDGER_ICONS: [
      "fuel.png",
      "ammo.png",
      "steel.png",
      "bauxite.png",
      "ibuild.png",
      "bucket.png",
      "devmat.png",
      "screws.png",
    ],
    // Sortie boss node indicator. FIXME: not for translation, used to test sortie status.
    BOSS_STATES: {
      faild: "Did not reach boss",
      fresh: "Did not able to hurt",
      graze: "Hurt the boss a little",
      light: "Lightly Damages the Boss",
      modrt: "Moderately Damages the Boss",
      heavy: "Heavily Damages the Boss",
      despe: "Leaves the boss below 10HP",
      endur: "Leaves the boss below 2HP",
      destr: "Completely destroys",
    },
  };
})();
