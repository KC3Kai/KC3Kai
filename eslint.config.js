"use strict";

const js = require("@eslint/js");

/**
 * Names that the scripts can use without a declaration.
 * @type {Object<string, string>}
 */
const globals = {
  $: "writable",
  QUnit: "writable",
  jQuery: "writable",

  Audio: "writable",
  Blob: "writable",
  Canvas: "writable",
  Element: "writable",
  Event: "writable",
  FileReader: "writable",
  FormData: "writable",
  HTMLCanvasElement: "writable",
  Image: "writable",
  Promise: "writable",
  Range: "writable",
  ResizeObserver: "writable",
  Storage: "writable",
  URL: "writable",
  URLSearchParams: "writable",
  Worker: "writable",
  XMLHttpRequest: "writable",
  alert: "writable",
  clearInterval: "writable",
  clearTimeout: "writable",
  confirm: "writable",
  console: "writable",
  crypto: "writable",
  document: "writable",
  fetch: "writable",
  importScripts: "writable",
  localStorage: "writable",
  navigator: "writable",
  onmessage: "writable",
  postMessage: "writable",
  prompt: "writable",
  requestAnimationFrame: "writable",
  self: "writable",
  setInterval: "writable",
  setTimeout: "writable",
  window: "writable",

  chrome: "writable",

  Bottleneck: "writable",
  Chart: "writable",
  Dexie: "writable",
  JSZip: "writable",
  PS: "writable",
  _gaq: "writable",
  bowser: "writable",
  dateFormat: "writable",
  saveAs: "writable",
  steg: "writable",
  wanakana: "writable",

  KC3Calc: "writable",
  KC3GearManager: "writable",
  KC3QuestManager: "writable",
  KC3QueueManager: "writable",
  KC3ShipManager: "writable",
  KC3SortieManager: "writable",
  KC3TimerManager: "writable",

  KC3AkashiRepair: "writable",
  KC3Fleet: "writable",
  KC3GameTab: "writable",
  KC3Gear: "writable",
  KC3GearBonus: "writable",
  KC3LandBase: "writable",
  KC3Node: "writable",
  KC3NosakiSparkle: "writable",
  KC3Player: "writable",
  KC3Quest: "writable",
  KC3Request: "writable",
  KC3Server: "writable",
  KC3Ship: "writable",
  KC3StrategyTab: "writable",
  KC3Timer: "writable",

  KC3BattlePrediction: "writable",
  KC3Cache: "writable",
  KC3ChromeSync: "writable",
  KC3Dashboard: "writable",
  KC3DataBackup: "writable",
  KC3Database: "writable",
  KC3ImageBuilder: "writable",
  KC3ImageExport: "writable",
  KC3Log: "writable",
  KC3Master: "writable",
  KC3Meta: "writable",
  KC3Network: "writable",
  KC3Notification: "writable",
  KC3Panel: "writable",
  KC3QuestSync: "writable",
  KC3Service: "writable",
  KC3StrategyTabs: "writable",
  KC3Translation: "writable",

  KC3GameConfig: "writable",
  KC3Hotkeys: "writable",

  KC3MurasakiShipbox: "writable",
  KC3NatsuiroShipbox: "writable",
  KC3PlainShipbox: "writable",
  KC3ThemeUtils: "writable",

  KC3Graphable: "writable",
  KC3LodgerBuffer: "writable",
  KC3ShipFilterPanel: "writable",
  KC3ShipListGrid: "writable",
  KC3SortieLogs: "writable",
  KC3StrategyConfig: "writable",

  ConfigManager: "writable",
  GoalTemplateManager: "writable",
  PlayerManager: "writable",

  BrowserHelper: "writable",
  ExpeditionHelper: "writable",
  HoverMenu: "writable",
  StrategyRoomHelper: "writable",

  RemodelDb: "writable",
  WhoCallsTheFleetDb: "writable",

  KCRDBSubmission: "writable",
  OpenDBSubmission: "writable",
  PoiDBSubmission: "writable",
  TsunDBSubmission: "writable",

  RMsg: "writable",
  TMsg: "writable",

  AntiAir: "writable",
  DMMCustomizations: "writable",
  Expedition: "writable",
  KCScreenshot: "writable",
  Kcsapi: "writable",
  PictureBook: "writable",
  SettingsBox: "writable",
  ShowcaseEventList: "writable",
  ShowcaseExporter: "writable",

  activeSelf: "writable",
  activeTab: "writable",
  interactions: "writable",
};

/**
 * Recommended rules that the current code does not pass yet.
 * @type {Object<string, string>}
 */
const rulesOff = {
  "no-case-declarations": "off",
  "no-constant-binary-expression": "off",
  "no-constant-condition": "off",
  "no-control-regex": "off",
  "no-empty": "off",
  "no-extra-boolean-cast": "off",
  "no-irregular-whitespace": "off",
  "no-prototype-builtins": "off",
  "no-unexpected-multiline": "off",
  "no-unsafe-finally": "off",
  "no-unused-vars": "off",
  "no-useless-assignment": "off",
  "no-useless-catch": "off",
  "no-useless-escape": "off",
  "preserve-caught-error": "off",
};

module.exports = [
  {
    files: ["**/*.js"],
    languageOptions: {
      // ES2020 has `??` and `?.`
      ecmaVersion: 2020,
      sourceType: "script",
      globals,
    },
    linterOptions: {
      // Some files already have comments for rules that are off now
      reportUnusedDisableDirectives: "off",
    },
    rules: {
      ...js.configs.recommended.rules,
      ...rulesOff,
      "dot-notation": ["error", { allowPattern: "^default$" }],
      "no-array-constructor": "error",
      "no-caller": "error",
      "no-eval": "error",
      "no-fallthrough": ["error", { allowEmptyCase: true }],
      "no-implied-eval": "error",
      "no-iterator": "error",
      "no-loop-func": "error",
      "no-new-func": "error",
      "no-new-wrappers": "error",
      "no-proto": "error",
      "no-redeclare": ["error", { builtinGlobals: false }],
      "no-self-compare": "error",
      "no-unused-expressions": "error",
      "semi": "error",
    },
  },
  {
    // Tool chain files: they run in Node.js, not in the browser
    files: [
      "Gruntfile.js",
      "eslint.config.js",
    ],
    languageOptions: {
      // Adds `require` and `module`
      sourceType: "commonjs",
      globals: {
        process: "readonly",
      },
    },
  },
];
