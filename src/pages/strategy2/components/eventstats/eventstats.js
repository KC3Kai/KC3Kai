(() => {
  "use strict";
  /* global KC3Strategy2, KC3Meta, KC3Database, KC3BattlePrediction, PlayerManager */

  const Utils = KC3Strategy2.eventStatsUtils;

  const createStats = () => ({
    shipDamageDealt: {},
    taihaMagnets: {},
    dropList: {},
    shipKills: {},
    maxHit: {},
    lbConsumption: [],
    sortieConsumption: {},
    clearConsumption: {},
    lastDanceConsumption: {},
    lastHits: {},
    sortieCount: {},
    bossCount: {},
    clearCount: {},
    ldCount: {},
    kuso: {},
    dameconCount: 0,
    overallDamageDealt: 0,
  });

  KC3Strategy2.components.EventStats = KC3Strategy2.loadComponent(
    "components/eventstats/eventstats.html",
    {
      data: () => ({
        helpVisible: false,
        worlds: [],
        selectedWorld: 0,
        loading: false,
        message: "",
        statRows: [],
        costRows: [],
        overallDamageDealt: "0",
        dameconCount: "0",
        memorial: [],
      }),
      computed: {
        isEventWorld() {
          return KC3Meta.isEventWorld(this.selectedWorld);
        },
        showTables() {
          return this.isEventWorld && !this.loading && !this.message;
        },
      },
      mounted() {
        const maps = localStorage.getObject("maps") || {};
        this.worlds = Utils.buildWorldOptions(maps, KC3Meta.eventWorldTerm());
        const requested = Number(KC3Strategy2.utils.parseRoute().params.get("world")) || 0;
        this.selectedWorld = this.worlds.some((world) => world.id === requested)
          ? requested
          : (this.worlds[0] ? this.worlds[0].id : 0);
        this.syncRoute();
        this.loadEventStatistics();
      },
      beforeUnmount() {
        $(this.$el).find(".memorial .icon img").each(function () {
          if ($(this).tooltip("instance") !== undefined) {
            $(this).tooltip("destroy");
          }
        });
      },
      methods: {
        toggleHelp() {
          this.helpVisible = !this.helpVisible;
        },
        /** Keep the hash in the `#eventstats?world=NN` form. */
        syncRoute() {
          window.history.replaceState(
            null,
            "",
            KC3Strategy2.utils.hashRoute("eventstats", { world: this.selectedWorld })
          );
        },
        onWorldChange(event) {
          const value = Number(event.target.value);
          if (!value) {
            return;
          }
          this.selectedWorld = value;
          this.syncRoute();
          this.loadEventStatistics();
        },
        /** Query the selected event world and rebuild the statistics tables. */
        loadEventStatistics() {
          this.statRows = [];
          this.costRows = [];
          this.memorial = [];
          this.overallDamageDealt = "0";
          this.dameconCount = "0";
          this.message = "";
          if (!this.isEventWorld) {
            this.loading = false;
            return;
          }
          this.loading = true;

          const world = this.selectedWorld;
          const maps = localStorage.getObject("maps") || {};
          const hqId = PlayerManager.hq.id;
          const stats = createStats();
          const sortieMap = new Map();

          const errorHandler = (error) => {
            console.warn("Unexpected error on retrieving event data", world, error);
            this.loading = false;
            this.message = "Failed to retrieve event data due to unexpected error";
          };

          Promise.all([
            // Get LB consumption first
            KC3Database.con.navaloverall
              .where("type").equals("lbas" + world)
              .toArray()
              .then((rows) => {
                stats.lbConsumption = Utils.consumptionTotal(rows);
              }),
            // Get sorties
            KC3Database.con.sortie
              .where("world").equals(world)
              .and((sortie) => sortie.hq === hqId)
              .toArray()
              .then((sorties) => {
                sorties.forEach((sortie) => {
                  const mapnum = sortie.mapnum;
                  const diff = sortie.diff;
                  const mapname = `${world}${mapnum}`;
                  const mapdata = maps["m" + mapname];
                  const selectedDiff = mapdata && mapdata.difficulty;
                  const isDiffMatched = (selectedDiff === undefined) || (diff == selectedDiff);
                  let hpbar = false;
                  if (sortie.eventmap && sortie.eventmap.api_gauge_type == 2) {
                    hpbar = true;
                  }
                  if (!stats.sortieCount[mapnum]) stats.sortieCount[mapnum] = 0;
                  if (!stats.bossCount[mapnum]) stats.bossCount[mapnum] = 0;
                  if (!stats.clearCount[mapnum]) stats.clearCount[mapnum] = 0;
                  if (!stats.ldCount[mapnum]) stats.ldCount[mapnum] = 0;
                  let cleared = false;
                  let lastDance = false;
                  if (sortie.eventmap && sortie.eventmap.api_cleared) {
                    cleared = true;
                  }
                  if (!cleared && isDiffMatched) {
                    stats.clearCount[mapnum]++;
                    const gauges = Object.keys(KC3Meta.eventGauge(mapname));
                    if (sortie.eventmap
                      && sortie.eventmap.api_now_maphp <= mapdata.baseHp
                      && sortie.eventmap.api_gauge_num == gauges.length) {
                      lastDance = true;
                      stats.ldCount[mapnum]++;
                    }
                  }
                  stats.sortieCount[mapnum]++;
                  let isClearSortie = false;
                  if (!cleared && hpbar && mapdata && mapdata.stat) {
                    const killid = mapdata.stat.onClear;
                    if (killid == sortie.id) {
                      isClearSortie = true;
                    }
                  }

                  sortieMap.set(sortie.id, sortie);
                  sortie.__info = {
                    isDiffMatched,
                    cleared,
                    lastDance,
                    isClearSortie,
                  };
                });
                return Promise.all([
                  // Get battle data
                  KC3Database.con.battle
                    .where("sortie_id").anyOf(sorties.map((sortie) => sortie.id))
                    .each((battle) => {
                      const sortie = sortieMap.get(battle.sortie_id);
                      const mapnum = sortie.mapnum;
                      const isClearSortie = sortie.__info.isClearSortie;

                      // Settle droplist first
                      const drop = battle.drop;
                      stats.dropList[mapnum] = stats.dropList[mapnum] || {};
                      stats.dropList[mapnum][drop] = (stats.dropList[mapnum][drop] || 0) + 1;

                      if (battle.boss) {
                        stats.bossCount[mapnum]++;
                      }
                      // Battle API changed from Fall 2017 onwards, skip battle simulation
                      if (world < Utils.HANDLABLE_WORLD) {
                        return;
                      }

                      // Battle analysis
                      const checkForLastHit = battle.boss && isClearSortie;
                      const nodeData = Array.isArray(sortie.nodes)
                        && sortie.nodes.find((node) => node.id === battle.node);
                      if (!nodeData) {
                        return;
                      }
                      const nodeKind = nodeData.eventKind;
                      const time = nodeKind === 2 ? "night" : (nodeKind === 7 ? "night_to_day" : "day");
                      let battleData = time !== "night" ? battle.data : battle.yasen;
                      // missing battle data, F5?
                      if (!Object.notEmpty(battleData)) {
                        return;
                      }
                      const battleType = {
                        player: {
                          0: "single",
                          1: "ctf",
                          2: "stf",
                          3: "ctf",
                        }[sortie.combined],
                        enemy: !battleData.api_ship_ke_combined ? "single" : "combined",
                        time,
                      };

                      const resultDay = KC3BattlePrediction.analyzeBattle(battleData, {}, battleType);
                      const fleetSent = battleData.api_deck_id;
                      let ships = sortie["fleet" + fleetSent];
                      let maxHps = battleData.api_f_maxhps;
                      let initialHps = battleData.api_f_nowhps;
                      if (!maxHps) {
                        return;
                      }
                      const sortieKuso = stats.kuso[sortie.id] || [];
                      ships = checkShipLength(ships, maxHps, sortieKuso);
                      if (ships.length != maxHps.length) {
                        return;
                      }
                      ships = checkShipLength(ships, maxHps);
                      if (sortie.combined > 0) {
                        let fleet2 = sortie.fleet2;
                        const maxHps2 = battleData.api_f_maxhps_combined;
                        if (!maxHps2) {
                          return;
                        }
                        fleet2 = checkShipLength(fleet2, maxHps2, sortieKuso);
                        if (fleet2.length != maxHps2.length) {
                          return;
                        }
                        ships = ships.concat(fleet2);
                        maxHps = maxHps.concat(maxHps2);
                        initialHps = initialHps.concat(battleData.api_f_nowhps_combined);
                      }

                      let player = resultDay.fleets.playerMain.concat(resultDay.fleets.playerEscort);
                      let enemy = resultDay.fleets.enemyMain.concat(resultDay.fleets.enemyEscort);
                      player.forEach((ship, index) => {
                        stats.shipDamageDealt[ships[index].mst_id] = (stats.shipDamageDealt[ships[index].mst_id] || 0) + ship.damageDealt;
                      });
                      checkFleetAttacks(player, ships, checkForLastHit, mapnum);
                      if (Object.notEmpty(battle.yasen) && time === "day") {
                        battleType.time = "night";
                        if (battle.yasen.api_e_nowhps.length > 6) { // Old API entries
                          battle.yasen.api_e_nowhps = battle.yasen.api_e_nowhps.slice(0, 6);
                        }
                        const resultNight = KC3BattlePrediction.analyzeBattle(battle.yasen, {}, battleType);
                        player = resultNight.fleets.playerMain.concat(resultNight.fleets.playerEscort);
                        enemy = resultNight.fleets.enemyMain.concat(resultNight.fleets.enemyEscort);
                        player.forEach((ship, index) => {
                          stats.shipDamageDealt[ships[index].mst_id] = (stats.shipDamageDealt[ships[index].mst_id] || 0) + ship.damageDealt;
                        });
                        checkFleetAttacks(player, ships, checkForLastHit, mapnum);
                      }

                      // Assign taiha magnets, count used damecon, or assign sunk ships
                      const playerResultDay = resultDay.fleets.playerMain.concat(resultDay.fleets.playerEscort);
                      for (let shipIdx = 0; shipIdx < ships.length; shipIdx++) {
                        if (!ships[shipIdx]) continue;
                        const taihaHp = maxHps[shipIdx] / 4;
                        const resultHpDayOnly = playerResultDay[shipIdx].hp;
                        const resultHp = player[shipIdx].hp;

                        // Handle pre-boss taiha
                        if (resultHp < taihaHp && resultHp > 0 && initialHps[shipIdx] > taihaHp && !battle.boss) {
                          stats.taihaMagnets[ships[shipIdx].mst_id] = (stats.taihaMagnets[ships[shipIdx].mst_id] || 0) + 1;
                        }
                        // Handle sunk ships
                        if (resultHp <= 0 || resultHpDayOnly <= 0) {
                          if (ships[shipIdx].equip.some((id) => [
                            42,
                            43,
                          ].includes(id))) {
                            stats.dameconCount += 1;
                          } else {
                            if (!stats.kuso[sortie.id]) {
                              stats.kuso[sortie.id] = [];
                            }
                            stats.kuso[sortie.id].push(ships[shipIdx].mst_id);
                          }
                        }
                      }

                      // Calculate overall damage dealt, including airstrike and LBAS
                      const eMaxHps = !battleData.api_ship_ke_combined
                        ? battleData.api_e_maxhps
                        : battleData.api_e_maxhps.slice(0, 6).concat(battleData.api_e_maxhps_combined);
                      enemy.forEach((eship, index) => {
                        if (!isNaN(eMaxHps[index]) && !isNaN(eship.hp)) {
                          stats.overallDamageDealt += (eMaxHps[index] - eship.hp);
                        }
                      });
                    }),
                  // Get sortie consumption
                  KC3Database.con.navaloverall
                    .where("type").anyOf(sorties.map((sortie) => "sortie" + sortie.id))
                    .each((item) => {
                      const sortieId = Number(item.type.replace("sortie", ""));
                      const sortie = sortieMap.get(sortieId);
                      const mapnum = sortie.mapnum;
                      const isDiffMatched = sortie.__info.isDiffMatched;
                      const cleared = sortie.__info.cleared;
                      const lastDance = sortie.__info.lastDance;

                      const consumption = Utils.consumptionTotal([item]);
                      stats.sortieConsumption[mapnum] = stats.sortieConsumption[mapnum] || [];
                      stats.sortieConsumption[mapnum].push(consumption);
                      if (!cleared && isDiffMatched) {
                        stats.clearConsumption[mapnum] = stats.clearConsumption[mapnum] || [];
                        stats.clearConsumption[mapnum].push(consumption);
                      }
                      if (lastDance) {
                        stats.lastDanceConsumption[mapnum] = stats.lastDanceConsumption[mapnum] || [];
                        stats.lastDanceConsumption[mapnum].push(consumption);
                      }
                    }),
                ]);
              }),
          ])
            .then(() => {
              Object.keys(stats.sortieConsumption).forEach((key) => {
                stats.sortieConsumption[key] = stats.sortieConsumption[key].reduce(
                  (acc, consumption) => acc.map((value, index) => acc[index] + (consumption[index] || 0)),
                  [
                    0,
                    0,
                    0,
                    0,
                    0,
                    0,
                    0,
                    0,
                  ]
                );
              });
              Object.keys(stats.clearConsumption).forEach((key) => {
                stats.clearConsumption[key] = stats.clearConsumption[key].reduce(
                  (acc, consumption) => acc.map((value, index) => acc[index] + (consumption[index] || 0)),
                  [
                    0,
                    0,
                    0,
                    0,
                    0,
                    0,
                    0,
                    0,
                  ]
                );
              });
              Object.keys(stats.lastDanceConsumption).forEach((key) => {
                stats.lastDanceConsumption[key] = stats.lastDanceConsumption[key].reduce(
                  (acc, consumption) => acc.map((value, index) => acc[index] + (consumption[index] || 0)),
                  [
                    0,
                    0,
                    0,
                    0,
                    0,
                    0,
                    0,
                    0,
                  ]
                );
              });
              this.displayEventStatistics(stats, maps, world);
            })
            .catch(errorHandler);

          // Shortern fleet length if needed for kuso
          function checkShipLength(ships, maxHps, sortieKuso = []) {
            if (ships.length == maxHps.length || sortieKuso.length == 0) {
              return ships;
            }
            const result = [];
            ships.forEach((ship) => {
              if (!sortieKuso.includes(ship.mst_id)) {
                result.push(ship);
              }
            });
            return result;
          }

          function checkShipKill(attacks, shipId, checkForLastHit, mapnum) {
            attacks.forEach((attack) => {
              const damage = Array.isArray(attack.damage)
                ? attack.damage.map((value) => Math.floor(value)).sumValues()
                : Math.floor(attack.damage);
              if (damage >= attack.ehp) {
                stats.shipKills[shipId] = (stats.shipKills[shipId] || 0) + 1;
                if (checkForLastHit && attack.target[0] === 0) {
                  stats.lastHits[mapnum] = {
                    ship: shipId,
                    damage,
                    cutin: attack.cutin || attack.ncutin,
                    time: !!attack.ncutin ? "yasen" : "day",
                    overkill: damage - attack.ehp,
                  };
                }
              }
              if (Array.isArray(attack.damage)) {
                attack.damage.forEach((dam) => {
                  stats.maxHit[shipId] = Math.max(Math.floor(dam), stats.maxHit[shipId] || 0);
                });
              } else {
                stats.maxHit[shipId] = Math.max(damage, stats.maxHit[shipId] || 0);
              }
            });
          }

          function checkFleetAttacks(fleet, ships, checkForLastHit, mapnum) {
            for (let index = 0; index < fleet.length; index++) {
              checkShipKill(fleet[index].attacks, ships[index].mst_id, checkForLastHit, mapnum);
            }
          }
        },
        /** Fill the top-five tables, cost table, metrics, and memorial from the totals. */
        displayEventStatistics(stats, maps, world) {
          if (!Object.notEmpty(stats.sortieCount)) {
            this.loading = false;
            this.message = "No data available for this event";
            return;
          }
          this.buildStatRows(stats, world);
          this.buildCostRows(stats, maps, world);
          this.buildMemorial(stats);
          this.overallDamageDealt = Utils.formatNumber(stats.overallDamageDealt);
          this.dameconCount = Utils.formatNumber(stats.dameconCount);
          this.loading = false;
        },
        buildStatRows(stats, world) {
          const labels = {
            shipDamageDealt: "Total Damage Dealt",
            maxHit: "Max Damage Dealt",
            shipKills: "Ship Kills",
            taihaMagnets: "Taiha Magnets",
          };
          const rows = [];
          if (world >= Utils.HANDLABLE_WORLD) {
            Object.keys(labels).forEach((key) => {
              rows.push({
                label: labels[key],
                ships: Utils.topFive(stats[key]).map((entry) => ({
                  id: entry.key,
                  icon: KC3Meta.shipIcon(entry.key),
                  name: KC3Meta.shipNameById(entry.key),
                  value: Utils.formatNumber(entry.value),
                })),
              });
            });
          }
          this.statRows = rows;
        },
        buildCostRows(stats, maps, world) {
          const rows = [];
          const pushCost = (label, runs, consumption, rowClass, columns = 6) => {
            rows.push({
              kind: "cost",
              label,
              runs: runs == null ? "" : Utils.formatNumber(runs),
              values: [
                0,
                1,
                2,
                3,
                4,
                5,
              ].map((index) => (index < columns && consumption
                ? Utils.formatNumber(consumption[index] || 0)
                : "")),
              rowClass,
            });
          };

          const difficulties = [
            "Casual",
            "Easy",
            "Normal",
            "Hard",
          ];
          let totalCost = stats.lbConsumption;
          if (totalCost.length == 0) {
            totalCost = [
              0,
              0,
              0,
              0,
              0,
              0,
              0,
              0,
            ];
          }
          const adder = (first, second) => first.map((num, index) => num + second[index]);

          for (let mapnum = 1; mapnum <= 7; mapnum++) {
            if ((stats.sortieCount[mapnum] || 0) < 1 && (stats.clearCount[mapnum] || 0) < 1) {
              continue;
            }
            const mapdata = maps[`m${world}${mapnum}`] || {};
            let difficulty = mapdata.difficulty;
            // Casual offset implemented from Winter 2018 onwards
            if (world < 41) {
              difficulty += 1;
            }
            rows.push({
              kind: "group",
              title: `E${mapnum}${KC3Meta.term(`EventRank${difficulties[difficulty - 1]}Abbr`)}`,
            });

            if (stats.clearConsumption[mapnum] && world > 38) {
              pushCost("Clear", stats.clearCount[mapnum], stats.clearConsumption[mapnum], "cost_row");
            }
            if (stats.lastDanceConsumption[mapnum]) {
              pushCost("Last Dance", stats.ldCount[mapnum], stats.lastDanceConsumption[mapnum], "cost_row");
            }
            pushCost("Total", stats.sortieCount[mapnum], stats.sortieConsumption[mapnum], "cost_row total_row");

            if (stats.lastHits[mapnum]) {
              const result = stats.lastHits[mapnum];
              rows.push({
                kind: "finisher",
                icon: KC3Meta.shipIcon(result.ship),
                name: KC3Meta.shipName(result.ship),
                damage: Utils.formatNumber(result.damage),
                overkill: result.overkill > 0
                  ? `(${Utils.formatNumber(result.overkill)} overkill)`
                  : "exactly",
              });
            }
            if (world >= Utils.HANDLABLE_WORLD && stats.sortieCount[mapnum]) {
              const bossCount = stats.bossCount[mapnum] || 0;
              rows.push({
                kind: "boss",
                count: Utils.formatNumber(bossCount),
                total: Utils.formatNumber(stats.sortieCount[mapnum]),
                ratio: Math.floor(bossCount / stats.sortieCount[mapnum] * 10000) / 100,
              });
            }
            if (stats.sortieConsumption[mapnum]) {
              totalCost = adder(totalCost, stats.sortieConsumption[mapnum]);
            }
          }

          rows.push({
            kind: "group",
            title: "",
            rowClass: "summary_start",
          });
          pushCost("Land Base", null, stats.lbConsumption, "summary_row", 4);
          pushCost("Total Event", null, totalCost, "summary_row total_row");
          this.costRows = rows;
        },
        buildMemorial(stats) {
          const ships = [];
          Object.keys(stats.kuso).forEach((sortieId) => {
            // Currently sunk ship icons are ordered in raw sortie/battle/finding order.
            stats.kuso[sortieId].forEach((shipId) => {
              ships.push({
                icon: KC3Meta.getIcon(shipId),
                name: KC3Meta.shipNameById(shipId),
              });
            });
          });
          this.memorial = ships;
          if (ships.length) {
            this.$nextTick(() => {
              $(this.$el).find(".memorial .icon img").each(function () {
                $(this).lazyInitTooltip();
              });
            });
          }
        },
      },
    }
  );
})();
