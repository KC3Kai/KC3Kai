(() => {
  "use strict";
  /* global KC3Strategy2 */

  // [code, master key, rank order, title term, fixed icon (else KC3Meta.statIcon), mono icon]
  const STAT_LIST = [
    ["hp", "taik", "asc", "ShipHp", null, true],
    ["fp", "houg", "asc", "ShipFire", null, true],
    ["tp", "raig", "asc", "ShipTorpedo", null, true],
    ["aa", "tyku", "asc", "ShipAntiAir", null, true],
    ["ar", "souk", "asc", "ShipArmor", null, true],
    ["as", "db_asw", "asc", "ShipAsw", null, true],
    ["ev", "db_evasion", "asc", "ShipEvasion", null, true],
    ["ls", "db_los", "asc", "ShipLos", null, true],
    ["lk", "luck", "asc", "ShipLuck", null, true],
    ["ys", "yasen", "asc", "ShipYasenFp", "../../assets/img/stats/yasen.png", true],
    ["ac", "carry", "asc", "ShipCarry", null, true],
    ["sp", "soku", "asc", "ShipSpeed", null, true],
    ["rn", "leng", "asc", "ShipLength", null, true],
    ["am", "bull_max", "desc", "ShipAmmo", "../../assets/img/client/ammo.png", false],
    ["fl", "fuel_max", "desc", "ShipFuel", "../../assets/img/client/fuel.png", false],
    ["sl", "slot_num", "asc", "ShipBaseSlot", "../../assets/img/client/gear.png", true],
    ["lv", "afterlv", "desc", "ShipRemodelLevel", "../../assets/img/stats/lv.png", true],
  ];
  const BAR_MAX_WIDTH = 450;

  // #region STATS

  /** Raw stat of master ship. */
  const getStat = (masterShip, stat) => {
    if (stat[1].startsWith("db_")) {
      const statFromDb = WhoCallsTheFleetDb.getShipStat(masterShip.api_id);
      const realName = stat[1].slice(3) + "_max";
      return statFromDb[realName] == -1 ? 0 : statFromDb[realName] || 0;
    } else if (stat[0] == "ac") {
      const carry = KC3Ship.getCarrySlots(masterShip.api_id);
      return carry > 0 ? carry : 0;
    } else if (stat[0] == "ys") {
      return masterShip.api_houg[1] + masterShip.api_raig[1];
    } else if (stat[0] == "lk") {
      return masterShip.api_luck[0];
    } else if (["sp", "rn", "fl", "am", "sl", "lv"].indexOf(stat[0]) > -1) {
      return masterShip["api_" + stat[1]];
    }
    return masterShip["api_" + stat[1]][1];
  };

  /** Highest stats of the compared ships; `desc` stats keep [lowest, highest]. */
  const calculateHighestStats = (shipIds) => {
    const highestStats = {};
    shipIds.forEach((mstId) => {
      const masterShip = KC3Master.ship(mstId);
      STAT_LIST.forEach((stat) => {
        const myStat = getStat(masterShip, stat);
        if (typeof highestStats[stat[0]] === "undefined") {
          // If stat not yet recorded in rankings
          highestStats[stat[0]] = stat[2] == "asc" ? myStat : [myStat, myStat];
        } else if (stat[2] == "asc") {
          // Compare with highest stat recorded
          if (myStat > highestStats[stat[0]]) highestStats[stat[0]] = myStat;
        } else {
          if (myStat < highestStats[stat[0]][0]) highestStats[stat[0]][0] = myStat;
          if (myStat > highestStats[stat[0]][1]) highestStats[stat[0]][1] = myStat;
        }
      });
    });
    return highestStats;
  };

  // #endregion

  KC3Strategy2.components.Compare = KC3Strategy2.loadComponent(
    "components/compare/compare.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
      },
      data: () => ({
        ships: [],
        // null: not typed yet, the classic tab shows all ships until the first search
        searchVal: null,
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
        /** Regular ships for the suggest list, built once. */
        allShips() {
          const result = [];
          for (const shipData of Object.values(KC3Master.all_ships())) {
            if (KC3Master.isNotRegularShip(shipData.api_id)) break;
            result.push({
              id: shipData.api_id,
              icon: KC3Meta.shipIcon(shipData.api_id),
              name: KC3Meta.shipNameById(shipData.api_id),
              jpName: shipData.api_name || "",
              yomi: shipData.api_yomi || "",
              romaji: wanakana.toRomaji(shipData.api_yomi),
            });
          }
          return result;
        },
        suggestions() {
          if (this.searchVal === "") return [];
          const searchVal = this.searchVal || "";
          return this.allShips.filter((ship) => !this.ships.includes(ship.id)
            && [ship.name, ship.romaji, ship.jpName, ship.yomi].some((v, i) => (
              i > 1 ? v.includes(searchVal) : v.toLowerCase().includes(searchVal.toLowerCase())
            )));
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
              barWidth = BAR_MAX_WIDTH * percent;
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
        addShip(shipId) {
          this.ships.push(shipId);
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
