(() => {
  "use strict";

  /**
   * Config keys that have a default but no setting on the Settings page:
   * internal state, or set on other pages.
   */
  const INTERNAL_KEYS = [
    "version",
    "hqInfoPage",
    "rankPtsMode",
    "air_combined",
    "KC3DBSubmission_enabled",
    "salt_list",
    "wish_list",
    "lock_list",
    "lock_prep",
    "pan_layout",
    "pan_size",
    "pan_gear_holder",
    "pan_lbas_long_name",
    "pan_moon_consumables",
    "pan_moon_quest_extend",
    "RotationPage",
    "Rotation2Page",
    "dismissed_hints",
    "sr_show_new_shipstate",
    "sr_akashi_slock",
    "sr_locking_fscroll",
    "idbSaveLedgers",
    "forwardConsoleOutput",
    "settings_theme",
  ];

  /** Settings that have no default on purpose (hidden and deleted on profile import). */
  const NO_DEFAULT_KEYS = [
    "OpenDBSubmission_enabled",
  ];

  /**
   * Anchor of a section or heading, the same as on the old page.
   * @param {string} key - section or heading term key
   * @returns {string} for example "tsundbsubmission"
   */
  const anchorOf = (key) => key.replace(/^Settings/, "").toLowerCase();

  /**
   * Every setting of the page data, hidden included, in page order.
   * @param {Object[]} groups - settings.json
   * @returns {Object[]} setting objects
   */
  const allSettings = (groups) => groups.flatMap((group) => group.sections.flatMap(
    (section) => section.contents.filter((item) => !item.heading)
  ));

  window.KC3SettingsData = {
    INTERNAL_KEYS,
    NO_DEFAULT_KEYS,
    anchorOf,
    allSettings,
  };
})();
