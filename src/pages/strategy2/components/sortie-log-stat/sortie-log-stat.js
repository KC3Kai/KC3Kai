(() => {
  "use strict";
  /* global KC3Strategy2 */

  const Constants = KC3Strategy2.sortieLogConstants;
  const Utils = KC3Strategy2.sortieLogUtils;

  KC3Strategy2.components.SortieLogStat = KC3Strategy2.loadComponent(
    "components/sortie-log-stat/sortie-log-stat.html",
    {
      props: {
        sortie: { type: Object, required: true },
        mapInfo: { type: Object, required: true },
      },
      computed: {
        stat() {
          const mapStat = this.mapInfo.stat;
          if (!mapStat) {
            return null;
          }
          const sortieId = this.sortie.id;
          const stateKey = Utils.bossStateKey(mapStat, sortieId);
          const hpdat = (mapStat.onBoss && mapStat.onBoss.hpdat) || {};
          const hp = hpdat[sortieId] || [];
          let subText = "";
          let subTitle = "";
          if (this.sortie.eventmap) {
            const eventmap = this.sortie.eventmap;
            const prehp = eventmap.api_now_maphp || 0;
            const tothp = eventmap.api_max_maphp || 0;
            if (eventmap.api_gauge_type === 3 && eventmap.api_sub_value) {
              const delta = eventmap.api_sub_value;
              subText = `TP -${delta}`;
              subTitle = `${prehp - delta} (/${tothp}) = ${prehp} - ${delta}`;
            } else if (eventmap.api_dmg_maphp) {
              const delta = eventmap.api_dmg_maphp;
              const bosshp = eventmap.api_bosshp;
              subText = `-${delta}`;
              subTitle = `${prehp - delta} (/${tothp}) = ${prehp} - ${delta} (/${Object.nullishTo(bosshp, "?")})`;
            }
          }
          const hasHp = Array.isArray(hp) && hp.length > 1;
          return {
            nowHp: hasHp ? hp[0] : "???",
            maxHp: hasHp ? hp[1] : "???",
            subText,
            subTitle,
            clearVisible: mapStat.onClear === sortieId,
            errorVisible: (mapStat.onError || []).indexOf(sortieId) >= 0,
            finalIcon: `/assets/img/ui/estat_boss${stateKey || "fresh"}.png`,
            finalTitle: Constants.BOSS_STATES[stateKey || "faild"],
            finalOpacity: 1 / (1 + (stateKey ? 0 : 1)),
          };
        },
      },
    }
  );
})();
