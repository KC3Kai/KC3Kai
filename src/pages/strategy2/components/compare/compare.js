(() => {
  "use strict";
  /* global Vue, KC3Strategy2 */

  const Constants = KC3Strategy2.compareConstants;
  const STAT_LIST = Constants.STAT_LIST;
  const {
    getStat,
    calculateHighestStats,
  } = KC3Strategy2.compareUtils;

  KC3Strategy2.components.Compare = KC3Strategy2.loadComponent(
    "components/compare/compare.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
        "id-picker": KC3Strategy2.components.IdPicker,
      },
      data: () => ({
        ships: [],
        pickerOptionsMax: Constants.PICKER_OPTIONS_MAX,
        // null: full view, else index of STAT_LIST
        selectedStat: null,
      }),
      computed: {
        stats() {
          return STAT_LIST.map((stat, index) => ({
            index,
            code: stat[0],
            title: KC3Meta.term(stat[3]),
            icon: stat[4] || KC3Meta.statIcon(stat[0]),
            mono: stat[5],
          }));
        },
        /** Picker options of the regular ships, built once (non-reactive items). */
        allShips() {
          return Vue.markRaw(Object.keys(KC3Master.all_ships(false, false))
            .map(Number)
            .filter((shipId) => KC3Master.isRegularShip(shipId))
            .map(KC3Strategy2.utils.shipOption));
        },
        /** Ships not compared yet. */
        options() {
          return this.allShips.filter((option) => !this.ships.includes(option.id));
        },
        rows() {
          const highestStats = calculateHighestStats(this.ships);
          return this.ships.map((mstId) => {
            const masterShip = KC3Master.ship(mstId);
            const values = STAT_LIST.map((stat) => getStat(masterShip, stat));
            // Full view: cell background alpha by rank within the compared ships
            const alphas = STAT_LIST.map((stat, index) => {
              const myStat = values[index];
              if (stat[2] == "asc") {
                const bottom = Math.floor(highestStats[stat[0]] * 0.8);
                const myValue = Math.max(myStat - bottom, 0);
                return (myValue / (highestStats[stat[0]] - bottom)) || 0;
              }
              const myValue = myStat - highestStats[stat[0]][0];
              const range = highestStats[stat[0]][1] - highestStats[stat[0]][0];
              return 1 - ((myValue / range) || 0);
            });
            let barWidth = 0;
            if (this.selectedStat !== null) {
              const stat = STAT_LIST[this.selectedStat];
              const percent = stat[2] == "asc"
                ? (values[this.selectedStat] / highestStats[stat[0]]) || 0
                : (values[this.selectedStat] / highestStats[stat[0]][1]) || 0;
              barWidth = Constants.BAR_MAX_WIDTH * percent;
            }
            return {
              id: mstId,
              icon: KC3Meta.shipIcon(mstId),
              name: KC3Meta.shipNameById(mstId),
              values,
              alphas,
              barWidth,
            };
          });
        },
      },
      watch: {
        rows() {
          this.$nextTick(() => this.applyStatColors());
        },
      },
      methods: {
        /** Picker pick; the picker stays empty for the next ship. */
        addShip(shipId) {
          if (shipId) this.ships.push(shipId);
        },
        removeShip(shipId) {
          this.ships.splice(this.ships.indexOf(shipId), 1);
        },
        openShip(shipId) {
          KC3Strategy2.utils.gotoPage("mstship", { id: shipId });
        },
        /**
         * Full view cells keep the theme background color with the rank alpha;
         * the color comes from the theme CSS, so it is read from the cell.
         */
        applyStatColors() {
          $(this.$el).find(".compare_ship_stat[data-alpha]").each(function () {
            const alpha = Number(this.dataset.alpha);
            this.style.background = "";
            if (!alpha) {
              this.style.background = "transparent";
              return;
            }
            const oldBG = window.getComputedStyle(this).backgroundColor;
            const rgb = oldBG.match(/\d+(\.\d+)?/g) || [];
            this.style.background = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
          });
        },
      },
    }
  );
})();
