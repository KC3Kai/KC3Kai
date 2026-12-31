(() => {
  "use strict";
  /* global KC3Strategy2 */

  const Utils = KC3Strategy2.blueprintsUtils;

  KC3Strategy2.components.Blueprints = KC3Strategy2.loadComponent(
    "components/blueprints/blueprints.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
      },
      data: () => ({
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
          this.version; // eslint-disable-line no-unused-expressions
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
          }).sort(KC3Strategy2.utils.makeComparator(Utils.COMPARATORS, [
            this.sorter.name,
            "sortno",
            "id",
          ], this.sorter.reverse));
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
            const amount = Utils.materialAmount(material);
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
            owned.push(Object.assign({ text: "x" + (Utils.ownedAmount(icon) || 0) }, item));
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
            .map(Utils.mapOwnedShip);
          this.allShips = Utils.shipListFromRemodelDb();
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
          KC3Strategy2.utils.replaceRoute("blueprints", query);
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
          this.sorter = KC3Strategy2.utils.toggleSorter(this.sorter, name);
        },
        openShip(masterId) {
          KC3Strategy2.utils.gotoPage("mstship", { id: masterId });
        },
        setupTooltips() {
          KC3Strategy2.utils.componentTooltip(
            $(this.$el).find(".need_materials .icon[data-from]"),
            KC3Strategy2.components.RemodelTip,
            (element) => Utils.materialTipProps(RemodelDb.remodelInfo(Number(element.dataset.from)))
          );
        },
      },
    }
  );
})();
