(() => {
  "use strict";
  /* global KC3Strategy2, KC3Meta, KC3Ship, RemodelDb, WhoCallsTheFleetDb */

  const Constants = KC3Strategy2.mstshipConstants;

  /**
   * "Stats at Level" box of the ship library. Keeps its own level, so a slider step renders only this box,
   * not the whole mstship page (the ship list has more than a thousand rows).
   * The parent sets `:key="shipId"`: a new ship mounts a new box at the married level - 1.
   */
  KC3Strategy2.components.MstshipLevelStats = KC3Strategy2.loadComponent(
    "components/mstship-level-stats/mstship-level-stats.html",
    {
      components: {
        "bs-slider": KC3Strategy2.components.BsSlider,
      },
      props: ["shipId"],
      data: () => ({
        level: KC3Ship.getMarriedLevel() - 1,
      }),
      computed: {
        /** Level slider bounds, from the lowest remodel level to the max level. */
        levelRange() {
          const min = RemodelDb.lowestLevel(this.shipId);
          const married = KC3Ship.getMarriedLevel() - 1;
          const max = KC3Ship.getMaxLevel();
          return { min, max, ticks: [min, married, max] };
        },
        levelStats() {
          return Constants.LEVEL_STATS.map((stat) => {
            const value = WhoCallsTheFleetDb.estimateStat(
              WhoCallsTheFleetDb.getStatBound(this.shipId, stat.key), this.level
            );
            return {
              key: stat.key,
              icon: KC3Meta.statIcon(stat.icon),
              title: KC3Meta.term(stat.term),
              text: value === false ? "???" : String(value),
            };
          });
        },
      },
    }
  );
})();
