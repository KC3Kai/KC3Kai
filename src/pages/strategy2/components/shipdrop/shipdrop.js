(() => {
  "use strict";
  /* global KC3Strategy2 */

  const Constants = KC3Strategy2.shipdropConstants;
  const Utils = KC3Strategy2.shipdropUtils;
  const { RANK_NAMES, RANK_OPTIONS, DIFF_OPTIONS, USEITEM_STYPE } = Constants;

  KC3Strategy2.components.Shipdrop = KC3Strategy2.loadComponent(
    "components/shipdrop/shipdrop.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
      },
      data: () => ({
        world: 0,
        map: 0,
        maps: {},
        loading: false,
        // Bumped when the non-reactive drop table changes
        version: 0,
        shipFilter: {},
        rankValue: 0,
        // Same order as DIFF_OPTIONS
        diffValues: [
          true,
          true,
          true,
          true,
        ],
        startDate: "",
        endDate: "",
        today: new Date().format("yyyy-mm-dd"),
        rankOptions: RANK_OPTIONS,
        diffOptions: DIFF_OPTIONS,
      }),
      computed: {
        worldOptions() {
          return KC3Strategy2.utils.mapPickerOptions(this.maps);
        },
        mapOptions() {
          return KC3Strategy2.utils.mapPickerOptions(this.maps, this.world);
        },
        isEventWorld() {
          return KC3Meta.isEventWorld(this.world);
        },
        stypes() {
          const stypes = KC3Meta.sortedStypes();
          // make stype ID 0 as "No Drop", put it at last
          const type0 = stypes.shift();
          type0.order = 997;
          stypes.push(type0);
          // add a fake stype ID 100 as "Item" (mainly food), put it at last
          stypes.push({ id: USEITEM_STYPE, order: 998 });
          return stypes.filter((stypeObj) => stypeObj.order !== 999).map((stypeObj) => ({
            id: stypeObj.id,
            name: stypeObj.id === 0 ? KC3Meta.term("ShipDropShipTypeFilterNoDrop")
              : stypeObj.id === USEITEM_STYPE ? KC3Meta.term("ShipDropShipTypeFilterItem")
              : KC3Meta.stype(stypeObj.id),
            hidden: stypeObj.id === USEITEM_STYPE && this.isEventWorld,
          }));
        },
        rankFilter() {
          const rankFilter = {};
          RANK_NAMES.forEach((rank) => {
            rankFilter[rank] = false;
          });
          const letters = RANK_OPTIONS[this.rankValue];
          for (let i = 0; i < letters.length; i++) {
            rankFilter[letters[i]] = true;
          }
          if (letters[0] === "S") rankFilter.SS = true;
          return rankFilter;
        },
        diffFilter() {
          const diffFilter = {
            // for normal maps
            0: true,
          };
          this.diffValues.forEach((value, index) => {
            const diff = KC3Strategy2.utils.difficultyValue(this.world, DIFF_OPTIONS[index]);
            // casual has no value before world 41: keep the normal maps entry
            if (diff) diffFilter[diff] = value;
          });
          return diffFilter;
        },
        timeRange() {
          return [
            this.startDate ? new Date(this.startDate + " 00:00:00").getTime() : -Infinity,
            this.endDate ? new Date(this.endDate + " 23:59:59").getTime() : Infinity,
          ];
        },
        /** Node drop boxes after the filters. */
        nodes() {
          this.version; // jshint ignore:line
          const dropTable = this.dropTable || {};
          const allNodes = {};
          const recountNodes = (edgeId, dropInfo) => {
            const node = KC3Meta.nodeLetter(this.world, this.map, edgeId);
            allNodes[node] = allNodes[node] || {};
            const shipIds = Object.keys(dropInfo).filter((id) => id.startsWith("s-"));
            if (dropInfo.boss) allNodes[node].boss = true;
            if (edgeId === node) allNodes[node].unknown = true;
            shipIds.forEach((id) => {
              const count = dropInfo[id], mstId = Number(id.slice(2));
              if (mstId > 0 && KC3Master.ship(mstId)) {
                allNodes[node][id] = (allNodes[node][id] || 0) + count;
              } else {
                allNodes[node]["s-0"] = (allNodes[node]["s-0"] || 0) + count;
              }
              allNodes[node].total = (allNodes[node].total || 0) + count;
            });
            const useitemIds = Object.keys(dropInfo).filter((id) => id.startsWith("i-"));
            useitemIds.forEach((id) => {
              allNodes[node][id] = (allNodes[node][id] || 0) + dropInfo[id];
            });
          };
          RANK_NAMES.forEach((rank) => {
            if (this.rankFilter[rank] === false) return;
            for (let diff = 0; diff <= 4; diff++) {
              if (this.diffFilter[diff] === false) continue;
              const edges = (dropTable[diff] || {})[rank] || {};
              Object.entries(edges).forEach(([edgeId, dropInfo]) => recountNodes(edgeId, dropInfo));
            }
          });
          const isTimeRanged = -Infinity < this.timeRange[0] || this.timeRange[1] < Infinity;
          const percentTip = (dropCount, totalBattle) => "{0} /{1} = {2}%".format(dropCount, totalBattle,
            Math.qckInt("round", dropCount / totalBattle * 100, 3));
          const result = [];
          Object.keys(allNodes).sort((a, b) => a.localeCompare(b)).forEach((node) => {
            const nodeInfo = allNodes[node];
            const isBossNode = !!nodeInfo.boss;
            const totalBattle = nodeInfo.total;
            const shipIds = Object.keys(nodeInfo).filter((id) => id.startsWith("s-"));
            // order by drop counts desc, id asc (no drop always first)
            shipIds.sort((a, b) => (a === "s-0" ? -1 : b === "s-0" ? 1
              : nodeInfo[b] - nodeInfo[a] || Number(a.slice(2)) - Number(b.slice(2))));
            const ships = [];
            shipIds.forEach((ship) => {
              const shipId = Number(ship.slice(2));
              const shipMst = KC3Master.ship(shipId);
              const isNoDrop = !shipId || !shipMst;
              const stype = isNoDrop ? 0 : shipMst.api_stype;
              if (!this.shipFilter[stype]) return;
              const dropCount = nodeInfo[ship];
              ships.push({
                key: ship,
                id: isNoDrop ? 0 : shipId,
                icon: isNoDrop ? "/assets/img/ui/dark_shipdrop-x.png" : KC3Meta.getIcon(shipId, undefined, false),
                name: isNoDrop ? null : KC3Meta.shipName(shipMst.api_id),
                count: "x{0}".format(dropCount),
                tip: percentTip(dropCount, totalBattle),
              });
            });
            const useitems = [];
            if (this.shipFilter[USEITEM_STYPE]) {
              const useitemIds = Object.keys(nodeInfo).filter((id) => id.startsWith("i-"));
              useitemIds.sort((a, b) => nodeInfo[b] - nodeInfo[a] || Number(a.slice(2)) - Number(b.slice(2)));
              useitemIds.forEach((useitem) => {
                const useitemId = Number(useitem.slice(2));
                const dropCount = nodeInfo[useitem];
                useitems.push({
                  key: useitem,
                  icon: KC3Meta.useitemIcon(useitemId),
                  name: KC3Meta.useItemName(useitemId) || KC3Meta.term("Unknown"),
                  count: "x{0}".format(dropCount),
                  tip: isTimeRanged ? percentTip(dropCount, totalBattle) : null,
                });
              });
            }
            if (ships.length || useitems.length) {
              result.push({
                key: node,
                name: KC3Meta.term("ShipDropNodeNameLabel").format(node, isBossNode ? KC3Meta.term("ShipDropNodeNameBossAnno") : ""),
                boss: isBossNode,
                unknown: !!nodeInfo.unknown,
                ships,
                useitems,
              });
            }
          });
          return result;
        },
      },
      watch: {
        nodes() {
          this.$nextTick(() => {
            $(this.$el).find(".content_root").createChildrenTooltips();
          });
        },
      },
      mounted() {
        const params = KC3Strategy2.utils.parseRoute().params;
        this.world = Number(params.get("world")) || 0;
        this.map = Number(params.get("map")) || 0;
        this.maps = KC3Strategy2.utils.loadSortedMaps();
        const saved = Utils.readSettings(localStorage.getObject("maps") || {});
        if (saved) {
          // Hash world/map win over the saved ones
          if ((!this.world || !this.map) && saved.world !== undefined) {
            this.world = saved.world;
            this.map = saved.map;
            this.syncRoute();
          }
          if (saved.rankIndex !== undefined) this.rankValue = saved.rankIndex;
          if (saved.diffValues !== undefined) this.diffValues = saved.diffValues;
        }
        const shipFilter = {};
        this.stypes.forEach((stype) => {
          shipFilter[stype.id] = true;
        });
        this.shipFilter = shipFilter;
        this.dropTable = {};
        if (this.world > 0 && this.map > 0) {
          this.cancelLoad = KC3Strategy2.utils.afterPaint(() => this.reloadMapShipDrop());
        }
      },
      beforeUnmount() {
        if (this.cancelLoad) this.cancelLoad();
        this.unmounted = true;
        $(this.$el).hideChildrenTooltips();
      },
      methods: {

        // #region PICKERS

        changeWorld(event) {
          this.world = Number(event.target.value) || 0;
          this.map = 0;
          this.syncRoute();
          // No map yet: clear the drops of the previous map
          this.reloadMapShipDrop();
          this.$nextTick(() => {
            // The side menu keeps the page tall: without this, the short page stays above the view
            window.scrollTo({ top: 0, behavior: "instant" });
            // Open the map list once it has the options of the new world
            if (this.world) KC3Strategy2.utils.openPicker(this.$el.querySelector(".map_list"));
          });
        },
        changeMap(event) {
          this.map = Number(event.target.value) || 0;
          this.syncRoute();
          this.saveSettings();
          this.reloadMapShipDrop();
        },
        /** Put the world and map in the hash, without a remount. */
        syncRoute() {
          const url = new URL(window.location.href);
          url.search = "";
          const params = {};
          if (this.world) params.world = this.world;
          if (this.map) params.map = this.map;
          url.hash = KC3Strategy2.utils.hashRoute("shipdrop", params);
          window.history.replaceState(null, "", url.href);
        },
        selectRank(index) {
          this.rankValue = index;
          this.saveSettings();
        },
        /** Alt-click keeps only this ship type. */
        toggleStype(stype, event) {
          if (event.altKey) {
            Object.keys(this.shipFilter).forEach((type) => {
              this.shipFilter[type] = false;
            });
            this.shipFilter[stype] = true;
          } else {
            this.shipFilter[stype] = !this.shipFilter[stype];
          }
        },
        /** Whether this world has the difficulty (no casual before world 41). */
        hasDiff(name) {
          return !!KC3Strategy2.utils.difficultyValue(this.world, name);
        },
        toggleDiff(index) {
          this.diffValues[index] = !this.diffValues[index];
          this.saveSettings();
        },
        /** Save the selection. World and map change only when both are set. */
        saveSettings() {
          Utils.saveSettings({
            world: this.world,
            map: this.map,
            rankIndex: this.rankValue,
            diffValues: this.diffValues,
          });
        },
        /** Date inputs apply on blur, like the classic room. */
        changeDate(field, event) {
          if (this[field] === event.target.value) return;
          this[field] = event.target.value;
          this.reloadMapShipDrop();
        },

        // #endregion

        // #region DROPS

        /** Counts drops by difficulty, rank, edge and drop id. */
        reloadMapShipDrop() {
          const world = this.world, map = this.map;
          const hqId = PlayerManager.hq.id;
          const timeRange = this.timeRange;
          const dropTable = {};
          this.dropTable = dropTable;
          this.version++;
          if (!world || !map) return;
          this.loading = true;
          KC3Database.con.sortie
            .where("[hq+world+mapnum]").equals([hqId, world, map])
            .and((data) => KC3Meta.isEventWorld(world) || (data.time * 1000 > timeRange[0] && data.time * 1000 < timeRange[1]))
            .toArray((sorties) => {
              const sortieMap = new Map();
              sorties.forEach((sortie) => {
                dropTable[sortie.diff] = dropTable[sortie.diff] || {};
                sortieMap.set(sortie.id, sortie);
              });
              return KC3Database.con.battle
                .where("sortie_id").anyOf(sorties.map((sortie) => sortie.id))
                .each((battle) => {
                  const sortie = sortieMap.get(battle.sortie_id);
                  dropTable[sortie.diff][battle.rating] = dropTable[sortie.diff][battle.rating] || {};
                  const drop = dropTable[sortie.diff][battle.rating][battle.node] =
                    dropTable[sortie.diff][battle.rating][battle.node] || {};
                  drop["s-" + battle.drop] = (drop["s-" + battle.drop] || 0) + 1;
                  if (battle.slotitem) drop["e-" + battle.slotitem] = (drop["e-" + battle.slotitem] || 0) + 1;
                  if (battle.useitem) drop["i-" + battle.useitem] = (drop["i-" + battle.useitem] || 0) + 1;
                  if (battle.boss) drop.boss = true;
                });
            })
            .then(() => {
              if (this.unmounted || this.dropTable !== dropTable) return;
              this.loading = false;
              this.version++;
            })
            .catch((error) => {
              console.error("Loading battle data failed", error);
              this.loading = false;
            });
        },
        openShip(shipId) {
          if (shipId) KC3Strategy2.utils.gotoPage("mstship", { id: shipId });
        },
        useitemIconError(event) {
          event.target.onerror = null;
          event.target.src = "/assets/img/ui/map_drop.png";
        },

        // #endregion
      },
    }
  );
})();
