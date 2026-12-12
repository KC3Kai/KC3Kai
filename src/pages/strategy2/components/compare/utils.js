var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.compareUtils = (() => {
  "use strict";
  /* global KC3Master, KC3Ship, WhoCallsTheFleetDb */

  const Constants = KC3Strategy2.compareConstants;

  // #region COMMON

  /** Raw stat of master ship. */
  const getStat = (masterShip, stat) => {
    if (stat[1].startsWith("db_")) {
      const statFromDb = WhoCallsTheFleetDb.getShipStat(masterShip.api_id);
      const realName = stat[1].slice(3) + "_max";
      return statFromDb[realName] == -1 ? 0 : statFromDb[realName] || 0;
    }
    if (stat[0] == "ac") {
      const carry = KC3Ship.getCarrySlots(masterShip.api_id);
      return carry > 0 ? carry : 0;
    }
    if (stat[0] == "ys") {
      return masterShip.api_houg[1] + masterShip.api_raig[1];
    }
    if (stat[0] == "lk") {
      return masterShip.api_luck[0];
    }
    if (["sp", "rn", "fl", "am", "sl", "lv"].indexOf(stat[0]) > -1) {
      return masterShip["api_" + stat[1]];
    }
    return masterShip["api_" + stat[1]][1];
  };

  // #endregion

  // #region STATS

  /** Highest stats of the compared ships; `desc` stats keep [lowest, highest]. */
  const calculateHighestStats = (shipIds) => {
    const highestStats = {};
    shipIds.forEach((mstId) => {
      const masterShip = KC3Master.ship(mstId);
      Constants.STAT_LIST.forEach((stat) => {
        const myStat = getStat(masterShip, stat);
        if (typeof highestStats[stat[0]] === "undefined") {
          // If stat not yet recorded in rankings
          highestStats[stat[0]] = stat[2] == "asc" ? myStat : [myStat, myStat];
          return;
        }
        if (stat[2] == "asc") {
          // Compare with highest stat recorded
          if (myStat > highestStats[stat[0]]) highestStats[stat[0]] = myStat;
          return;
        }
        if (myStat < highestStats[stat[0]][0]) highestStats[stat[0]][0] = myStat;
        if (myStat > highestStats[stat[0]][1]) highestStats[stat[0]][1] = myStat;
      });
    });
    return highestStats;
  };

  // #endregion

  return {
    getStat,

    calculateHighestStats,
  };
})();
