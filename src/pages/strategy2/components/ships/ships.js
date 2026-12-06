(() => {
  "use strict";
  /* global KC3Strategy2 */

  KC3Strategy2.components.Ships = KC3Strategy2.loadComponent(
    "components/ships/ships.html",
    {
      components: {
        "ship-list": KC3Strategy2.components.ShipList,
      },
      props: {
        columns: { type: Object, required: true },
        filterLayout: { type: Array, required: true },
      },
      data() {
        let settings = {};
        try {
          settings = JSON.parse(localStorage.srShiplist || "{}");
        } catch (e) {
          settings = {};
        }
        return {
          helpVisible: false,
          statsVisible: false,
          settings,
        };
      },
      methods: {
        toggleHelp() {
          this.helpVisible = !this.helpVisible;
        },
        toggleStats() {
          this.statsVisible = !this.statsVisible;
        },
        saveSettings(settings) {
          localStorage.srShiplist = JSON.stringify(settings);
        },
        resetAll() {
          this.$refs.list.resetAll();
        },
        statsOf(ships) {
          const count = ships.length;
          const sumLevel = ships.reduce((sum, ship) => sum + ship.level, 0);
          const sumExp = ships.reduce((sum, ship) => sum + ship.exp[0], 0);
          const localeOptions = {
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
          };
          return {
            sumLevel: sumLevel.toLocaleString(),
            avgLevel: count ? (sumLevel / count).toLocaleString(undefined, localeOptions) : 0,
            sumExp: sumExp.toLocaleString(),
            avgExp: count ? (sumExp / count).toLocaleString(undefined, localeOptions) : 0,
          };
        },
        exportKancepts(ships) {
          const listed = ships
            .filter((ship) => ship.locked)
            .map((ship) => (ship.level > 99 ? "r" : "") + ship.bid);
          window.open(`https://javran.github.io/kancepts/?sl=${listed.join(",")}`);
        },
        /**
         * Instead of kanmusu list, guided to showcase page for exporting to aircalc.
         * kancolle-calc.net has been discontinued since May 2026.
         */
        openShowcase() {
          window.open("../strategy/strategy.html#showcase", "_blank");
        },
      },
    }
  );
})();
