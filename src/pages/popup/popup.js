(() => {
  "use strict";
  /* global Vue, KC3PopupStatus */

  ConfigManager.load();
  KC3Meta.init("../../data/");
  KC3Translation.execute();

  /** Installed extension version. */
  const myVersion = chrome.runtime.getManifest().version;

  /**
   * Menu entries; each opens its page in one named tab.
   * Strategy Room does not go through the background `strategyRoomPage` message,
   * to allow multiple Strategy Room tabs.
   */
  const MENU = [
    {
      icon: "../../assets/img/ui/menu/kancolle.png",
      name: "MenuKancolleName",
      desc: "MenuKancolleDesc",
      url: "../game/direct.html",
      target: "kc3kai_game",
    },
    {
      icon: "../../assets/img/ui/menu/strategy.png",
      name: "MenuStrategyName",
      desc: "MenuStrategyDesc",
      url: "../strategy/strategy.html",
      target: "kc3kai_strategy",
    },
    {
      icon: "../../assets/img/ui/menu/strategy.png",
      name: "MenuStrategyName",
      suffix: " NEXT",
      desc: "MenuStrategyDesc",
      url: "../strategy2/strategy2.html",
      target: "kc3kai_strategy2",
    },
    {
      icon: "../../assets/img/ui/menu/settings.png",
      name: "SettingsTitle",
      desc: "MenuSettingsDesc",
      url: "../settings/settings.html",
      target: "kc3kai_settings",
    },
    {
      icon: "../../assets/img/logo/64.png",
      name: "AboutTitle",
      desc: "MenuAboutDesc",
      url: "../about/about.html",
      target: "kc3kai_about",
    },
  ];

  /**
   * Format seconds as a time span.
   * @param {number} seconds
   * @param {boolean} [showDays] - prefix the number of days
   * @returns {string} "HH:MM:SS", or "+D HH:MM:SS" with days
   */
  const timeSpan = (seconds, showDays) => String(seconds).toHHMMSS(showDays);

  const app = {
    data() {
      const pending = localStorage.updateAvailable;
      return {
        menu: MENU,
        myVersion,
        /** Version of an update Chrome has ready, see `onUpdateAvailable`. */
        pendingVersion: pending !== undefined && pending !== myVersion ? pending : null,
        /** Game client version from the last game start. */
        gameVersion: localStorage.gameVersion || KC3Meta.term("Unknown"),
        /** Current time in ms, ticks every second for the countdowns. */
        now: Date.now(),
        /** Update file from GitHub, null until it loads. */
        updateFile: null,
      };
    },

    computed: {
      /** @returns {{quest: number, pvp: number}} seconds to the next resets */
      resets() {
        return KC3PopupStatus.resets(this.now);
      },

      /** @returns {?Object} next extension release, null before the update file loads */
      release() {
        return this.updateFile && KC3PopupStatus.nextRelease(this.updateFile, myVersion, this.now);
      },

      /** @returns {?Object} next server maintenance, null before the update file loads */
      maintenance() {
        return this.updateFile && KC3PopupStatus.maintenance(this.updateFile, this.now);
      },

      /** @returns {string} next extension release */
      releaseText() {
        if (this.pendingVersion) {
          return `${this.pendingVersion} ${this.$t("UpdateAvailableNow")}`;
        }
        if (!this.release) {
          return "...";
        }
        const { state, version, seconds } = this.release;
        if (state === "latest") {
          return this.$t("MenuOnLatest");
        }
        if (state === "soon") {
          return `${version} ${this.$t("MenuScheduledSoon")}`;
        }
        if (state === "scheduled") {
          return `${version} in ${timeSpan(seconds)}`;
        }
        return `${version} ${this.$t("MenuScheduledNow")}`;
      },

      /** @returns {string} time to or left of the server maintenance */
      maintenanceText() {
        if (!this.maintenance) {
          return "...";
        }
        const { state, seconds } = this.maintenance;
        if (state === "unknown") {
          return this.$t("MenuTimeUnknown");
        }
        if (state === "done") {
          return this.$t("MaintenanceComplete");
        }
        return timeSpan(seconds, state === "before");
      },
    },

    mounted() {
      this.clockTimer = setInterval(() => {
        this.now = Date.now();
      }, 1000);

      KC3PopupStatus.fetchUpdateFile()
        .then((data) => {
          this.updateFile = data;
        })
        // ponytail: offline or GitHub down, the rows keep "..."
        .catch((error) => console.warn("Update file not loaded", error));
    },

    unmounted() {
      clearInterval(this.clockTimer);
    },

    methods: {
      /** Open a menu page in its own named tab. */
      open(item) {
        window.open(item.url, item.target);
      },

      /** @returns {string} time span text */
      timeSpan,
    },
  };

  fetch("popup.html")
    .then((response) => response.text())
    .then((template) => {
      const vueApp = Vue.createApp(Object.assign({ template }, app));
      vueApp.config.globalProperties.$t = (key) => KC3Meta.term(key);
      vueApp.mount("#app");
    });
})();
