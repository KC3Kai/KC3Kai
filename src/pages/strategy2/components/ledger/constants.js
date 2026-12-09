var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.ledgerConstants = (() => {
  "use strict";

  return {
    /** localStorage key of the saved selection (not the dates). */
    SETTINGS_KEY: "srLedger",
    /** Rating limits and resource weights. */
    RATING: {
      magnitude: 5,
      offset: 5,
      halfScore: 0.2,
      materialPeak: (index) => [
        20000,
        20000,
        20000,
        10000,
      ][index],
      consumePeak: (index) => [
        50,
        30,
        20,
        10,
      ][index],
      resourcePeak(index) {
        return this[index >= 4 ? "consumePeak" : "materialPeak"](index % 4);
      },
      dayScaleCoef(days) {
        return Math.pow(1 + (Math.log(days) / Math.log(7)), 2);
      },
    },
    ICONS: [
      "fuel",
      "ammo",
      "steel",
      "bauxite",
      "ibuild",
      "bucket",
      "devmat",
      "screws",
    ],
    /** Time scale options, in the classic numeric order. */
    DURATIONS: [
      {
        duration: 0,
        key: "Time",
        term: "Whole",
        requiredDays: 0,
      },
      {
        duration: 1,
        key: "Date",
        term: "Daily",
        requiredDays: 1,
      },
      {
        duration: 2,
        key: "Week",
        term: "Weekly",
        requiredDays: 3,
      },
      {
        duration: 4,
        key: "Month",
        term: "Monthly",
        requiredDays: 15,
      },
      {
        duration: 8,
        key: "Year",
        term: "Yearly",
        requiredDays: 60,
      },
    ],
    SORTIE_FILTERS: [
      {
        value: 0,
        label: "Any",
        groupClass: "norq",
        withPeriod: false,
      },
      {
        value: 1,
        label: "Basic",
        groupClass: "rqbs",
        withPeriod: false,
      },
      {
        value: 2,
        label: "Extra",
        groupClass: "rqex",
        withPeriod: true,
      },
      {
        value: 3,
        label: "Event",
        groupClass: "rqev",
        withPeriod: true,
      },
    ],
    /**
     * Event period options. Numeric keys are ordered first by the classic
     * object iteration, then negative keys keep their insertion order.
     */
    EVENT_PERIODS: [
      {
        value: "0",
        label: "All Sortie",
        requireClear: false,
        requireAllClear: false,
      },
      {
        value: "1",
        label: "Clear Stage",
        requireClear: false,
        requireAllClear: false,
      },
      {
        value: "2",
        label: "Clear Event",
        requireClear: true,
        requireAllClear: true,
      },
      {
        value: "3",
        label: "All Basic Runs",
        requireClear: false,
        requireAllClear: false,
      },
      {
        value: "-1",
        label: "Extra Stage",
        requireClear: true,
        requireAllClear: false,
      },
      {
        value: "-2",
        label: "Extra Event",
        requireClear: true,
        requireAllClear: true,
      },
    ],
    /**
     * Ledger kinds in display order, grouped by checkbox section.
     * The order is the `srLedger` filter bitmask: add new kinds at the end.
     * The "overall" summary row is not a kind; `createState` adds it last.
     */
    DATA_TYPES: [
      [
        "sortie",
        "pvp",
        "exped",
        "quest",
        "akashi",
        "nosaki",
        "regen",
        "useitem",
      ],
      [
        "crship",
        "critem",
        "dsship",
        "dsitem",
        "remodel",
        "rmditem",
        "lbas",
      ],
    ],
    /** Per-kind rating multiplier, indexed like the flattened DATA_TYPES. */
    DATA_SCALE: [
      1.0,
      4.0,
      2.5,
      2.0,
      2.5,
      25.0,
      3.0,
      1.0,
      2.0,
      4.0,
      4.0,
      4.0,
      2.0,
      1.0,
    ],
  };
})();
