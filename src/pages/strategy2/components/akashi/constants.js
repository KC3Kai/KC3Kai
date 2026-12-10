var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.akashiConstants = (() => {
  "use strict";

  return {
    /** localStorage key of the recent picks: `{ helper_recent: [ids], gear_recent: [ids] }`. */
    SETTINGS_KEY: "srAkashi",
    /** Star lines of one improvement way: stars key, label, index in the `resource` array. */
    STAR_LINES: [
      ["0_5", "★+0~+5", 1],
      ["6_9", "★+6~+9", 2],
      ["max", "★max", 3],
    ],
    /** Options shown in the helper and gear pickers at most. */
    PICKER_OPTIONS_MAX: 10,
  };
})();
