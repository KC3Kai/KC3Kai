(() => {
  "use strict";
  /* global KC3Strategy2 */

  const Constants = KC3Strategy2.akashiConstants;
  const WEEKDAY_KEYS = KC3Strategy2.constants.WEEKDAY_KEYS;
  const {
    toAmountStr,
    destructConsumeResource,
    toSlotOrUseItem,
    loadPriorities,
    loadRecent,
    saveRecent,
  } = KC3Strategy2.akashiUtils;

  KC3Strategy2.components.Akashi = KC3Strategy2.loadComponent(
    "components/akashi/akashi.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
        "ship-picker": KC3Strategy2.components.ShipPicker,
        "gear-picker": KC3Strategy2.components.GearPicker,
      },
      data: () => ({
        dayName: WEEKDAY_KEYS[Date.getJstDate().getDay()],
        /** The day came from the route or a day click; today (JST) stays out of the route. */
        dayPicked: false,
        hideNotImprovable: false,
        showEquippedLocked: false,
        priorities: [],
        sortedIds: [],
        loaded: false,
        version: 0,
        /** Picked helper ship master id, 0 = any. */
        helperId: 0,
        /** Picked gear master id, 0 = any. */
        gearId: 0,
        /** The helper follows the 2nd ship of fleet 1 until the user picks one. */
        helperFollowsFleet: true,
        fleetHelperId: 0,
        /** Picker master ids, built once after akashi.json loads. */
        helperIds: [],
        gearIds: [],
        /** Recent picked ids, newest first (`srAkashi`). */
        helperRecent: [],
        gearRecent: [],
      }),
      computed: {
        /** Weekday tabs, Monday first. */
        weekdays() {
          return KC3Strategy2.constants.WEEKDAY_ORDER.map((index) => ({
            day: WEEKDAY_KEYS[index],
            index,
            label: Date.getDayName(index).toUpperCase(),
          }));
        },
        /** Ids of the day that pass the helper and gear filters: rows are built only for these. */
        filteredIds() {
          const dayList = this.upgrades[this.dayName] || {};
          return this.sortedIds.filter((itemId) => {
            const ships = dayList[itemId] || [];
            return (!this.gearId || itemId === this.gearId)
              && (!this.helperId || !ships.length || ships.includes(this.helperId));
          });
        },
        items() {
          if (!this.loaded) {
            return [];
          }
          this.version; // eslint-disable-line no-unused-expressions
          return this.filteredIds.map((itemId) => this.buildItem(itemId));
        },
        /** Rows left after the filters and Improvable only. */
        visibleCount() {
          return this.items.filter((item) => !this.isHidden(item)).length;
        },
      },
      mounted() {
        this.upgrades = {};
        ConfigManager.load();
        this.showEquippedLocked = !!ConfigManager.sr_akashi_slock;
        const recent = loadRecent();
        this.helperRecent = recent.helper;
        this.gearRecent = recent.gear;
        const params = KC3Strategy2.utils.parseRoute().params;
        const day = (params.get("day") || "").toLowerCase();
        if (WEEKDAY_KEYS.includes(day)) {
          this.dayName = day;
          this.dayPicked = true;
        }
        const routeHelperId = Number(params.get("helper_id")) || 0;
        const routeGearId = Number(params.get("gear_id")) || 0;
        window.addEventListener("focus", this.onFocus);
        this.cancelLoad = KC3Strategy2.utils.afterPaint(() => {
          fetch("../../data/akashi.json")
            .then((response) => response.json())
            .then((upgrades) => {
              if (this.unmounted) return;
              this.upgrades = upgrades;
              this.reload();
              this.buildPickerIds();
              this.fleetHelperId = this.readFleetHelper();
              this.gearId = this.gearIds.includes(routeGearId) ? routeGearId : 0;
              // A known ship in the route wins over the fleet
              if (routeHelperId && KC3Master.ship(routeHelperId)) {
                this.helperId = routeHelperId;
                this.helperFollowsFleet = false;
              } else if (this.gearId) {
                // Opened for one gear: show all its helpers, do not fill in the fleet ship
                this.helperFollowsFleet = false;
              } else {
                this.helperId = this.fleetHelperId;
              }
              this.addHelperId(this.helperId);
              this.sortDay();
              this.loaded = true;
              this.syncRoute();
            })
            .catch((error) => console.error("Failed to load akashi.json", error));
        });
      },
      beforeUnmount() {
        this.unmounted = true;
        this.cancelLoad();
        window.removeEventListener("focus", this.onFocus);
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
            // amount of every single level, for costs different from others in the same range
            counts.byLevel = counts.byLevel || {};
            counts.byLevel[gear.stars || 0] = (counts.byLevel[gear.stars || 0] || 0) + 1;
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
        /**
         * Write day, helper_id and gear_id to the route; zero ids are left out.
         * A helper that follows the fleet and a day not picked stay out: a remount would read them as picks.
         */
        syncRoute() {
          const params = {};
          if (this.dayPicked) params.day = this.dayName;
          if (this.helperId && !this.helperFollowsFleet) params.helper_id = this.helperId;
          if (this.gearId) params.gear_id = this.gearId;
          KC3Strategy2.utils.replaceRoute("akashi", params);
        },
        /** Filters stay on a day change; Alt-click also clears the gear filter. */
        showDay(day, event) {
          this.dayName = day;
          this.dayPicked = true;
          if (event && event.altKey) {
            this.gearId = 0;
          }
          this.syncRoute();
          this.sortDay();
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

        // #region FILTERS

        /**
         * Ids of every regular ship (any ship can be the 2nd one; a ship that is
         * no helper finds no items) and every known gear in akashi.json, all days.
         */
        buildPickerIds() {
          const gearIds = new Set();
          WEEKDAY_KEYS.forEach((day) => {
            Object.keys(this.upgrades[day] || {}).forEach((itemId) => gearIds.add(Number(itemId)));
          });
          this.helperIds = Object.keys(KC3Master.all_ships(false, false))
            .map(Number)
            .filter((shipId) => KC3Master.isRegularShip(shipId));
          this.gearIds = [...gearIds].filter((itemId) => KC3Master.slotitem(itemId));
        },
        /** Add a ship that is no helper in akashi.json, so the picker can show it. */
        addHelperId(shipId) {
          if (!shipId || !KC3Master.ship(shipId) || this.helperIds.includes(shipId)) {
            return;
          }
          this.helperIds = this.helperIds.concat(shipId);
        },
        /** Master id of the 2nd ship of fleet 1, or 0. */
        readFleetHelper() {
          PlayerManager.loadFleets();
          const fleet = PlayerManager.fleets[0];
          const rosterId = fleet && Array.isArray(fleet.ships) ? fleet.ships[1] : -1;
          if (rosterId <= 0 || !rosterId) {
            return 0;
          }
          let ship = KC3ShipManager.get(rosterId);
          // A ship got after the page load is not in the list yet
          if (!ship.masterId) {
            KC3ShipManager.load();
            ship = KC3ShipManager.get(rosterId);
          }
          return ship.masterId || 0;
        },
        /** Back on the tab: follow a new 2nd ship of fleet 1, without a full reload. */
        onFocus() {
          if (!this.loaded || !this.helperFollowsFleet) {
            return;
          }
          const shipId = this.readFleetHelper();
          if (shipId === this.fleetHelperId) {
            return;
          }
          this.fleetHelperId = shipId;
          this.addHelperId(shipId);
          this.helperId = shipId;
          this.syncRoute();
        },
        /** Picker pick or clear (0); a pick also goes to the recent list. */
        setHelper(shipId) {
          this.helperId = shipId;
          this.helperFollowsFleet = false;
          this.helperRecent = KC3Strategy2.utils.pushRecent(this.helperRecent, shipId, KC3Strategy2.constants.PICKER_OPTIONS_MAX);
          saveRecent(this.helperRecent, this.gearRecent);
          this.syncRoute();
        },
        /** Picker pick, clear (0) or Alt-click on a gear icon; a pick also goes to the recent list. */
        setGear(itemId) {
          this.gearId = itemId;
          this.gearRecent = KC3Strategy2.utils.pushRecent(this.gearRecent, itemId, KC3Strategy2.constants.PICKER_OPTIONS_MAX);
          saveRecent(this.helperRecent, this.gearRecent);
          this.syncRoute();
        },

        // #endregion

        // #region PRIORITIES

        savePriorities() {
          localStorage.setObject("srAkashiPriorities", this.priorities);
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
        /**
         * Costs of some levels are different from others in the same range, eg: extra items consumed since +7,
         * they are shown in additional lines after the line of their range, grouped by the same costs.
         */
        levelLines(itemId, imp, resArr) {
          const groups = [];
          Object.keys(imp.levels || {}).map(Number).sort((a, b) => a - b).forEach((level) => {
            const row = imp.levels[level];
            const last = groups[groups.length - 1];
            // null means extra items consumed but unknown yet
            if (!(Array.isArray(row) || row === null) || level < 0 || level > 9) return;
            if (last && last.to === level - 1 && (level < 6) === (last.from < 6)
              && JSON.stringify(last.row) === JSON.stringify(row)) {
              last.to = level;
            } else {
              groups.push({ from: level, to: level, row });
            }
          });
          return groups.map((group) => {
            const single = group.from === group.to;
            const stars = single ? String(group.from) : "{0}_{1}".format(group.from, group.to);
            const counts = this.instances[itemId];
            if (counts) {
              counts["star" + stars] = 0;
              for (let level = group.from; level <= group.to; level++) {
                counts["star" + stars] += (counts.byLevel || {})[level] || 0;
              }
            }
            const label = "\u2605+" + (single ? group.from : "{0}~+{1}".format(group.from, group.to));
            const rangeRow = resArr[group.from < 6 ? 1 : 2] || [];
            const isUnknown = group.row === null;
            if (isUnknown) group.row = rangeRow;
            const line = this.starLine(itemId, stars, label, group.row);
            line.range = group.from < 6 ? "0_5" : "6_9";
            line.unknown = isUnknown;
            // Only show what are different from the line of range, mostly extra consumed items
            const toItems = (row) => (Array.isArray(row[4]) ? row[4] : [[row[4], row[5]]])
              .filter((res) => destructConsumeResource(res[0], res[1])[0] !== null);
            const rangeItems = toItems(rangeRow).map((res) => JSON.stringify(res));
            const levelItems = toItems(group.row);
            const isExtra = levelItems.map((res) => !rangeItems.includes(JSON.stringify(res)));
            // those consuming extra items only will share one compact line
            line.extraOnly = isExtra.filter(Boolean).length === levelItems.length - rangeItems.length
              && [0, 1, 2, 3].every((index) => group.row[index] === rangeRow[index]);
            if (line.extraOnly) {
              line.consumed = line.consumed.filter((_, index) => isExtra[index]);
              line.label = "\u2605+" + (single ? group.from : "{0}~{1}".format(group.from, group.to));
            }
            return line;
          });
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
          const maxLevel = imp.max_level || 11;
          // Costs unknown at all means improvement of these levels not opened by game yet
          const isClosed = ([stars, label, index]) => stars !== "max" && parseInt(stars[0]) >= maxLevel;
          const closedLineCount = Constants.STAR_LINES.filter(isClosed).length;
          const lines = Constants.STAR_LINES
            .filter(([stars]) => stars !== "max" || hasUpgrade)
            .filter((starLine) => !isClosed(starLine))
            .map(([stars, label, index]) => this.starLine(itemId, stars, label, resArr[index] || []));
          // Only the first part of improvement opened by game, eg: up to +4
          for (let i = 0; i < lines.length; i++) {
            if (!lines[i].stars || lines[i].stars == "max") continue;
            const group = [parseInt(lines[i].stars[0]), parseInt(lines[i].stars[2])];
            if (group[0] < maxLevel && group[1] + 1 >= maxLevel) {
              lines[i].label = "\u2605+{0}~+{1}".format(group[0], maxLevel - 1);
              // Gears reached the max level can not be improved any more
              const byLevel = (this.instances[itemId] || {}).byLevel || {};
              const owned = Object.keys(byLevel)
                .filter((level) => level >= group[0] && level < maxLevel)
                .reduce((sum, level) => sum + byLevel[level], 0);
              lines[i].labelTitle = owned;
              if (!owned) {
                lines[i].labelInsufficient = true;
                lines[i].insufficient = true;
              }
              lines.splice(i + 1, 0, {
                stars: "maxlevel",
                extras: [],
                note: "max \u2605+" + maxLevel,
                insufficient: false,
                locked: false,
              });
              break;
            }
          }
          const rangeLineCount = lines.filter((line) => !line.extras).length;
          this.levelLines(itemId, imp, resArr).forEach((levelLine) => {
            // after the line of its range and lines of lower levels in the same range
            let index = lines.findIndex((line) => line.stars === levelLine.range);
            while (index + 1 < lines.length && lines[index + 1].range === levelLine.range) index++;
            if (!levelLine.extraOnly) {
              lines.splice(index + 1, 0, levelLine);
            } else if (lines[index].extras) {
              lines[index].extras.push(levelLine);
            } else {
              lines.splice(index + 1, 0, {
                stars: "extras" + levelLine.range,
                range: levelLine.range,
                extras: [levelLine],
                insufficient: false,
                locked: false,
              });
            }
          });
          // compact lines of extra items never count
          const fullLineCount = lines.filter((line) => !line.extras).length;
          let next = null;
          if (hasUpgrade) {
            const upgradedItem = KC3Master.slotitem(imp.upgrade[0]);
            const type3 = (upgradedItem.api_type || [])[3] || 0;
            next = {
              id: upgradedItem.api_id,
              icon: KC3Meta.itemIcon(type3),
              name: KC3Meta.gearName(upgradedItem.api_name),
              title: "[{0}] {1}".format(upgradedItem.api_id, KC3Meta.gearName(upgradedItem.api_name)),
              stars: imp.upgrade[1] ? (imp.upgrade[1] >= 10 ? "max" : "+" + imp.upgrade[1]) : "",
            };
          }
          // The max line counts as insufficient when there is no upgrade, so do lines of levels not opened
          const insufficientLines = lines.filter((line) => line.insufficient).length
            + (hasUpgrade ? 0 : 1)
            + closedLineCount;
          return {
            reqShips,
            material,
            lines,
            next,
            insufficient: material.insufficient
              || insufficientLines >= Constants.STAR_LINES.length + fullLineCount - rangeLineCount,
          };
        },
        buildItem(itemId) {
          const dayName = this.dayName;
          const dayIdx = WEEKDAY_KEYS.indexOf(dayName);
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
        /** Alt-click filters the list to this gear, otherwise opens the gear library. */
        openGear(masterId, event) {
          if (event.altKey && this.gearIds.includes(masterId)) {
            this.setGear(masterId);
          } else {
            KC3Strategy2.utils.gotoPage("mstgear", { id: masterId });
          }
        },
        openGearList(masterId) {
          KC3Strategy2.utils.gotoPage("gears", { id: masterId });
        },

        // #endregion
      },
    }
  );
})();
