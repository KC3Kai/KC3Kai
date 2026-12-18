(() => {
  "use strict";
  /* global Vue, markdown, KC3ReleaseFeed */
  _gaq.push(["_trackPageview"]);

  ConfigManager.load();
  KC3Meta.init("../../data/");
  KC3Translation.execute();

  /** Installed extension version. */
  const myVersion = chrome.runtime.getManifest().version;
  /** Last PR published to the Chrome Web Store (2026-09-01). */
  const LAST_WEBSTORE_PR = 3425;

  /**
   * Version of a pending extension update, set by the background `onUpdateAvailable`.
   * @returns {?string} null when no update is pending
   */
  const pendingUpdate = () => {
    const version = localStorage.updateAvailable;
    return version !== undefined && version !== myVersion ? version : null;
  };

  const app = {
    data() {
      return {
        /** "installed" or "updated", set by the background when it opens this page. */
        notice: window.location.hash.substring(1),
        updateAvailable: pendingUpdate(),
        loading: true,
        releases: [],
        error: null,
        cachedAt: null,
        selected: null,
        listUrl: KC3ReleaseFeed.listUrl,
      };
    },

    computed: {
      /** @returns {string} HTML of the selected release notes */
      selectedHtml() {
        return this.selected ? markdown.toHTML(this.selected.body) : "";
      },
    },

    mounted() {
      KC3ReleaseFeed.load(myVersion).then(({ releases, error, cachedAt }) => {
        this.loading = false;
        this.releases = releases;
        this.error = error;
        this.cachedAt = cachedAt;
        this.selected = releases.find((release) => release.installed) || null;
      });
    },

    methods: {
      /** Reload the extension to apply the pending update. */
      reloadExtension() {
        chrome.runtime.reload();
      },

      /** @returns {string} icon of where the release was published */
      releaseIcon(release) {
        if (!release.mergedAt) {
          return "../../assets/img/social/gh.png";
        }
        return release.number <= LAST_WEBSTORE_PR
          ? "../../assets/img/social/ws.png"
          : "../../assets/img/social/gz.png";
      },

      /** @returns {string} UTC merge time, or the in-development term */
      releaseDate(release) {
        return release.mergedAt
          ? new Date(release.mergedAt).format("UTC:yyyy-mm-dd HH:MM:ss Z")
          : this.$t("PageUpdateInDevelop");
      },

      /** @returns {string} local time of a cache timestamp */
      formatTime(time) {
        return new Date(time).format("yyyy-mm-dd HH:MM");
      },
    },
  };

  fetch("update.html")
    .then((response) => response.text())
    .then((template) => {
      const vueApp = Vue.createApp(Object.assign({ template }, app));
      vueApp.config.globalProperties.$t = (key) => KC3Meta.term(key);
      vueApp.mount("#app");
    });
})();
