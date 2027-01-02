/* global KC3PanelApp */

(() => {
  "use strict";

  const { store, tooltips } = KC3PanelApp;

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
    const homePortRow = [KC3Meta.term("PanelLastHomePort"), timeText(hq.lastPortTime * 1000)];
    const resetRows = [
      ["MenuPvPReset", remaining.pvp],
      ["MenuQuestReset", remaining.quest],
      ["MenuQuarterlyReset", remaining.quarterly],
      ["MenuMonthlyExpedReset", remaining.exped],
    ].map(([term, time]) => [KC3Meta.term(term), time]);

    return {
      hasPoints: ConfigManager.rankPtsMode === 2,
      // Old saved data has no ID
      rank: hq.rankId ? KC3Meta.rank(hq.rankId) : String(hq.rank),
      rankTitle: [
        friendFleetTip(),
        tooltips.tableHtml([
          homePortRow,
          ...resetRows,
        ]),
      ].compact().join("\n"),
      points: hq.getRankPoints()
        .toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
        + KC3Meta.term("HQRankPoints"),
      pointsTitle: [
        KC3Meta.term("HQRankPointsTip").format(timeText(hq.rankPtLastTimestamp)) + "\n",
        friendFleetTip(),
        tooltips.tableHtml([
          homePortRow,
          [KC3Meta.term("MenuRankPtsCutoff"), remaining.rank],
          ...resetRows,
        ]),
      ].compact().join("\n"),
    };
  };

  /**
   * Tooltip of the HQ exp: the value of each display mode.
   * @returns {string}
   */
  const expTip = () => [
    KC3Meta.term("SettingsHQExpDetail"),
    tooltips.tableHtml([1, 2, 3].map((mode) => [
      KC3Meta.term("HQExpAbbrev" + mode),
      KC3Meta.formatNumber(PlayerManager.hq.exp[mode]),
    ])),
  ].join("\n");

  /**
   * HQ exp in the selected display mode, from the settings.
   * @returns {{expLabel: string, expGain: (string|number), expText: string, expTitle: string}}
   */
  const expView = () => {
    const hq = PlayerManager.hq;
    const levelMax = Math.max(...Object.keys(KC3Meta._exp).map(Number));
    const mode = hq.level >= levelMax ? 3 : ConfigManager.hqExpDetail;
    return {
      expLabel: KC3Meta.term("HQExpAbbrev" + mode),
      expGain: store.hq.expGain === "" ? "" : KC3SortieManager.hqExpGained,
      expText: String(KC3Meta.formatNumber(hq.exp[mode])),
      expTitle: expTip(),
    };
  };

  KC3PanelApp.handlers.HQ = () => {
    tooltips.close(".module.admiral");
    const hq = PlayerManager.hq;
    store.hq = Object.assign({}, store.hq, {
      name: hq.name,
      comment: hq.desc,
      level: hq.level,
      expRatio: hq.exp[0],
    }, rankView(), expView());
  };
})();
