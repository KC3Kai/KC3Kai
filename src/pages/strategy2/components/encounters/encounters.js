(() => {
  "use strict";
  /* global KC3Strategy2 */

  // #region HELPERS

  /** Maps sorted like the classic picker: regular worlds (7 after 3), then events newest first. */
  const loadMapsFromStorage = () => {
    const maps = localStorage.getObject("maps") || {};
    const regularMaps = Object.keys(maps).filter((id) => !KC3Meta.isEventWorld(id.slice(1, -1)));
    const eventMaps = Object.keys(maps).filter((id) => KC3Meta.isEventWorld(id.slice(1, -1)));
    const result = {};
    regularMaps.sort((id1, id2) => {
      const m1 = id1.slice(-1), m2 = id2.slice(-1);
      let w1 = id1.slice(1, -1), w2 = id2.slice(1, -1);
      if (w1 === "7") w1 = "3.5";
      if (w2 === "7") w2 = "3.5";
      return Number(w1) - Number(w2) || Number(m1) - Number(m2);
    }).forEach((id) => { result[id] = maps[id]; });
    eventMaps.sort((id1, id2) => {
      const m1 = id1.slice(-1), m2 = id2.slice(-1);
      const w1 = id1.slice(1, -1), w2 = id2.slice(1, -1);
      return Number(w2) - Number(w1) || Number(m1) - Number(m2);
    }).forEach((id) => { result[id] = maps[id]; });
    return result;
  };

  /** Enemy stats and equipment tooltip; data from encountered DB get priority than internal data set. */
  const buildShipTooltip = (shipId, db) => {
    const dummyNode = new KC3Node();
    const abd = db || {};
    const abm = KC3Master.abyssalShip(shipId, true);
    const eParam = db ? [abd.fp, abd.tp, abd.aa, abd.ar] : [abm.api_houg, abm.api_raig, abm.api_tyku, abm.api_souk];
    const eSlot = db ? [abd.eq1, abd.eq2, abd.eq3, abd.eq4] : (abm.kc3_slots || []).slice();
    if (db && abd.eq5 !== undefined) eSlot.push(abd.eq5);
    // workaround to fix 5th gear not recorded since event Summer 2022
    if ((abm.kc3_slots || [])[4] && eSlot.length < 5) eSlot.push(abm.kc3_slots[4]);
    return dummyNode.buildEnemyStatsMessage(
      0, shipId,
      // Ship level not recorded, always unknown
      null, null,
      abd.hp || abm.api_taik || null,
      eParam.some((v) => v === undefined) ? null : eParam,
      eSlot, false
    );
  };

  // #endregion

  KC3Strategy2.components.Encounters = KC3Strategy2.loadComponent(
    "components/encounters/encounters.html",
    {
      data: () => ({
        world: 0,
        map: 0,
        cleared: 0,
        diff: 0,
        maps: {},
        loading: false,
        mapBoxes: [],
      }),
      computed: {
        worldOptions() {
          const options = [];
          Object.values(this.maps).forEach((map) => {
            const world = String(map.id).slice(0, -1);
            if (options.some((option) => option.value === world)) return;
            const eventTerm = KC3Meta.eventWorldTerm(world);
            options.push({
              value: world,
              text: eventTerm.label ? "[{0}] {1}".format(world, KC3Meta.term(eventTerm.label)) : KC3Meta.worldToDesc(world),
              title: eventTerm.tooltip ? KC3Meta.term(eventTerm.tooltip) : null,
            });
          });
          return options;
        },
        mapOptions() {
          const options = [];
          Object.values(this.maps).forEach((map) => {
            const world = String(map.id).slice(0, -1);
            const mapNo = String(map.id).slice(-1);
            if (world != this.world || options.some((option) => option.value === mapNo)) return;
            options.push({ value: mapNo, text: KC3Meta.mapToDesc(world, mapNo) });
          });
          return options;
        },
        difficultySet() {
          if (!this.world || !KC3Meta.isEventWorld(this.world)) return "";
          return this.world >= 41 ? "newSet" : "oldSet";
        },
      },
      mounted() {
        const params = KC3Strategy2.utils.parseRoute().params;
        this.world = Number(params.get("world")) || 0;
        this.map = Number(params.get("map")) || 0;
        this.cleared = Number(params.get("clear")) || 0;
        this.diff = Number(params.get("diff")) || 0;
        this.maps = loadMapsFromStorage();
        // Encountered enemy stats from DB, by ship id
        this.enemyInfo = {};
        this.showMapEncounters();
      },
      beforeUnmount() {
        this.unmounted = true;
        $(this.$el).hideChildrenTooltips();
      },
      methods: {
        changeWorld(event) {
          this.world = Number(event.target.value) || 0;
          this.map = 0;
        },
        change(field, event) {
          this[field] = Number(event.target.value) || 0;
          const query = {};
          if (this.world) query.world = this.world;
          if (this.map) query.map = this.map;
          if (this.cleared) query.clear = this.cleared;
          if (this.diff) query.diff = this.diff;
          const url = new URL(window.location.href);
          url.search = "";
          url.hash = KC3Strategy2.utils.hashRoute("encounters", query);
          window.history.replaceState(null, "", url.href);
          this.showMapEncounters();
        },
        isLbasSortieMap(world, map) {
          return (this.maps[["m", world, map].join("")] || {}).airBase > 0
            || world === 6 && [4, 5].includes(map)
            || world === 7 && map === 4
            || KC3Meta.isEventWorld(world);
        },
        openShip(shipId) {
          KC3Strategy2.utils.gotoPage("mstship", { id: shipId });
        },

        // #region ENCOUNTERS

        showMapEncounters() {
          const { world, map, cleared, diff } = this;
          this.mapBoxes = [];
          this.loading = true;
          KC3Database.con.encounters.filter((node) =>
            node.world === world && node.map === map
            && (world < 10 || !diff || node.diff === diff)
            && (!cleared || node.clear === cleared)
          ).toArray().then((encounters) => {
            if (this.unmounted) return;
            this.mapBoxes = this.buildMapBoxes(encounters, this.isLbasSortieMap(world, map));
            this.loading = false;
            this.$nextTick(() => this.setupTooltips());
          }).catch((error) => {
            this.loading = false;
            console.error("Loading encounters failed", [world, map, diff], error);
          });
        },
        /** Map, node and pattern boxes; tooltips are built after all encounters are counted. */
        buildMapBoxes(encounters, isLbasMap) {
          const mapBoxes = [];
          const findOrAdd = (list, key, create) => {
            let item = list.find((entry) => entry.key === key);
            if (!item) {
              item = create();
              list.push(item);
            }
            return item;
          };
          encounters.forEach((encounter) => {
            // Data before enemy ship ID 1000 shifting not counted as bad
            // Data without `count`, `name` are first-time records, not counted as bad
            if (!Array.isArray(JSON.parse(encounter.ke || null)) || !encounter.form) {
              console.debug("Bad encounter entry detected:", encounter);
              return;
            }
            const diffStr = ["",
              KC3Meta.term("EventRankCasualAbbr"),
              KC3Meta.term("EventRankEasyAbbr"),
              KC3Meta.term("EventRankNormalAbbr"),
              KC3Meta.term("EventRankHardAbbr")][
              ((d, w) => (w < 10 || w >= 41 ? d : d + 1))(encounter.diff || 0, encounter.world)
            ] || "";
            const mapName = `${encounter.world}-${encounter.map}${diffStr}`;
            const mapBox = findOrAdd(mapBoxes, mapName, () => ({
              key: mapName,
              title: KC3Meta.term("EncountersMapNameLabel").format(mapName),
              nodes: [],
            }));
            const nodeLetter = KC3Meta.nodeLetter(encounter.world, encounter.map, encounter.node);
            const nodeName = encounter.name
              || (nodeLetter === KC3Meta.getAirBaseFakeEdge(true) ? KC3Meta.term("EncountersLaseBaseAirRaid") : "");
            const nodeBox = findOrAdd(mapBox.nodes, nodeLetter, () => ({
              key: nodeLetter,
              nodeName,
              records: [],
              sumBaseExp: 0, sumExpCount: 0, edgesCount: 0, patternsCount: 0, totalCount: 0,
            }));
            // Update node name only if node duplicated by multi edges
            if (nodeName) nodeBox.nodeName = nodeName;
            const shipList = JSON.parse(encounter.ke || "[]");
            const keSafe = encounter.ke.replace(/[\[\]"'{}]/g, "").replace(/[,:]/g, "_");
            const patternKey = ["formke", encounter.form, keSafe].join("-");
            let record = nodeBox.records.find((entry) => entry.key === patternKey);
            if (!record) {
              record = {
                key: patternKey,
                count: 0,
                nodeName,
                formIcon: KC3Meta.formationIcon(encounter.form),
                form: encounter.form,
                combined: shipList.length > 6,
                ships: shipList.map((shipId, shipIndex) => ({ shipId, shipIndex }))
                  .filter((ship) => ship.shipId > 0)
                  .map((ship) => ({
                    id: ship.shipId,
                    icon: KC3Meta.abyssIcon(ship.shipId),
                    borderClass: KC3Meta.abyssShipBorderClass(ship.shipId),
                    escortFlagship: ship.shipIndex === 6,
                  })),
                lines: [],
                clearStates: undefined,
                shipList,
              };
              nodeBox.records.push(record);
              nodeBox.patternsCount += 1;
            } else if (nodeName && record.nodeName !== nodeName) {
              record.nodeName = "{0}/{1}".format(record.nodeName, nodeName);
            }
            record.count += encounter.count || 1;
            nodeBox.totalCount += encounter.count || 1;
            nodeBox.edgesCount += 1;
            // Tooltip lines after the first one, the last encounter of a pattern decides
            const lines = [KC3Meta.formationText(encounter.form)];
            if (encounter.exp) {
              lines.push("{0}: {1}".format(KC3Meta.term("PvpBaseExp"), encounter.exp));
              nodeBox.sumBaseExp += encounter.exp;
              nodeBox.sumExpCount += 1;
            }
            if (record.clearStates !== undefined || encounter.clear !== undefined) {
              record.clearStates = Number(record.clearStates) | (encounter.clear || 0);
              lines.push("{0}: {1}".format(KC3Meta.term("BattleMapCleared"),
                // 3 known states: not cleared, cleared, both
                ["?", "☐", "✓", "☑"][record.clearStates & 3]));
            }
            const fpArr = KC3Calc.enemyFighterPower(shipList);
            const ap = fpArr[0], recons = fpArr[3];
            if (ap) {
              lines.push(KC3Meta.term("InferredFighterPower").format(KC3Calc.fighterPowerIntervals(ap)));
            }
            if (isLbasMap && recons) {
              const lbasAp = KC3Calc.enemyFighterPower(shipList, undefined, undefined, true)[0];
              if (lbasAp) {
                lines.push(KC3Meta.term("EncountersLbasAirPowPrefix") + KC3Meta.term("InferredFighterPower")
                  .format(KC3Calc.fighterPowerIntervals(lbasAp)));
              }
            }
            record.lines = lines;
          });
          // Final counts are known now
          mapBoxes.forEach((mapBox) => mapBox.nodes.forEach((nodeBox) => {
            nodeBox.title = KC3Meta.term("EncountersNodeNameLabel").format(nodeBox.key, nodeBox.nodeName);
            if (nodeBox.sumExpCount) {
              const avgBaseExp = Math.qckInt("round", nodeBox.sumBaseExp / nodeBox.sumExpCount, 1);
              nodeBox.tip = KC3Meta.term("EncountersNodeSummaryTip").format(
                nodeBox.totalCount, nodeBox.patternsCount, nodeBox.edgesCount, nodeBox.sumExpCount, avgBaseExp);
            } else {
              nodeBox.tip = KC3Meta.term("EncountersNodeTotalTip").format(nodeBox.totalCount);
            }
            nodeBox.records.forEach((record) => {
              const countPercent = Math.qckInt("round", record.count / nodeBox.totalCount * 100, 1);
              const head = "{0} x{1}".format(record.nodeName, record.count)
                + " (/{0} = {1}%)".format(nodeBox.totalCount, countPercent);
              record.tip = [head].concat(record.lines).join("\n");
            });
          }));
          return mapBoxes;
        },
        /** Plain tooltips, and enemy stats loaded once per ship on first hover. */
        setupTooltips() {
          const root = $(this.$el).find(".encounter_list");
          root.find(".encounter_formation[title], .encounter_node_head[title]").lazyInitTooltip();
          const enemyInfo = this.enemyInfo;
          root.find(".encounter_ship[data-ship]").each(function () {
            const shipId = Number(this.dataset.ship);
            const el = $(this);
            if (!(shipId in enemyInfo)) {
              enemyInfo[shipId] = null;
              KC3Database.get_enemyInfo(shipId, (db) => { enemyInfo[shipId] = db || null; });
            }
            el.lazyTooltip(() => buildShipTooltip(shipId, enemyInfo[shipId]));
          });
        },

        // #endregion
      },
    }
  );
})();
