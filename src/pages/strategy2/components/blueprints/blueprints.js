(() => {
  "use strict";
  /* global KC3Strategy2 */

  /**
   * Remodel materials the list supports: useitem icon id and remodel info field,
   * in the order the classic tab lists them.
   */
  const MATERIALS = [
    [58, "blueprint"],
    [65, "catapult"],
    [78, "report"],
    [75, "gunmat"],
    [77, "airmat"],
    [94, "armmat"],
    [100, "techmat"],
    [701, "boiler"],
    [104, "arsenalmat"],
    [702, "slosmax"],
    [703, "t21radars4"],
    [704, "t22radars4"],
  ];
  /** Tooltip order: the arsenal material after the radars, then screws, devmats and torches. */
  const TOOLTIP_ITEMS = [
    [58, "blueprint"],
    [65, "catapult"],
    [78, "report"],
    [75, "gunmat"],
    [77, "airmat"],
    [94, "armmat"],
    [100, "techmat"],
    [701, "boiler"],
    [702, "slosmax"],
    [703, "t21radars4"],
    [704, "t22radars4"],
    [104, "arsenalmat"],
    ["/assets/img/client/screws.png", "screw"],
    ["/assets/img/client/devmat.png", "devmat"],
    ["/assets/img/client/ibuild.png", "torch"],
  ];

  // #region DATA

  const hasMaterial = (remodelInfo) => MATERIALS.some(([, field]) => remodelInfo[field]);

  /**
   * Adds the remodel materials of the given forms, marks the ones possibly used.
   * @param {Object} mappedObj - ship data
   * @param {number[]} remodelFormIds - forms whose remodel info is listed
   * @param {number} ownedMasterId - owned form for the "all ships" view
   */
  const attachRemodelMaterials = (mappedObj, remodelFormIds = [], ownedMasterId = 0) => {
    const remodelGroup = RemodelDb.remodelGroup(mappedObj.masterId);
    mappedObj.materials = [];
    mappedObj.materialsUsed = 0;
    remodelFormIds.forEach((masterId) => {
      const remodelInfo = RemodelDb.remodelInfo(masterId);
      if (!remodelInfo) return;
      // Check and mark possibly used material
      const isUsed = remodelGroup.indexOf(ownedMasterId || mappedObj.masterId)
        >= remodelGroup.indexOf(remodelInfo.ship_id_to);
      MATERIALS.forEach(([icon, field]) => {
        if (remodelInfo[field]) {
          mappedObj.materials.push({ icon, info: remodelInfo, used: isUsed });
          mappedObj.materialsUsed += isUsed;
        }
      });
    });
    return mappedObj;
  };

  const mapOwnedShip = (shipObj) => {
    const shipMaster = shipObj.master();
    return attachRemodelMaterials({
      id: shipObj.rosterId,
      masterId: shipObj.masterId,
      stype: shipMaster.api_stype,
      isCve: shipObj.isEscortLightCarrier(),
      ctype: shipMaster.api_ctype,
      sortId: shipMaster.api_sort_id,
      name: shipObj.name(),
      level: shipObj.level,
      levelClass: shipObj.levelClass(),
      locked: shipObj.lock,
    }, RemodelDb.remodelGroup(shipObj.masterId));
  };

  const shipListFromRemodelDb = () => Object.values(RemodelDb._db.remodelInfo)
    .filter(hasMaterial)
    .map((remodelInfo) => {
      const shipMaster = KC3Master.ship(remodelInfo.ship_id_from);
      const shipData = {
        id: remodelInfo.ship_id_from,
        masterId: remodelInfo.ship_id_from,
        stype: shipMaster.api_stype,
        isCve: shipMaster.api_stype === 7 && (shipMaster.api_tais || [])[0] > 0,
        ctype: shipMaster.api_ctype,
        sortId: shipMaster.api_sort_id,
        name: KC3Meta.shipName(shipMaster.api_id),
        level: remodelInfo.level,
        levelClass: "",
        locked: 1,
      };
      const remodelFormIds = RemodelDb.remodelGroup(remodelInfo.ship_id_to);
      const ownedMasterId = KC3ShipManager.find(
        (ship) => remodelFormIds.indexOf(ship.masterId) >= remodelFormIds.indexOf(remodelInfo.ship_id_to)
      ).length > 0 ? remodelInfo.ship_id_to : 0;
      return attachRemodelMaterials(shipData, [shipData.masterId], ownedMasterId);
    });

  /** Material count needed by one remodel info entry. */
  const materialAmount = (material) => {
    const entry = MATERIALS.find(([icon]) => icon === material.icon);
    return entry ? material.info[entry[1]] : 1;
  };

  /** Owned amount of one material. */
  const ownedAmount = (icon) => {
    const consumables = PlayerManager.consumables;
    switch (Number(icon)) {
      case 58: return consumables.blueprints;
      case 65: return consumables.protoCatapult;
      case 75: return consumables.newArtilleryMaterial;
      case 77: return consumables.newAviationMaterial;
      case 94: return consumables.newArmamentMaterial;
      case 100: return consumables.overseaTechMaterial;
      case 104: return consumables.arsenalMaterial;
      case 78: return consumables.actionReport;
      // a slotitem mapped to 701 (former 899/902) as a special useitem
      case 701: return KC3GearManager.count((g) => g.masterId === 87);
      // mapped skilled lookouts stars +10
      case 702: return KC3GearManager.count((g) => g.masterId === 129 && g.stars >= 10);
      // mapped T21 air radar stars >=4
      case 703: return KC3GearManager.count((g) => g.masterId === 30 && g.stars >= 4);
      // mapped T22 surface radar stars >=4
      case 704: return KC3GearManager.count((g) => g.masterId === 28 && g.stars >= 4);
      default: return 0;
    }
  };

  /** HTML tooltip of one remodel: ships, level, ammo and steel, then the materials. */
  const buildMaterialTooltip = (remodelInfo) => {
    const shipImg = (id) => `<img src="${KC3Meta.shipIcon(id)}" class="shipiconimg" style="width:18px;height:18px;margin-right:2px;vertical-align:bottom">`;
    const itemImg = (src, value) => `<img src="${src}" style="width:15px;height:15px;margin-right:2px;vertical-align:top"><span style="margin-right:10px">${value}</span>`;
    const lines = [
      shipImg(remodelInfo.ship_id_from)
        + `<span>${KC3Meta.shipName(remodelInfo.ship_id_from)}</span>`
        + `<img src="/assets/img/ui/arrow.png" style="vertical-align:text-top;margin:0 5px">`
        + shipImg(remodelInfo.ship_id_to)
        + `<span>${KC3Meta.shipName(remodelInfo.ship_id_to)}</span>`,
      `<span style="margin-right:10px">${KC3Meta.term("LevelShort")} ${remodelInfo.level}</span>`
        + itemImg("/assets/img/client/ammo.png", remodelInfo.ammo)
        + itemImg("/assets/img/client/steel.png", remodelInfo.steel),
      TOOLTIP_ITEMS
        .filter(([, field]) => remodelInfo[field])
        .map(([icon, field]) => itemImg(typeof icon === "number" ? KC3Meta.useitemIcon(icon) : icon, remodelInfo[field]))
        .join(""),
    ];
    return lines.map((line) => `<div>${line}</div>`).join("");
  };

  // #endregion

  // #region SORTERS

  const simple = (getter) => (l, r) => {
    const vl = getter(l);
    const vr = getter(r);
    return typeof vl === "string" ? vl.localeCompare(vr) : vl - vr;
  };

  const COMPARATORS = {
    id: simple((ship) => ship.id),
    name: simple((ship) => ship.name),
    type: simple((ship) => ship.stype),
    lv: simple((ship) => -ship.level),
    sortno: simple((ship) => ship.sortId),
    materials: (ls, rs) => (rs.materials.length - rs.materialsUsed)
      - (ls.materials.length - ls.materialsUsed)
      || rs.materials.length - ls.materials.length
      || ls.id - rs.id,
  };

  /** The sorter, then sort no and id as tie breakers, all in the same direction. */
  const makeComparator = (sorter) => {
    const names = [sorter.name, "sortno"];
    if (sorter.name !== "id") {
      names.push("id");
    }
    const sign = sorter.reverse ? -1 : 1;
    return (l, r) => {
      for (const name of names) {
        const c = COMPARATORS[name](l, r);
        if (c) return sign * c;
      }
      return 0;
    };
  };

  // #endregion

  KC3Strategy2.components.Blueprints = KC3Strategy2.loadComponent(
    "components/blueprints/blueprints.html",
    {
      data: () => ({
        helpVisible: false,
        viewType: "owned",
        hideUnlock: false,
        hideDupe: false,
        hideCompleted: false,
        sorter: { name: "lv", reverse: false },
        loaded: false,
        version: 0,
      }),
      computed: {
        filteredShips() {
          if (!this.loaded) {
            return [];
          }
          this.version; // jshint ignore:line
          const list = this.viewType === "all" ? this.allShips : this.ownedShips;
          const owned = this.viewType === "owned";
          return list.filter((ship) => {
            if (!ship.materials.length) return false;
            if (!owned) return true;
            if (this.hideUnlock && !ship.locked) return false;
            if (this.hideDupe) {
              const dupeShips = list.filter((s) => ship.id !== s.id
                && RemodelDb.originOf(ship.masterId) === RemodelDb.originOf(s.masterId));
              if (dupeShips.length) {
                const dupeRemodelLevels = dupeShips.map((s) => RemodelDb.remodelGroup(s.masterId).indexOf(s.masterId));
                const thisRemodelLevel = RemodelDb.remodelGroup(ship.masterId).indexOf(ship.masterId);
                if (thisRemodelLevel < Math.max(...dupeRemodelLevels)) return false;
              }
            }
            if (this.hideCompleted && !ship.materials.some((m) => !m.used)) return false;
            return true;
          }).sort(makeComparator(this.sorter));
        },
        rows() {
          const limited = this.viewType === "all";
          return this.filteredShips.map((ship, index) => {
            const firstMaterial = ship.materials[0];
            return {
              id: ship.id,
              masterId: ship.masterId,
              rowClass: index % 2 === 0 ? "even" : "odd",
              icon: KC3Ship.shipIcon(ship.masterId),
              name: ship.name,
              type: KC3Meta.stype(ship.stype, ConfigManager.info_stype_cve && ship.isCve),
              level: ship.level,
              levelClass: ship.levelClass,
              // Heart-lock mode 2: mark the unlocked ships only
              unlocked: !ship.locked,
              materials: ship.materials.map((material) => ({
                icon: KC3Meta.useitemIcon(material.icon),
                name: KC3Meta.useItemName(material.icon),
                used: material.used,
                from: material.info.ship_id_from,
              })),
              remodelTo: limited && firstMaterial ? {
                masterId: firstMaterial.info.ship_id_to,
                icon: KC3Meta.shipIcon(firstMaterial.info.ship_id_to),
                name: KC3Meta.shipName(firstMaterial.info.ship_id_to),
              } : null,
            };
          });
        },
        summary() {
          const shipList = this.filteredShips;
          // Count total and used remodel materials
          const total = {};
          const used = {};
          shipList.forEach((ship) => ship.materials.forEach((material) => {
            const amount = materialAmount(material);
            total[material.icon] = (total[material.icon] || 0) + amount;
            if (material.used) used[material.icon] = (used[material.icon] || 0) + amount;
          }));
          const items = [];
          const owned = [];
          // Show total results and owned materials
          Object.keys(total).forEach((icon) => {
            const item = { icon: KC3Meta.useitemIcon(icon), title: KC3Meta.useItemName(icon) };
            items.push(Object.assign({ text: "x{0}/{1}".format(total[icon] - (used[icon] || 0), total[icon]) }, item));
            if (Number(icon) === 58) {
              owned.push({ icon: KC3Meta.useitemIcon(57), title: KC3Meta.useItemName(57), text: "x" + (PlayerManager.consumables.medals || 0) });
            }
            owned.push(Object.assign({ text: "x" + (ownedAmount(icon) || 0) }, item));
          });
          return { shipCount: "x" + shipList.length, items, owned };
        },
      },
      watch: {
        rows() {
          this.$nextTick(() => this.setupTooltips());
        },
      },
      mounted() {
        const params = KC3Strategy2.utils.parseRoute().params;
        this.viewType = params.get("view") === "all" ? "all" : "owned";
        this.hideUnlock = params.get("locked") === "1";
        this.hideDupe = params.get("nodupe") === "1";
        this.hideCompleted = params.get("nocompleted") === "1";
        this.sorter = { name: this.viewType === "all" ? "type" : "lv", reverse: false };
        this.cancelLoad = KC3Strategy2.utils.afterPaint(() => this.reload());
      },
      beforeUnmount() {
        this.cancelLoad();
        $(this.$el).hideChildrenTooltips();
      },
      methods: {
        /** Loads latest player or game data if needed. */
        reload() {
          PlayerManager.loadConsumables();
          KC3ShipManager.load();
          KC3GearManager.load();
          this.ownedShips = Object.values(KC3ShipManager.list)
            .filter((shipObj) => KC3Master.ship(shipObj.masterId))
            .map(mapOwnedShip);
          this.allShips = shipListFromRemodelDb();
          this.loaded = true;
          this.version += 1;
        },
        /** Keeps the view and filters in the hash, no remount. */
        syncRoute() {
          const query = {};
          if (this.viewType === "all") query.view = "all";
          if (this.hideUnlock) query.locked = 1;
          if (this.hideDupe) query.nodupe = 1;
          if (this.hideCompleted) query.nocompleted = 1;
          const url = new URL(window.location.href);
          url.search = "";
          url.hash = KC3Strategy2.utils.hashRoute("blueprints", query);
          window.history.replaceState(null, "", url.href);
        },
        setViewType(viewType) {
          this.viewType = viewType;
          this.sorter = { name: viewType === "all" ? "type" : "lv", reverse: false };
          this.syncRoute();
        },
        toggleFilter(name) {
          this[name] = !this[name];
          this.syncRoute();
        },
        sortBy(name) {
          if (this.sorter.name === name) {
            this.sorter.reverse = !this.sorter.reverse;
          } else {
            this.sorter = { name, reverse: false };
          }
        },
        openShip(masterId) {
          KC3Strategy2.utils.gotoPage("mstship", { id: masterId });
        },
        setupTooltips() {
          $(this.$el).find(".need_materials .icon[data-from]").each(function () {
            const from = Number(this.dataset.from);
            $(this).lazyTooltip(() => buildMaterialTooltip(RemodelDb.remodelInfo(from)), { content: $.lazyTooltipContentRaw });
          });
        },
      },
    }
  );
})();
