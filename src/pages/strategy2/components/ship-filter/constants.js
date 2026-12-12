var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.shipFilterConstants = (() => {
  "use strict";

  /*
   * Rows shown by the shared filter panel.
   * `kind: "filter"` rows change the ship filter state.
   * `kind: "view"` rows change how the list is displayed.
   * `value` keeps the classic numeric filter index, or the view value.
   */
  return {
    FILTERS: {
      heartlock: {
        label: "ShipListHeartlockLabel",
        options: [
          { value: 0, variant: "all", term: "ShipListFilterAll" },
          { value: 1, variant: "yes", term: "ShipListFilterYes" },
          { value: 2, variant: "no", term: "ShipListFilterNo" },
        ],
      },
      marriage: {
        label: "ShipListMarriedLabel",
        options: [
          { value: 0, variant: "in", term: "ShipListFilterAll" },
          { value: 1, variant: "on", term: "ShipListFilterYes" },
          { value: 2, variant: "ex", term: "ShipListFilterNo" },
        ],
      },
      sparkle: {
        label: "ShipListSparkledLabel",
        options: [
          { value: 0, variant: "all", term: "ShipListFilterAll" },
          { value: 1, variant: "yes", term: "ShipListFilterYes" },
          { value: 2, variant: "no", term: "ShipListFilterNo" },
        ],
      },
      fleet: {
        label: "ShipListInFleetLabel",
        options: [
          { value: 0, variant: "all", term: "ShipListFilterAll" },
          { value: 1, variant: "yes", term: "ShipListFilterYes" },
          { value: 2, variant: "no", term: "ShipListFilterNo" },
        ],
      },
      range: {
        label: "ShipListRangeLabel",
        options: [
          { value: 0, variant: "all", term: "ShipListFilterAll" },
          { value: 1, variant: "short", term: "ShipListRangeShort" },
          { value: 2, variant: "medium", term: "ShipListRangeMedium" },
          { value: 3, variant: "long", term: "ShipListRangeLong" },
          { value: 4, variant: "verylong", term: "ShipListRangeVeryLong" },
        ],
      },
      speed: {
        label: "ShipListSpeedLabel",
        options: [
          { value: 0, variant: "all", term: "ShipListFilterAll" },
          { value: 1, variant: "slow", term: "ShipListSpeedSlow" },
          { value: 2, variant: "fast", term: "ShipListSpeedFast" },
          { value: 3, variant: "faster", term: "ShipListSpeedFaster" },
          { value: 4, variant: "fastest", term: "ShipListSpeedFastest" },
        ],
      },
      remodel: {
        label: "ShipListRemodelLabel",
        options: [
          { value: 0, variant: "all", term: "ShipListFilterAll" },
          { value: 1, variant: "max", term: "ShipListRemodelMax" },
          { value: 2, variant: "nomax", term: "ShipListRemodelNonMax" },
        ],
      },
      modernization: {
        label: "ShipListModernLabel",
        options: [
          { value: 0, variant: "all", term: "ShipListFilterAll" },
          { value: 1, variant: "max", term: "ShipListModernMax" },
          { value: 2, variant: "nomax", term: "ShipListModernNonMax" },
          { value: 3, variant: "extra", term: "ShipListModernExtra" },
        ],
      },
      hp_mod: {
        label: "ShipListHpModLabel",
        title: "ShipListHpModTip",
        options: [
          { value: 0, variant: "all", term: "ShipListFilterAll" },
          { value: 1, variant: "max", term: "ShipListFilterMax" },
          { value: 2, variant: "yes", term: "ShipListFilterYes" },
          { value: 3, variant: "no", term: "ShipListFilterNo" },
        ],
      },
      asw_mod: {
        label: "ShipListAswModLabel",
        title: "ShipListAswModTip",
        options: [
          { value: 0, variant: "all", term: "ShipListFilterAll" },
          { value: 1, variant: "max", term: "ShipListFilterMax" },
          { value: 2, variant: "yes", term: "ShipListFilterYes" },
          { value: 3, variant: "no", term: "ShipListFilterNo" },
        ],
      },
      hp_4n: {
        label: "ShipListHp4nLabel",
        title: "ShipListHp4nTip",
        options: [
          { value: 0, variant: "all", term: "ShipListFilterAll" },
          { value: 1, variant: "n0", text: "+0" },
          { value: 2, variant: "n1", text: "+1" },
          { value: 3, variant: "n2", text: "+2" },
          { value: 4, variant: "n3", text: "+3" },
        ],
      },
      opatk: {
        label: "ShipListOpeningLabel",
        options: [
          { value: 0, variant: "all", term: "ShipListFilterAll" },
          { value: 1, variant: "yes1", term: "ShipListOpeningAsw" },
          { value: 2, variant: "yes2", term: "ShipListOpeningTorp" },
          { value: 3, variant: "both", term: "ShipListOpeningBoth" },
        ],
      },
      equipicons: {
        kind: "view",
        label: "LockingPlannerFilterEquipIcons",
        options: [
          { value: "yes", variant: "yes", term: "ShipListFilterYes" },
          { value: "no", variant: "no", term: "ShipListFilterNo" },
        ],
      },
      equip: {
        kind: "view",
        label: "ShipListEquipStatsLabel",
        options: [
          { value: "yes", variant: "yes", term: "ShipListFilterYes" },
          { value: "no", variant: "no", term: "ShipListFilterNo" },
        ],
      },
      daihatsu: {
        label: "ShipListEquipableLabel",
        options: [
          { value: 0, variant: "all", term: "ShipListFilterAll" },
          { value: 1, variant: "dlc", term: "ShipListEquipDaihatsu", type2id: 24 },
          { value: 2, variant: "dlconly", text: "-o", title: "ShipListEquipDaihatsuTip" },
          { value: 3, variant: "tank", term: "ShipListEquipTank", type2id: 46 },
          { value: 4, variant: "tankonly", text: "-o", title: "ShipListEquipTankTip" },
          { value: 5, variant: "both", term: "ShipListEquipBoth" },
          { value: 6, variant: "either", term: "ShipListEquipEither" },
          { value: 7, variant: "neither", term: "ShipListEquipNeither" },
        ],
      },
      spgear: {
        label: "ShipListSpecificLabel",
        options: [
          { value: 0, variant: "all", term: "ShipListFilterAll" },
          { value: 1, variant: "fcf", term: "ShipListEquipFcf", type2id: 34 },
          { value: 2, variant: "spf", term: "ShipListEquipSpf", type2id: 45 },
          { value: 3, variant: "spb", term: "ShipListEquipSpb", type2id: 11 },
          { value: 4, variant: "lfb", term: "ShipListEquipLfb", type2id: 41 },
          { value: 5, variant: "bulge", term: "ShipListEquipBulge", type3id: 23 },
          { value: 6, variant: "minisub", term: "ShipListEquipSub", type2id: 22 },
        ],
      },
      exslot: {
        label: "ShipListExslotOpenLabel",
        options: [
          { value: 0, variant: "all", term: "ShipListFilterAll" },
          { value: 1, variant: "yes", term: "ShipListFilterYes" },
          { value: 2, variant: "no", term: "ShipListFilterNo" },
        ],
      },
      exspgear: {
        label: "ShipListExslotSpecLabel",
        options: [
          { value: 0, variant: "all", term: "ShipListFilterAll" },
          { value: 1, variant: "secgun", term: "ShipListEquipSecGun", gearid: "secGun" },
          { value: 2, variant: "radar", term: "ShipListEquipRadar", gearid: "radar" },
          { value: 3, variant: "dcharge", term: "ShipListEquipDcharge", gearid: "depthCharge" },
          { value: 4, variant: "landing", term: "ShipListEquipLanding", gearid: "landingCraft" },
          { value: 5, variant: "etsfcf", term: "ShipListEquipFcf", gearid: 413 },
          { value: 6, variant: "boiler", term: "ShipListEquipBoiler", gearid: [34, 87] },
          { value: 7, variant: "exids", term: "ShipListEquipExSpec", title: "ShipListEquipExSpecTip" },
        ],
      },
      taglocked: {
        label: "LockingPlannerFilterLockedLabel",
        options: [
          { value: 0, variant: "all", term: "ShipListFilterAll" },
          { value: 1, variant: "hide", term: "LockingPlannerFilterLockedHide" },
        ],
      },
      pages: {
        kind: "view",
        label: "ShipListPagesLabel",
        options: [
          { value: "yes", variant: "yes", term: "ShipListShow" },
          { value: "no", variant: "no", term: "ShipListHide" },
        ],
      },
      scroll: {
        kind: "view",
        label: "ShipListScrollbarLabel",
        options: [
          { value: "fix", variant: "fix", term: "ShipListFixed" },
          { value: "none", variant: "none", term: "ShipListNormal" },
        ],
      },
      lock: {
        kind: "view",
        label: "ShipListLockIconsLabel",
        options: [
          { value: "none", variant: "none", term: "ShipListHide" },
          { value: "yes", variant: "yes", term: "ShipListLocked" },
          { value: "no", variant: "no", term: "ShipListUnlock" },
        ],
      },
      class: {
        kind: "view",
        label: "ShipListShipClassLabel",
        options: [
          { value: "inline", variant: "yes", term: "ShipListClassInline" },
          { value: "column", variant: "yes", term: "ShipListClassColumn" },
          { value: "no", variant: "no", term: "ShipListHide" },
        ],
      },
      tooltip: {
        kind: "view",
        label: "ShipListTooltipLabel",
        options: [
          { value: "yes", variant: "yes", term: "ShipListShow" },
          { value: "no", variant: "no", term: "ShipListHide" },
        ],
      },
      dupe: {
        label: "ShipListDuplicatedLabel",
        options: [
          { value: 0, variant: "all", term: "ShipListFilterAll" },
          { value: 1, variant: "yes", term: "ShipListFilterYes" },
          { value: 2, variant: "no", term: "ShipListFilterNo" },
        ],
      },
    },
  };
})();
