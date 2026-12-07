(() => {
  "use strict";
  /* global KC3Strategy2 */

  KC3Strategy2.components.PlayerStats = KC3Strategy2.loadComponent(
    "components/player-stats/player-stats.html",
    {
      data: () => ({
        // Check for player statistics
        statistics: localStorage.getObject("statistics") || false,
        // Check for recent battle statistics
        battleCounts: localStorage.getObject("srBtlcnts") || { lastPortTime: 0 },
      }),
      computed: {
        stats() {
          const statistics = this.statistics || {};
          const defaults = {
            rate: 0,
            win: 0,
            lose: 0,
            success: 0,
            total: 0,
          };
          const group = (key) => Object.assign({}, defaults, statistics[key]);
          return {
            sortie: group("sortie"),
            pvp: group("pvp"),
            exped: group("exped"),
          };
        },
        rank: () => {
          const hq = PlayerManager.hq;
          return {
            previous: (hq.rankPtLastCount || 0).toLocaleString(undefined, {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            }),
            cutTime: hq.rankPtLastTimestamp
              ? new Date(hq.rankPtLastTimestamp).format("yyyy-mm-dd HH:MM:ss")
              : "?",
            cutoff: KC3Meta.formatNumber(hq.rankPtCutoff || 0),
            current: hq.getRankPoints().toLocaleString(undefined, {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            }),
          };
        },
        activity() {
          const bc = this.battleCounts;
          const battles = (battle, sortie) =>
            battle === undefined
              ? "?"
              : KC3Meta.term("ProfileBattlesDuringSorties").format(battle, sortie);
          return {
            monthBattles: battles(bc.lastMonthBattle, bc.lastMonthSortie),
            monthAverage: bc.lastMonthAvgBattle === undefined ? "?" : bc.lastMonthAvgBattle,
            twoDayBattles: battles(bc.last2DayBattle, bc.last2DaySortie),
            dayBattles: battles(bc.lastDayBattle, bc.lastDaySortie),
            twoDayWarning: bc.last2DayBattle > 300 && bc.last2DayBattle > bc.lastMonthAvgBattle * 3,
            dayWarning: bc.lastDayBattle > 200 && bc.lastDayBattle > bc.lastMonthAvgBattle * 2,
          };
        },
      },
      mounted() {
        this.refreshActivity();
      },
      methods: {
        /** Show health metric */
        refreshActivity() {
          const hq = PlayerManager.hq;
          if (hq.lastPortTime > (this.battleCounts.lastPortTime || 0) + 600) {
            const lastMonthSec = Math.floor(new Date().shiftDate(-30).getTime() / 1000);
            const last2DaySec = Math.floor(new Date().shiftHour(-48).getTime() / 1000);
            const lastDaySec = Math.floor(new Date().shiftHour(-24).getTime() / 1000);
            KC3Database.count_sortie_battle((sc, bc) => {
              this.battleCounts.lastDaySortie = sc;
              this.battleCounts.lastDayBattle = bc;
            }, lastDaySec)
              .then(() =>
                KC3Database.count_sortie_battle((sc, bc) => {
                  this.battleCounts.last2DaySortie = sc;
                  this.battleCounts.last2DayBattle = bc;
                }, last2DaySec)
              )
              .then(() =>
                KC3Database.count_sortie_battle((sc, bc) => {
                  this.battleCounts.lastMonthSortie = sc;
                  this.battleCounts.lastMonthBattle = bc;
                  this.battleCounts.lastMonthAvgBattle = Math.round(bc / 30);
                  this.battleCounts.lastPortTime = hq.lastPortTime;
                  localStorage.setObject("srBtlcnts", this.battleCounts);
                }, lastMonthSec)
              );
          }
        },
        /** Manual rank cut-off */
        manualCutOff() {
          PlayerManager.hq.load();
          PlayerManager.hq.rankCutOff();
          PlayerManager.hq.save();
          window.location.reload();
        },
      },
    }
  );
})();
