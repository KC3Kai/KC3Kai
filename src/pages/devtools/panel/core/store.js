/* global Vue, KC3PanelApp */

/**
 * All that the panel shows. The handlers write plain values here, the components only read.
 * It never holds a manager or a game object, so a theme change cannot touch the game data.
 *
 * The store is shallow for speed: Vue sees only a new value of a key. So a handler must
 * replace the full value of a key (`store.hq = {...}`), and never change a part of it.
 */
KC3PanelApp.store = Vue.shallowReactive({
  // #region PAGE

  /** Active theme id, see `KC3PanelApp.themes`; empty until the first CSS file is ready */
  theme: "",
  /** Theme colors as CSS variables */
  styleVars: {},
  /** Display settings, see `KC3PanelApp.themes.applyAppearance` */
  options: {},
  /** False until the game starts: the panel shows the waiting logo */
  isRunning: false,
  /** Goes up after a language change, so the texts of `$t` render again */
  languageTick: 0,
  /** "horizontal" or "vertical" (800 px and wider); the user of Moonlight can also select "compact" and "tall" */
  layout: "horizontal",

  // #endregion PAGE

  // #region SELECTION

  /** 1 to 4, 5 = combined fleet, 6 = land bases */
  selectedFleet: 1,
  /** Activity tab: "basic", "battle", "quest", "expeditionPlanner" or "activity" */
  tab: "basic",
  /** Quest filter number of the quest list, 0 = all */
  questFilter: 0,
  /** Exp, fuel and ammo bars of the short ship boxes */
  hasShipBars: true,

  // #endregion SELECTION

  // #region MODULES

  hq: {
    name: "",
    comment: "",
    level: 0,
    expRatio: 0,
    expLabel: "",
    expGain: "",
    expText: "",
    expTitle: "",
    rank: "",
    rankTitle: "",
    points: "",
    pointsTitle: "",
    /** The rank box shows the points */
    hasPoints: false,
  },
  consumables: {},
  slots: {
    ships: {},
    gears: {},
  },
  timers: {
    expeds: [],
    repairs: [],
    builds: [],
  },
  quests: [],
  questList: [],
  fleetButtons: [1, 2, 3, 4].map((number) => ({ number })),
  combinedType: 0,
  lbasButton: {},
  summary: {},
  status: null,
  /** Time until the morale is good again; changes each second */
  moraleText: "",
  repairTimers: {
    docking: {},
    akashi: {},
  },
  sparkleTimer: null,
  fleet: {
    /** Number of the fleet in `main`, 1 to 4; 0 before the first data. A change makes new ship boxes, which do not slide */
    id: 0,
    isCombined: false,
    main: [],
    escort: [],
    /** Rows of the longest move in the last change of each fleet, for the slide time */
    moveRowsMain: 1,
    moveRowsEscort: 1,
  },
  /** Akashi repair progress by ship roster id */
  repairs: {},
  bases: [],

  // #endregion MODULES

  // #region ACTIVITY

  sortie: {
    isActive: false,
    nodes: [],
    gauge: {},
  },
  /** Data of the current node, see `KC3PanelApp.battleView.empty` */
  battle: {},
  /** The shown past view `{ index, isAirRaid }`, or null for the current node, see `KC3PanelApp.battleHistory` */
  battleSelection: null,
  encounters: [],
  planner: null,
  /** The box of the "activity" tab: `{ id, kind, view }`, see `KC3PanelApp.activity.showResult` */
  result: null,
  /** Battles left to the leveling goal by ship roster id, after a battle result */
  goalNotices: {},

  // #endregion ACTIVITY

  // #region MESSAGES

  errorModal: null,
  messageModal: null,
  notice: null,
  isTaihaAlert: false,
  /** The state behind the alert, also if the settings hide the border */
  isAlertActive: false,
  isMuted: false,
  isTakingScreenshot: false,

  // #endregion MESSAGES

  // #region MOONLIGHT

  /** Page of the top left box */
  rotation: 1,
  /** Page of the second box */
  rotation2: 4,
  isQuestExtended: false,
  /** Shown state by consumable group */
  consumableGroups: [],
  /** See `KC3PanelApp.moonStats` */
  moonStats: [],

  // #endregion MOONLIGHT
});

/**
 * Keep the old value if the new one is equal, so Vue does not render its components again.
 * Only for plain values, without functions.
 * @param {*} before - value in the store
 * @param {*} after - new value
 * @returns {*}
 */
KC3PanelApp.keepEqual = (before, after) =>
  (JSON.stringify(before) === JSON.stringify(after) ? before : after);

/**
 * `keepEqual` for each item of a list.
 * @param {Object[]} before - list in the store
 * @param {Object[]} after - new list
 * @param {string} [key] - key that finds the same item; without it the position is used
 * @returns {Object[]}
 */
KC3PanelApp.keepEqualItems = (before, after, key) => after.map((item, index) =>
  KC3PanelApp.keepEqual(key ? before.find((old) => old[key] === item[key]) : before[index], item));
