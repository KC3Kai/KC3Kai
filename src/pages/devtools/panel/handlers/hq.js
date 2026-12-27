/* global KC3PanelApp */

(() => {
  "use strict";

  const store = KC3PanelApp.store;

  const timeText = (time) => (time ? new Date(time).format("mm-dd HH:MM:ss") : "?");

  /**
   * Friend fleet request settings of the player.
   * @returns {string} empty if the game did not send them
   */
  const friendFleetTip = () => {
    const settings = PlayerManager.friendlySettings;
    if (!Object.notEmpty(settings)) {
      return "";
    }
    return KC3Meta.term("PanelFriendFleetSettings").format(
      KC3Meta.term(settings.api_request_flag ? "PanelFfsRequestYes" : "PanelFfsRequestNo"),
      KC3Meta.term(settings.api_request_type ? "PanelFfsStrong" : "PanelFfsNormal")
    );
  };

  /**
   * The rank name and the rank points, with their tooltips.
   * @returns {Object}
   */
  const rankView = () => {
    const hq = PlayerManager.hq;
    const remaining = KC3Calc.remainingTimeUntilNextResets(undefined, hq.monthlyExpedResetTime * 1000);
    const homePortTip = "{0}: {1}".format(
      KC3Meta.term("PanelLastHomePort"), timeText(hq.lastPortTime * 1000)
    );
    const resetTip = [
      ["MenuPvPReset", remaining.pvp],
      ["MenuQuestReset", remaining.quest],
      ["MenuQuarterlyReset", remaining.quarterly],
      ["MenuMonthlyExpedReset", remaining.exped],
    ].map(([term, time]) => "{0}: {1}".format(KC3Meta.term(term), time)).join("\n");

    return {
      hasPoints: ConfigManager.rankPtsMode === 2,
      rank: String(hq.rank),
      rankTitle: [friendFleetTip(), homePortTip, resetTip].compact().join("\n"),
      points: hq.getRankPoints()
        .toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
        + KC3Meta.term("HQRankPoints"),
      pointsTitle: [
        KC3Meta.term("HQRankPointsTip").format(timeText(hq.rankPtLastTimestamp)) + "\n",
        friendFleetTip(),
        homePortTip,
        "{0}: {1}".format(KC3Meta.term("MenuRankPtsCutoff"), remaining.rank),
        resetTip,
      ].compact().join("\n"),
    };
  };

  /**
   * HQ exp in the selected display mode, from the settings.
   * @returns {{expLabel: string, expGain: (string|number), expText: string}}
   */
  const expView = () => {
    const hq = PlayerManager.hq;
    const levelMax = Math.max(...Object.keys(KC3Meta._exp).map(Number));
    const mode = hq.level >= levelMax ? 3 : ConfigManager.hqExpDetail;
    return {
      expLabel: KC3Meta.term("HQExpAbbrev" + mode),
      expGain: store.hq.expGain === "" ? "" : KC3SortieManager.hqExpGained,
      expText: String(KC3Meta.formatNumber(hq.exp[mode])),
    };
  };

  KC3PanelApp.handlers.HQ = () => {
    KC3PanelApp.tooltips.close(".module.admiral");
    const hq = PlayerManager.hq;
    store.hq = Object.assign({}, store.hq, {
      name: hq.name,
      comment: hq.desc,
      level: hq.level,
      expRatio: hq.exp[0],
    }, rankView(), expView());
  };
})();
