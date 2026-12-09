(() => {
  "use strict";
  /* global KC3Strategy2, KC3Meta, KC3Node, KC3Translation, Vue */

  const Constants = KC3Strategy2.sortieLogConstants;
  const Utils = KC3Strategy2.sortieLogUtils;

  KC3Strategy2.components.SortieLogEntry = KC3Strategy2.loadComponent(
    "components/sortie-log-entry/sortie-log-entry.html",
    {
      components: {
        "sortie-log-roster": KC3Strategy2.components.SortieLogRoster,
        "sortie-log-nodes": KC3Strategy2.components.SortieLogNodes,
        "sortie-log-stat": KC3Strategy2.components.SortieLogStat,
      },
      props: {
        sortie: { type: Object, required: true },
        maps: { type: Object, required: true },
        settings: { type: Object, required: true },
        mode: { type: String, required: true },
        batch: { type: Object, required: true },
        queueLedger: { type: Function, default: null },
        ledgerTips: { type: Map, default: null },
      },
      emits: [
        "view-fleet",
        "open-ship",
        "open-gear",
        "replay",
        "export",
        "ready",
      ],
      data() {
        return {
          open: {
            sortie_roster: false,
            sortie_nodes: false,
            sortie_stat: false,
          },
          inner: {
            node_enemy: true,
            node_conds: true,
            node_planes: true,
          },
          edges: [],
          battleViews: [],
          sinkShips: [
            [],
            [],
          ],
          evaluated: false,
          twoLines: false,
          rosterBuilt: false,
          nodesBuilt: false,
          statBuilt: false,
          cancelEvaluate: null,
          // Snapshot of the batch prop; a deep watcher receives the same object
          // as both values, so changes are diffed against this instead.
          batchState: {},
        };
      },
      computed: {
        toggles() {
          return Constants.TOGGLES.map((toggle) => ({
            target: toggle.target,
            label: toggle.label,
            tip: toggle.tip,
            section: toggle.section,
            classes: {
              sortie_toggle_in: !toggle.section,
              active: toggle.section ? this.open[toggle.target] : this.inner[toggle.target],
            },
          }));
        },
        sortieTime() {
          return this.sortie.time * 1000;
        },
        locale() {
          return KC3Translation.getLocale();
        },
        dateText() {
          return new Date(this.sortieTime).format("mmm d", false, this.locale);
        },
        dateTitle() {
          return new Date(this.sortieTime).format("yyyy-mm-dd HH:MM:ss");
        },
        mapInfo() {
          return this.maps["m" + this.sortie.world + this.sortie.mapnum] || {};
        },
        mapText() {
          return (KC3Meta.isEventWorld(this.sortie.world) ? "E" : this.sortie.world)
            + "-" + this.sortie.mapnum;
        },
        debuffed() {
          return !!(this.sortie.eventobj && this.sortie.eventobj.api_m_flag2);
        },
        difficulty() {
          let diff = this.sortie.diff || 0;
          if (KC3Meta.isEventWorld(this.sortie.world)) {
            diff = diff || this.mapInfo.difficulty || 0;
          }
          const name = KC3Strategy2.utils.difficultyName(this.sortie.world, diff);
          if (!name) {
            return {
              marker: 0,
              title: "",
            };
          }
          // EventHistoryRank terms: casual 1C, easy 1, normal 2, hard 3
          const marker = name === "casual" ? "1C" : KC3Strategy2.constants.DIFFICULTIES.indexOf(name);
          return {
            marker,
            title: KC3Meta.term("EventHistoryRank" + marker),
          };
        },
        boxClasses() {
          const classes = {
            seven_ships: this.sevenShips,
            combined: !!this.sortie.combined && this.sortie.fleetnum === 1,
            expanded: this.expanded,
          };
          if (this.difficulty.marker) {
            classes.sortie_ranks = true;
            classes["sortie_rank_" + this.difficulty.marker] = true;
          }
          return classes;
        },
        sevenShips() {
          const fleet = this.sortie["fleet" + this.sortie.fleetnum] || [];
          return fleet.length === 7;
        },
        expanded() {
          return this.open.sortie_roster || this.open.sortie_nodes || this.open.sortie_stat;
        },
        faceSlots() {
          const mainFleet = this.sortie["fleet" + this.sortie.fleetnum] || [];
          const combinedFleet = !!this.sortie.combined && this.sortie.fleetnum === 1
            ? (this.sortie.fleet2 || [])
            : [];
          const slots = [];
          for (let index = 1; index <= 7; index++) {
            const main = mainFleet[index - 1];
            const combined = combinedFleet[index - 1];
            slots.push({
              index,
              // classic shows the slot when either fleet has a ship there, with an empty main face
              visible: !!main || !!combined,
              mstId: main && main.mst_id,
              icon: main && main.mst_id ? KC3Meta.shipIcon(main.mst_id) : "",
              combinedMstId: combined && combined.mst_id,
              combinedIcon: combined && combined.mst_id ? KC3Meta.shipIcon(combined.mst_id) : "",
            });
          }
          return slots;
        },
        moreEdges() {
          return this.edges.length > 10;
        },
        noBattles() {
          return !(this.sortie.battles || []).length;
        },
        edgeSlots() {
          const slots = [];
          for (let index = 1; index <= 14; index++) {
            const edge = this.edges[index - 1];
            const extra = index > 10;
            // Only slots with a node, like classic: 11 nodes show no empty slots 12-14
            const display = !this.noBattles && edge ? "inline-flex" : "none";
            slots.push({
              index,
              visible: !!edge,
              extra,
              display,
              letter: edge ? edge.letter : "",
              classes: edge ? edge.classes : [],
              title: edge ? edge.title : "",
              shipState: edge ? edge.shipState : "",
            });
          }
          return slots;
        },
      },
      watch: {
        batch: {
          deep: true,
          handler(next) {
            Object.keys(next).forEach((key) => {
              if (this.batchState[key] === next[key]) {
                return;
              }
              if (key in this.open) {
                this.open[key] = !!next[key];
                if (next[key]) {
                  this.ensureBuilt(key);
                }
              } else if (key in this.inner) {
                this.inner[key] = !!next[key];
              }
            });
            Object.keys(next).forEach((key) => {
              this.batchState[key] = next[key];
            });
          },
        },
      },
      mounted() {
        this.batchState = Object.assign({}, this.batch);
        this.applyBatch();
        this.buildEdges();
        this.layoutEdges();
        this.cancelEvaluate = KC3Strategy2.utils.afterPaint(() => this.evaluateBattles());
        if (this.settings.loadLedger && (this.sortie.battles || []).length > 0) {
          this.scheduleLedger(false, false);
        }
      },
      beforeUnmount() {
        if (this.cancelEvaluate) {
          this.cancelEvaluate();
          this.cancelEvaluate = null;
        }
      },
      methods: {
        onInfoClick(event) {
          const blocked = $(event.target).closest(
            ".sortie_dl, .sortie_id, .sortie_map, .sortie_toggle, a, button, input, select, label"
          ).length;
          if (blocked) {
            return;
          }
          this.toggleItem();
        },
        onFleetClick(event) {
          this.$emit("view-fleet", {
            sortieId: this.sortie.id,
            newTab: !!(event && (event.metaKey || event.ctrlKey)),
          });
        },
        onToggleClick(toggle) {
          if (toggle.section) {
            this.toggleSection(toggle.target);
            return;
          }
          this.inner[toggle.target] = !this.inner[toggle.target];
        },
        toggleSection(target) {
          this.open[target] = !this.open[target];
          if (this.open[target]) {
            this.ensureBuilt(target);
          }
        },
        toggleItem() {
          const anyOpen = this.open.sortie_roster
            || this.open.sortie_nodes
            || this.open.sortie_stat;
          this.open.sortie_roster = !anyOpen;
          this.open.sortie_nodes = !anyOpen;
          this.open.sortie_stat = !anyOpen;
          if (!anyOpen) {
            this.rosterBuilt = true;
            this.nodesBuilt = true;
            this.statBuilt = true;
          }
        },
        ensureBuilt(target) {
          if (target === "sortie_roster") {
            this.rosterBuilt = true;
          } else if (target === "sortie_nodes") {
            this.nodesBuilt = true;
          } else if (target === "sortie_stat") {
            this.statBuilt = true;
          }
        },
        applyBatch() {
          Object.keys(this.open).forEach((key) => {
            this.open[key] = !!this.batch[key];
            if (this.open[key]) {
              this.ensureBuilt(key);
            }
          });
          Object.keys(this.inner).forEach((key) => {
            // Inner sections default to visible unless a batch toggle turned them off.
            this.inner[key] = this.batch[key] !== false;
          });
        },
        onMapClick() {
          this.scheduleLedger(true, false);
        },
        scheduleLedger(fromClick, refreshCache) {
          const mapElm = this.$el.querySelector(".sortie_map");
          if (!mapElm || !(this.sortie.battles || []).length) {
            return;
          }
          const done = [
            "queued",
            "loading",
            "loaded",
          ].some((className) => mapElm.classList.contains(className));
          if (done && !refreshCache) {
            if (fromClick && $(mapElm).tooltip("instance")) {
              $(mapElm).tooltip("open");
            }
            return;
          }
          // Loaded before this remount (page or setting change): reuse the tooltip, no new load
          if (!refreshCache && this.ledgerTips && this.ledgerTips.has(this.sortie.id)) {
            const text = this.ledgerTips.get(this.sortie.id);
            if (text) {
              $(mapElm).attr("titlealt", text).lazyInitTooltip();
            }
            mapElm.classList.add("loaded");
            if (fromClick && text) {
              $(mapElm).tooltip("open");
            }
            return;
          }
          mapElm.classList.add("queued");
          mapElm.classList.remove("loaded");
          const run = () => this.showLedger(mapElm, fromClick, refreshCache);
          if (this.queueLedger) {
            this.queueLedger(mapElm, run);
          } else {
            run();
          }
        },
        showLedger(mapElm, fromClick, refreshCache) {
          const $map = $(mapElm);
          $map.addClass("loading");
          if (fromClick && $map.tooltip("instance")) {
            $map.tooltip("close");
          }
          const sortieId = this.sortie.id;
          const world = this.sortie.world;
          const sortieKey = "navaloverall:sortie:" + sortieId;
          const lbasKey = "navaloverall:lbas:" + sortieId;
          let tooltip = "";
          const setTitle = (text) => {
            if (this.ledgerTips) {
              this.ledgerTips.set(sortieId, text);
            }
            $map.attr("titlealt", text).lazyInitTooltip();
          };
          return KC3Cache.get(sortieKey)
            .then(({ value: cachedSortie }) => {
              if (!refreshCache && cachedSortie !== undefined) {
                return cachedSortie;
              }
              return KC3Database.con.navaloverall
                .where("type")
                .equals("sortie" + sortieId)
                .toArray()
                .then((rows) => {
                  const consumption = Utils.buildConsumption(rows);
                  KC3Cache.set(sortieKey, consumption);
                  return consumption;
                });
            })
            .then((consumption) => {
              if (!consumption) {
                return;
              }
              tooltip = Utils.ledgerMessage(consumption);
              if (!(KC3Meta.isEventWorld(world) || [
                6,
                7,
              ].includes(world))) {
                setTitle(tooltip);
                return;
              }
              return KC3Cache.get(lbasKey)
                .then(({ value: cachedLbas }) => {
                  if (!refreshCache && cachedLbas !== undefined) {
                    return cachedLbas;
                  }
                  return KC3Database.con.navaloverall
                    .where("type")
                    .equals("sortie" + (sortieId - 1))
                    .first()
                    .then((firstEntry) => {
                      if (!firstEntry) {
                        return null;
                      }
                      return KC3Database.con.navaloverall
                        .where(":id")
                        .aboveOrEqual(firstEntry.id)
                        .until((entry) => entry.type === "sortie" + (sortieId + 1))
                        .and((entry) => "lbas" + world === entry.type)
                        .toArray();
                    })
                    .then((rows) => {
                      const lbasConsumption = Utils.buildConsumption(rows);
                      KC3Cache.set(lbasKey, lbasConsumption);
                      return lbasConsumption;
                    });
                })
                .then((lbasConsumption) => {
                  const lbasTooltip = lbasConsumption && lbasConsumption.some((value) => !!value)
                    ? Utils.ledgerMessage(lbasConsumption)
                    : "";
                  setTitle(lbasTooltip
                    ? KC3Meta.term("BattleHistoryFleetAndLbasCostTip")
                      .format(tooltip, lbasTooltip)
                    : tooltip);
                });
            })
            .finally(() => {
              if (this.ledgerTips && !this.ledgerTips.has(sortieId)) {
                // No ledger rows: remember that too
                this.ledgerTips.set(sortieId, "");
              }
              $map.removeClass("queued loading").addClass("loaded");
              if (fromClick && $map.tooltip("instance")) {
                $map.tooltip("open");
              }
            });
        },
        buildEdges() {
          if (!Array.isArray(this.sortie.nodes) || this.settings.onlyBattle) {
            return;
          }
          this.edges = this.sortie.nodes.map((node) => {
            const letter = KC3Meta.nodeLetter(
              this.sortie.world,
              this.sortie.mapnum,
              node.id,
              this.sortieTime
            );
            const isBattle = node.type === "battle";
            let battleKind = KC3Node.knownNodeExtraClasses(true)
              .map((name) => name.substr(3))[node.eventKind];
            if (isBattle && node.eventColorNo === 15) {
              battleKind = "air_support_sub";
            }
            const edge = {
              nodeId: node.id,
              letter,
              classes: ["edge_" + node.type],
              title: node.desc || "",
              shipState: "",
            };
            if (String(letter).length > 2) {
              edge.classes.push("long_name");
            }
            if (isBattle && battleKind) {
              edge.classes.push(battleKind);
            }
            if (!isBattle) {
              edge.classes.push("non_battle");
            }
            if (node.airRaid || node.heavyAirRaid) {
              const destBattle = node.heavyAirRaid
                ? node.heavyAirRaid.api_destruction_battle.slice(-1)[0]
                : node.airRaid;
              const airRaid = Utils.airRaidInfo(destBattle, node.heavyAirRaid);
              if (airRaid.airRaidLostKind > 0) {
                edge.classes.push(airRaid.airRaidLostKind === 4 ? "nodamage" : "damaged");
                const raidTitle = Utils.airRaidTitle(airRaid);
                edge.title += edge.title ? `\n${raidTitle}` : raidTitle;
              }
            }
            return edge;
          });
        },
        evaluateBattles() {
          if (this.evaluated) {
            return;
          }
          this.evaluated = true;
          const sortie = this.sortie;
          const edges = this.edges.slice();
          const views = [];
          const sinkShips = [
            [],
            [],
          ];
          (sortie.battles || []).forEach((battle) => {
            const battleType = Utils.battleType(battle);
            if (battleType === Constants.BATTLE.INVALID) {
              return;
            }
            let edgeIndex = edges.findIndex((edge) => edge.nodeId === battle.node);
            if (edgeIndex < 0) {
              const letter = KC3Meta.nodeLetter(
                sortie.world,
                sortie.mapnum,
                battle.node,
                this.sortieTime
              );
              const edge = {
                nodeId: battle.node,
                letter,
                classes: ["edge_battle"],
                title: "",
                shipState: "",
              };
              if (String(letter).length > 2) {
                edge.classes.push("long_name");
              }
              if (battle.boss) {
                edge.classes.push("boss");
              }
              edge.classes.push("active");
              edges.push(edge);
              edgeIndex = edges.length - 1;
            } else {
              if (!edges[edgeIndex].classes.includes("active")) {
                edges[edgeIndex].classes.push("active");
              }
              if (battle.boss && !edges[edgeIndex].classes.includes("boss")) {
                edges[edgeIndex].classes.push("boss");
              }
            }
            const dayToNight = this.settings.evalYasen
              && battle.yasen
              && typeof battle.yasen.api_deck_id !== "undefined"
              && !(battleType & (Constants.BATTLE.NIGHT | Constants.BATTLE.NIGHT2DAY));
            const airRaidRaw = battle.airRaid
              || ((sortie.nodes || []).find((node) => node.id === battle.node) || {}).airRaid;
            const airRaid = Utils.airRaidInfo(airRaidRaw);
            if (airRaid.airRaidLostKind > 0) {
              edges[edgeIndex].classes.push(
                airRaid.airRaidLostKind === 4 ? "nodamage" : "damaged"
              );
              // Replace, not append, like classic: buildEdges already added this air raid
              edges[edgeIndex].title = Utils.airRaidTitle(airRaid);
            }
            let kc3Node = null;
            try {
              kc3Node = new KC3Node(
                battle.sortie_id,
                battle.node,
                battle.time,
                sortie.world,
                sortie.mapnum,
                sortie
              ).defineAsBattle();
              kc3Node.playerCombinedType = sortie.combined;
              kc3Node.fleetStates = battle.fleetStates;
              // Known issue: prediction will fail when Damecon used, add the
              // initial sortie equipment so Node can check for one at least.
              (kc3Node.fleetStates || []).forEach((fleet, index) => {
                if (fleet.equip) {
                  return;
                }
                if (index === 0) {
                  fleet.equip = (sortie["fleet" + sortie.fleetnum] || []).map((ship) => ship.equip);
                } else if (sortie.combined && index === 1) {
                  fleet.equip = (sortie.fleet2 || []).map((ship) => ship.equip);
                }
              });
              kc3Node.sunken = sinkShips;
              const hasDayData = typeof battle.data.api_dock_id !== "undefined"
                || typeof battle.data.api_deck_id !== "undefined";
              const hasYasen = !!battle.yasen
                && typeof battle.yasen.api_deck_id !== "undefined";
              if (hasDayData) {
                kc3Node.engage(battle.data, sortie.fleetnum);
                if (hasYasen && this.settings.evalYasen) {
                  kc3Node.night(battle.yasen);
                }
              } else if (hasYasen) {
                kc3Node.engageNight(battle.yasen, sortie.fleetnum);
              }
            } catch (error) {
              if (this.settings.evalShipState || this.settings.evalYasen) {
                console.error("Predicting battle ship state", error);
              }
              kc3Node = null;
            }
            if (kc3Node) {
              if (kc3Node.sortieSpecialCutins && kc3Node.sortieSpecialCutins.hasTruthy()) {
                edges[edgeIndex].classes.push("special_cutin");
              }
              if (this.settings.evalShipState) {
                const predicted = kc3Node.predictedFleetsNight || kc3Node.predictedFleetsDay;
                if (predicted) {
                  const toDamageLevel = (hpRatio) => Math.ceil(hpRatio * 4);
                  const rawData = kc3Node.startsFromNight
                    ? kc3Node.battleNight
                    : kc3Node.battleDay;
                  let lowestHP = 1;
                  (predicted.playerMain || []).forEach((ship, index) => {
                    const maxHP = kc3Node.maxHPs.ally[index];
                    const nowHP = (rawData.api_f_nowhps || [])[index];
                    const currentHP = ship.hp / maxHP;
                    if (toDamageLevel(currentHP) < toDamageLevel(nowHP / maxHP)) {
                      lowestHP = Math.min(currentHP, lowestHP);
                    }
                  });
                  (predicted.playerEscort || []).forEach((ship, index) => {
                    const maxHP = kc3Node.maxHPs.allyEscort[index];
                    const nowHP = (rawData.api_f_nowhps_combined || [])[index];
                    const currentHP = ship.hp / maxHP;
                    if (toDamageLevel(currentHP) < toDamageLevel(nowHP / maxHP)) {
                      lowestHP = Math.min(currentHP, lowestHP);
                    }
                  });
                  if (lowestHP < 0) {
                    lowestHP = 0;
                  }
                  if (lowestHP <= 0.5) {
                    const level = toDamageLevel(lowestHP);
                    edges[edgeIndex].shipState = `/assets/img/ui/estat_boss${
                      [
                        "destr",
                        "heavy",
                        "modrt",
                      ][level]
                    }.png`;
                  }
                }
              }
              if (dayToNight) {
                edges[edgeIndex].classes.push("day_to_night");
              }
            }
            if (battle.shizunde) {
              sinkShips[0] = sinkShips[0].concat(battle.shizunde[0] || []);
              sinkShips[1] = sinkShips[1].concat(battle.shizunde[1] || []);
            }
            views.push({
              battle,
              battleType,
              airRaid,
              dayToNight,
              kc3Node: kc3Node ? Vue.markRaw(kc3Node) : null,
            });
          });
          const mapStat = this.mapInfo.stat;
          const stateKey = mapStat ? Utils.bossStateKey(mapStat, sortie.id) : null;
          if (stateKey && stateKey !== "faild" && views.length) {
            const finalNode = views[views.length - 1].battle.node;
            const finalEdge = edges.find((edge) => edge.nodeId === finalNode);
            if (finalEdge && !finalEdge.classes.includes("boss")) {
              finalEdge.classes.push("boss");
            }
          }
          this.edges = edges;
          this.battleViews = views;
          this.sinkShips = sinkShips;
          this.$nextTick(() => this.layoutEdges());
          this.$emit("ready");
        },
        layoutEdges() {
          const el = this.$el.querySelector(".sortie_edges");
          if (!el) {
            return;
          }
          const styles = window.getComputedStyle(el);
          const nodeSize = parseFloat(styles.getPropertyValue("--event-node-size")) || 26;
          const nodeGap = parseFloat(styles.getPropertyValue("--event-node-gap")) || 2;
          const available = el.clientWidth;
          const fits = available > 0
            ? Math.floor((available + nodeGap) / (nodeSize + nodeGap))
            : 8;
          this.twoLines = this.edges.length > fits;
        },
      },
    }
  );
})();
