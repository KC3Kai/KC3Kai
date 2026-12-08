var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.jukeboxConstants = (() => {
  "use strict";

  return {
    SETTINGS_KEY: "srJukebox",
    DEFAULT_TYPE: "battle",
    TYPES: [
      { type: "port", label: "Port" },
      { type: "battle", label: "Battle" },
      { type: "map", label: "Map" },
    ],
    // Current known implementation of battle BGM IDs
    // see also `main.js#TaskInit.prototype._playBGM` for event battle bgm overrides
    MAX_BATTLE_ID: 282,
    MISSING_BATTLE_IDS: [
      24,
    ],
    /** Map BGM scenes: track getter and name suffix. */
    MAP_SCENES: [
      { name: "Overworld", id: (bgm) => bgm.api_moving_bgm },
      { name: "Day Battle", id: (bgm) => bgm.api_map_bgm[0] },
      { name: "Night Battle", id: (bgm) => bgm.api_map_bgm[1] },
      { name: "Day Boss", id: (bgm) => bgm.api_boss_bgm[0] },
      { name: "Night Boss", id: (bgm) => bgm.api_boss_bgm[1] },
    ],
  };
})();
