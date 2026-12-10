var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.managementConstants = (() => {
  "use strict";

  return {
    /** localStorage keys in the profile export. Other keys are cache data, rebuilt on game start. */
    PROFILE_KEYS: [
      // KC3 configurations
      "config",
      "expedConfig",
      "expedTab",
      "goalTemplates",
      "goals",
      "planes",
      "player",
      "savedFleets",
      "srExpcalc",
      "srExpedscorer",
      "srShiplist",
      "srGearList",
      "srShowcase",
      "srAkashiPriorities",
      "srJukebox",
      "srLedger",
      "srShipdrop",
      "srAkashi",
      // history/cached in-game data
      "fleets",
      "gears",
      "ships",
      "bases",
      "maps",
      "pictureBook",
      "quests",
    ],
    /** localStorage keys in the settings export. No settings in other keys, only `config` for now. */
    SETTINGS_KEYS: [
      "config",
    ],
    /** Private `config` fields, removed from the settings export. */
    PRIVATE_CONFIG_KEYS: [
      "PushAlerts_enabled",
      "PushAlerts_key",
      "DBSubmission_key",
      "pan_pvp_friends",
      "info_salt",
      "info_troll",
      "salt_list",
      "wish_list",
      "lock_list",
      "lock_prep",
    ],
  };
})();
