(() => {
  "use strict";
  /* global KC3Strategy2 */

  const parseNewsfeed = () => {
    try {
      return JSON.parse(localStorage.playerNewsFeed || "{}");
    } catch (e) {
      console.warn("Parsing newsfeed exception", e);
      return {};
    }
  };

  KC3Strategy2.components.Newsfeed = KC3Strategy2.loadComponent(
    "components/newsfeed/newsfeed.html",
    {
      data: () => ({
        newsfeed: parseNewsfeed(),
        showRawNewsfeed: false,
      }),
      computed: {
        hasNewsfeed() {
          return !!(this.newsfeed && this.newsfeed.time);
        },
        feedItems() {
          const isRaw = this.showRawNewsfeed || ConfigManager.language === "jp";
          const logs = (this.newsfeed.log || []).slice(0, 6);
          return logs.map((log, index) => ({
            index,
            // We are using the same timestamp for making it look like a proper log,
            // as for now there's no timestamp from KCSAPI, perhaps this is the best we can do.
            // See some discussions at https://github.com/KC3Kai/KC3Kai/issues/1782
            time: new Date(this.newsfeed.time).format("mm/dd HH:MM"),
            color: this.feedColor(log.api_type),
            text: this.feedText(log, isRaw),
          }));
        },
      },
      methods: {
        feedColor(apiType) {
          switch (apiType) {
          case "1":
            return "#ffcc00";
          case "2":
            return "#996600";
          case "3":
            return "#ace";
          case "5":
            return "#98e75f";
          case "7":
          case "8":
            return "#d75048";
          case "11":
            return "#9999ff";
          default:
            return "#ccc";
          }
        },
        feedText(log, isRaw) {
          switch (log.api_type) {
          case "1":
            return isRaw ? log.api_message : KC3Meta.term("NewsfeedRepair");
          case "2":
            return isRaw ? log.api_message : KC3Meta.term("NewsfeedConstrct");
          case "3": {
            const fleetName = log.api_message.substring(0, log.api_message.indexOf("が")) || "艦隊";
            return isRaw ? log.api_message : KC3Meta.term("NewsfeedExped").format(fleetName);
          }
          case "5": {
            const opponent = log.api_message.substring(0, log.api_message.indexOf("さんとの"));
            if (log.api_message.indexOf("勝利") > -1) {
              return isRaw ? log.api_message : KC3Meta.term("NewsfeedPvPWin").format(opponent);
            }
            if (log.api_message.indexOf("敗北") > -1) {
              return isRaw ? log.api_message : KC3Meta.term("NewsfeedPvPLose").format(opponent);
            }
            return isRaw ? log.api_message : KC3Meta.term("NewsfeedUnknown").format(log.api_type, log.api_message);
          }
          case "7":
            return isRaw ? log.api_message : KC3Meta.term("NewsfeedUnlockMap");
          case "8":
            return isRaw ? log.api_message : KC3Meta.term("NewsfeedUnlockArea");
          case "11":
            return isRaw ? log.api_message : KC3Meta.term("NewsfeedUpdateLib");
          default:
            return isRaw ? log.api_message : KC3Meta.term("NewsfeedUnknown").format(log.api_type, log.api_message);
          }
        },
        toggleRaw() {
          this.showRawNewsfeed = !this.showRawNewsfeed;
        },
      },
    }
  );
})();
