var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.shipdropConstants = (() => {
  "use strict";

  return {
    /** localStorage key of the saved world, map, rank and difficulty. */
    SETTINGS_KEY: "srShipdrop",
    /** Battle ranks of the drop table. */
    RANK_NAMES: [
      "SS",
      "S",
      "A",
      "B",
    ],
    /** Rank picker options. SS follows S. */
    RANK_OPTIONS: [
      "SAB",
      "SA",
      "S",
      "A",
      "B",
    ],
    /** Saved rank bitmask (S = 1, A = 2, B = 4) of each RANK_OPTIONS entry. */
    RANK_MASKS: [
      7,
      3,
      1,
      2,
      4,
    ],
    /**
     * Difficulty picker options, in display order. Names from `constants.DIFFICULTIES`;
     * the saved `diff` bit is the name's position there (casual 1 .. hard 8).
     */
    DIFF_OPTIONS: [
      "hard",
      "normal",
      "easy",
      "casual",
    ],
    /** Fake stype ID 100 represents useitem (mainly food). */
    USEITEM_STYPE: 100,
  };
})();
