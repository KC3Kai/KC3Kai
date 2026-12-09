(() => {
  "use strict";
  /* global KC3Strategy2 */

  const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const STAR_LINES = [
    ["0_5", "★+0~+5", 1],
    ["6_9", "★+6~+9", 2],
    ["max", "★max", 3],
  ];

  // #region HELPERS

  const toAmountStr = (v) => (typeof v === "undefined" || v < 0 ? "?" : String(v));

  const destructConsumeResource = (res4, res5) => {
    let [itemName, itemCount] = Array.isArray(res4) ? res4[0] : [res4, res5];
    itemName = typeof itemName === "string" || itemName > 0 ? itemName : null;
    return [itemName, itemCount];
  };

  /** Array represents the id and name of useitem (not slotitem). */
  const toSlotOrUseItem = (v) => (typeof v === "string" && v.startsWith("consumable")
    ? [Number(v.match(/_(\d+)$/)[1]), KC3Meta.useItemName(v.match(/_(\d+)$/)[1])]
    : KC3Master.slotitem(v));

  const loadPriorities = () => {
    let priorities = [];
    try {
      priorities = JSON.parse(localStorage.srAkashiPriorities || "[]");
    } catch (error) {
      priorities = [];
    }
    priorities = Array.isArray(priorities) ? priorities.map((v) => Number(v)).compact() : [];
    localStorage.srAkashiPriorities = JSON.stringify(priorities);
    return priorities;
  };

  // #endregion

  KC3Strategy2.components.Akashi = KC3Strategy2.loadComponent(
    "components/akashi/akashi.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
      },
      data: () => ({
        days: DAYS,
        dayName: DAYS[Date.getJstDate().getDay()],
        hideNotImprovable: false,
        showEquippedLocked: false,
        priorities: [],
        sortedIds: [],
        loaded: false,
        version: 0,
      }),
      computed: {
        dayLabels() {
          return DAYS.map((day, index) => Date.getDayName(index).toUpperCase());
        },
        items() {
          if (!this.loaded) {
            return [];
          }
          this.version; // jshint ignore:line
          return this.sortedIds.map((itemId) => this.buildItem(itemId));
        },
      },
      mounted() {
        this.upgrades = {};
        ConfigManager.load();
        this.showEquippedLocked = !!ConfigManager.sr_akashi_slock;
        const params = KC3Strategy2.utils.parseRoute().params;
        const day = (params.get("day") || "").toLowerCase();
        if (DAYS.includes(day)) {
          this.dayName = day;
        }
        this.viewMasterId = Number(params.get("id")) || 0;
        this.cancelLoad = KC3Strategy2.utils.afterPaint(() => {
          fetch("../../data/akashi.json")
            .then((response) => response.json())
            .then((upgrades) => {
              if (this.unmounted) return;
              this.upgrades = upgrades;
              this.reload();
              this.sortDay();
              this.loaded = true;
              this.scrollToItem();
            })
            .catch((error) => console.error("Failed to load akashi.json", error));
        });
      },
      beforeUnmount() {
        this.unmounted = true;
        this.cancelLoad();
      },
      methods: {
        /** Prepares latest player data. */
        reload() {
          PlayerManager.hq.load();
          PlayerManager.loadConsumables();
          PlayerManager.loadBases();
          KC3ShipManager.load();
          KC3GearManager.load();
          this.priorities = loadPriorities();
          const ships = new Set();
          const heldGearRosterIds = new Set();
          // Get API IDs of all player ships, remember all roster IDs of gears they hold
          Object.values(KC3ShipManager.list).forEach((ship) => {
            if (!ships.has(ship.masterId)) {
              ships.add(ship.masterId);
              ship.items.forEach((id) => heldGearRosterIds.add(id));
            }
          });
          // Get all roster IDs of planes held in LBAS
          PlayerManager.bases.forEach((landBase) => {
            landBase.planes.forEach((squad) => heldGearRosterIds.add(squad.api_slotid));
          });
          (PlayerManager.baseConvertingSlots || []).forEach((rosterId) => heldGearRosterIds.add(rosterId));
          // Get API IDs of all player gear
          const gears = new Set();
          const instances = {};
          Object.values(KC3GearManager.list).forEach((gear) => {
            gears.add(gear.masterId);
            const counts = instances[gear.masterId] = instances[gear.masterId] || {
              total: 0, star0: 0, star0_5: 0, star6_9: 0, starmax: 0,
              unequipped: 0, free: 0, freestar0: 0,
            };
            const held = heldGearRosterIds.has(gear.itemId);
            counts.id = gear.masterId;
            counts.total += 1;
            counts.star0 += (!gear.stars) & 1;
            counts.star0_5 += (!gear.stars || gear.stars < 6) & 1;
            counts.star6_9 += (gear.stars >= 6 && gear.stars < 10) & 1;
            counts.starmax += (gear.stars == 10) & 1;
            counts.unequipped += 1 & !held;
            counts.free += 1 & (!gear.lock && !held);
            counts.freestar0 += 1 & (!gear.stars && !gear.lock && !held);
          });
          this.ships = ships;
          this.gears = gears;
          this.instances = instances;
          this.version += 1;
        },
        /** Sort gears order by priorities, then category ID asc, master ID asc. */
        sortDay() {
          const priorities = this.priorities;
          this.sortedIds = Object.keys(this.upgrades[this.dayName] || {}).map((v) => Number(v))
            // Skip gears not in the master yet
            .filter((id) => KC3Master.slotitem(id))
            .sort((a, b) => {
              if (priorities.includes(a) || priorities.includes(b)) {
                if (!priorities.includes(a)) return 1;
                if (!priorities.includes(b)) return -1;
                return priorities.indexOf(a) - priorities.indexOf(b);
              }
              return (KC3Master.slotitem(a).api_type || [])[2] - (KC3Master.slotitem(b).api_type || [])[2]
                || a - b;
            });
        },
        syncRoute(params) {
          const url = new URL(window.location.href);
          url.search = "";
          url.hash = KC3Strategy2.utils.hashRoute("akashi", params);
          window.history.replaceState(null, "", url.href);
        },
        showDay(day) {
          this.dayName = day;
          this.viewMasterId = 0;
          this.syncRoute({ day });
          this.sortDay();
        },
        scrollToItem() {
          if (!this.viewMasterId) return;
          this.$nextTick(() => {
            const target = document.getElementById(`akashi-${this.dayName}-${this.viewMasterId}`);
            if (target) target.scrollIntoView();
          });
        },
        toggleEquippedLocked(event) {
          this.showEquippedLocked = event.target.checked;
          ConfigManager.load();
          ConfigManager.sr_akashi_slock = this.showEquippedLocked;
          ConfigManager.save();
          // To recheck consumable items if locked
          this.reload();
        },
        isHidden(item) {
          return this.hideNotImprovable && (item.disabled || item.insufficient
            || (!this.showEquippedLocked && item.equipped));
        },

        // #region PRIORITIES

        savePriorities() {
          localStorage.srAkashiPriorities = JSON.stringify(this.priorities);
        },
        /** Item keeps its place until the list is sorted again. */
        togglePriority(itemId) {
          if (this.priorities.includes(itemId)) {
            this.priorities = this.priorities.filter((id) => id !== itemId);
          } else {
            this.priorities.push(itemId);
          }
          this.savePriorities();
        },
        movePriority(itemId, step) {
          const index = this.sortedIds.indexOf(itemId);
          const neighborId = this.sortedIds[index + step];
          // If neighbor is not favorite, just sort the list again
          if (neighborId === undefined || !this.priorities.includes(neighborId)) {
            this.sortDay();
            return;
          }
          // Otherwise move item in priority list
          const from = this.priorities.indexOf(itemId);
          const to = this.priorities.indexOf(neighborId);
          this.priorities.splice(from, 1);
          this.priorities.splice(to, 0, itemId);
          this.savePriorities();
          this.sortedIds.splice(index, 1);
          this.sortedIds.splice(index + step, 0, itemId);
        },

        // #endregion

        // #region ITEM

        /** Consumed slotitem or useitem of one star line, with the owned count check. */
        consumedItem(consumedItem, amount) {
          if (Array.isArray(consumedItem)) {
            return {
              useitem: true,
              icon: KC3Meta.useitemIcon(consumedItem[0]),
              name: consumedItem[1],
              title: "[{0}] {1}".format(consumedItem[0], consumedItem[1]),
              cnt: "x" + toAmountStr(amount),
              // Check useitem instead of slotitem
              cntClass: (PlayerManager.getConsumableById(consumedItem[0] || 0) || 0) < amount ? "insufficient" : "",
            };
          }
          const counts = this.instances[consumedItem.api_id] || {};
          let cntClass = "";
          if (!this.instances[consumedItem.api_id] || counts.star0 < amount) {
            cntClass = "insufficient";
          } else if (counts.freestar0 < amount) {
            cntClass = "locked";
          }
          return {
            useitem: false,
            id: consumedItem.api_id,
            type3: consumedItem.api_type[3],
            icon: KC3Meta.itemIcon(consumedItem.api_type[3]),
            name: KC3Meta.gearName(consumedItem.api_name),
            title: "[{0}] {1}".format(consumedItem.api_id, KC3Meta.gearName(consumedItem.api_name)),
            cnt: "x" + toAmountStr(amount),
            cntTitle: "{0} (★+0 /total: {1} /{2})".format(counts.freestar0 || 0, counts.star0 || 0, counts.total || 0),
            cntClass,
          };
        },
        starLine(itemId, stars, label, res) {
          const consumables = PlayerManager.consumables;
          const counts = this.instances[itemId] || {};
          const line = {
            stars,
            label,
            labelTitle: counts["star" + stars] || 0,
            labelInsufficient: !counts["star" + stars],
            devmats: { val: toAmountStr(res[0]), cnt: "(" + toAmountStr(res[1]) + ")", insufficient: (consumables.devmats || 0) < res[1] },
            screws: { val: toAmountStr(res[2]), cnt: "(" + toAmountStr(res[3]) + ")", insufficient: (consumables.screws || 0) < res[2] },
            consumed: [],
            insufficient: false,
            locked: false,
          };
          line.insufficient = line.labelInsufficient || line.devmats.insufficient || line.screws.insufficient;
          const consumedResArr = Array.isArray(res[4]) ? res[4] : [[res[4], res[5]]];
          consumedResArr.forEach((resource) => {
            const [itemName, itemCount] = destructConsumeResource(resource[0], resource[1]);
            const consumedItem = itemName !== null && toSlotOrUseItem(itemName);
            if (!consumedItem) return;
            const consumed = this.consumedItem(consumedItem, itemCount);
            if (consumed.cntClass === "insufficient") {
              line.insufficient = true;
            } else if (consumed.cntClass === "locked") {
              if (this.showEquippedLocked) line.locked = true;
              else line.insufficient = true;
            }
            line.consumed.push(consumed);
          });
          return line;
        },
        /** One improvement way: materials, the star lines and the upgrade. */
        resourceBox(itemId, imp, dayIdx, improveCount) {
          const resArr = imp.resource || [[]];
          const reqShips = [];
          // Add some precondition ship icons as not check them yet
          if (improveCount > 1) {
            imp.req.forEach((reqArr) => {
              if (reqArr[0][dayIdx] && reqArr[1] && reqArr[1].length) {
                reqArr[1].forEach((reqShipId) => {
                  const remodel = WhoCallsTheFleetDb.getShipRemodel(reqShipId);
                  if (!remodel || !remodel.prev || reqArr[1].indexOf(remodel.prev) < 0) {
                    reqShips.push({ id: reqShipId, icon: KC3Meta.shipIcon(reqShipId, undefined, false) });
                  }
                });
              }
            });
          }
          const lastMaterial = PlayerManager.hq.lastMaterial || [];
          const material = {
            values: [0, 1, 2, 3].map((index) => toAmountStr(resArr[0][index])),
            insufficient: [0, 1, 2, 3].some((index) => lastMaterial[index] < resArr[0][index]),
          };
          const hasUpgrade = imp.upgrade && imp.upgrade[0] > 0 && !!KC3Master.slotitem(imp.upgrade[0]);
          const lines = STAR_LINES
            .filter(([stars]) => stars !== "max" || hasUpgrade)
            .map(([stars, label, index]) => this.starLine(itemId, stars, label, resArr[index] || []));
          let next = null;
          if (hasUpgrade) {
            const upgradedItem = KC3Master.slotitem(imp.upgrade[0]);
            const type3 = (upgradedItem.api_type || [])[3] || 0;
            next = {
              id: upgradedItem.api_id,
              type3,
              icon: KC3Meta.itemIcon(type3),
              name: KC3Meta.gearName(upgradedItem.api_name),
              title: "[{0}] {1}".format(upgradedItem.api_id, KC3Meta.gearName(upgradedItem.api_name)),
              stars: imp.upgrade[1] ? (imp.upgrade[1] >= 10 ? "max" : "+" + imp.upgrade[1]) : "",
            };
          }
          // The max line counts as insufficient when there is no upgrade
          const insufficientLines = lines.filter((line) => line.insufficient).length + (hasUpgrade ? 0 : 1);
          return {
            reqShips,
            material,
            lines,
            next,
            insufficient: material.insufficient || insufficientLines >= STAR_LINES.length,
          };
        },
        buildItem(itemId) {
          const dayName = this.dayName;
          const dayIdx = DAYS.indexOf(dayName);
          const shipList = this.upgrades[dayName][itemId] || [];
          const itemMst = KC3Master.slotitem(itemId);
          const itemName = KC3Meta.gearNameById(itemId);
          const type3 = (itemMst.api_type || [])[3] || 0;
          // If shipList is empty means all ships can upgrade this item
          const hasShip = shipList.length === 0 || shipList.some((shipId) => this.ships.has(shipId));
          // If player has this item, check for marking
          const hasGear = this.gears.has(itemId);
          const item = {
            id: itemId,
            domId: `akashi-${dayName}-${itemId}`,
            favorite: this.priorities.includes(itemId),
            icon: KC3Meta.itemIcon(type3),
            type3,
            name: itemName,
            title: "[{0}] {1}".format(itemId, itemName),
            ships: shipList.map((shipId) => ({
              id: shipId,
              icon: KC3Meta.shipIcon(shipId, undefined, false),
              name: KC3Meta.shipName(shipId),
              title: "[{0}] {1}".format(shipId, KC3Meta.shipName(shipId)),
            })),
            shipsTitle: "",
            // If doesn't have either ship or gear, show disabled red box
            disabled: !hasGear || !hasShip,
            // If all gear equipped, show yellow box
            equipped: hasGear && hasShip && !this.instances[itemId].unequipped,
            insufficient: false,
            resources: null,
          };
          const imps = WhoCallsTheFleetDb.getItemImprovement(itemId);
          if (Array.isArray(imps) && imps.length > 0) {
            const dbSecShips = [];
            const improveList = imps.filter((imp) => {
              let dowReq = false;
              imp.req.forEach((reqArr) => {
                // DOW check
                dowReq = dowReq || !Array.isArray(reqArr[0]) || !!reqArr[0][dayIdx];
                // Yet another has ship check on reqArr[1]
                if (reqArr[0][dayIdx] && Array.isArray(reqArr[1])) dbSecShips.push(...reqArr[1]);
              });
              return dowReq;
            });
            if (dbSecShips.length) {
              item.shipsTitle = "[{0}]".format(dbSecShips.join(","));
            }
            item.resources = improveList.map((imp) => this.resourceBox(itemId, imp, dayIdx, improveList.length));
            // If materials or all consumables insufficient, add a class to hide this item,
            // the last improvement way decides (classic behavior)
            const lastBox = item.resources[item.resources.length - 1];
            item.insufficient = hasGear && hasShip && !!lastBox && lastBox.insufficient;
          }
          return item;
        },

        // #endregion

        // #region LINKS

        openShip(masterId) {
          KC3Strategy2.utils.gotoPage("mstship", { id: masterId });
        },
        /** Alt-click shows the item on this day, otherwise opens the gear library. */
        openGear(masterId, event) {
          if (event.altKey) {
            this.viewMasterId = masterId;
            this.syncRoute({ day: this.dayName, id: masterId });
            this.scrollToItem();
          } else {
            KC3Strategy2.utils.gotoPage("mstgear", { id: masterId });
          }
        },
        openGearList(type3, masterId) {
          KC3Strategy2.utils.gotoPage("gears", { type: type3, id: masterId });
        },

        // #endregion
      },
    }
  );
})();
