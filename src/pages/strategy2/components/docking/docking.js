(() => {
  "use strict";
  /* global KC3Strategy2 */

  const EMPTY_ICON = "/assets/img/ui/empty.png";

  // #region DATA

  /**
   * Akashi coverage: ids of the ships in fleets whose flagship is a repair ship
   * (Akashi-class or Asahi Kai), as many as the equipped Repair Facilities allow.
   * Assumes `PlayerManager.fleets` is up-to-date.
   * @returns {number[]} Roster ids of the covered ships.
   */
  const getAnchoredShips = () => {
    const results = [];
    PlayerManager.fleets.forEach((fleet) => {
      const fs = fleet.ship(0);
      // check if fleet flagship is repair ship (Akashi-class or Asahi Kai)
      if (!fleet._canDoRepair(fs)) {
        return;
      }
      // count of equipped Repair Facility
      const repairCap = fleet._getRepairSlots();
      const coveredShipIds = fleet.ships
        .filter((id) => id !== -1)
        .slice(0, repairCap);
      results.push(...coveredShipIds);
    });
    return results;
  };

  /**
   * Fleet indexes that are on expedition or being forced back,
   * so their ships cannot be repaired for now.
   */
  const getExpeditionFleets = () => PlayerManager.fleets
    .map((fleet, index) => (fleet.mission[0] == 1 || fleet.mission[0] == 3 ? index : -1))
    .filter((index) => index >= 0);

  /**
   * Map one damaged ship to the data the list shows and sorts on.
   * @param {KC3Ship} shipObj - Ship from `KC3ShipManager`.
   * @param {Object} cachedDockingShips - Complete time of docking ships, keyed by "x{id}".
   */
  const mapShipDockingStatus = (shipObj, cachedDockingShips) => {
    const shipMaster = shipObj.master();
    const repairTime = shipObj.repairTime();
    const mappedObj = {
      id: shipObj.rosterId,
      masterId: shipObj.masterId,
      stype: shipMaster.api_stype,
      isCve: shipObj.isEscortLightCarrier(),
      ctype: shipMaster.api_ctype,
      sortId: shipMaster.api_sort_id,
      name: shipObj.name(),
      level: shipObj.level,
      levelClass: shipObj.levelClass(),
      equip: shipObj.items,
      slots: shipObj.slots,
      fleet: shipObj.onFleet(),
      hp: shipObj.hp[0],
      maxhp: shipObj.hp[1],
      damageStatus: shipObj.damageStatus(),
      repairDocking: repairTime.docking,
      repairAkashi: repairTime.akashi,
      docking: false,
    };
    // Update docking time
    const completeTime = cachedDockingShips["x" + mappedObj.id];
    if (typeof completeTime !== "undefined") {
      mappedObj.docking = true;
      // if we are repairing the ship, show remaining time instead
      const secToComplete = Math.floor((new Date(completeTime) - new Date()) / 1000);
      if (!isNaN(secToComplete)) {
        mappedObj.repairDocking = Math.max(0, secToComplete);
        // for docking ship, facility cannot be used
        mappedObj.repairAkashi = Infinity;
      } else {
        console.warn("Error while calculating remaining docking time", completeTime);
      }
    }
    // facility cannot repair chuuha / taiha 'd ships
    if (mappedObj.damageStatus === "chuuha"
      || mappedObj.damageStatus === "taiha") {
      mappedObj.repairAkashi = Infinity;
    }
    return mappedObj;
  };

  // #endregion

  // #region SORTERS

  const simple = (getter) => (l, r) => {
    const vl = getter(l);
    const vr = getter(r);
    return typeof vl === "string"
      ? vl.localeCompare(vr)
      : vl - vr;
  };

  const COMPARATORS = {
    id: simple((ship) => ship.id),
    name: simple((ship) => ship.name),
    type: simple((ship) => ship.stype),
    lv: simple((ship) => -ship.level),
    sortno: simple((ship) => ship.sortId),
    hp: simple((ship) => -ship.hp),
    status: simple((ship) => ship.hp / ship.maxhp),
    repair_docking: (a, b) => {
      let c = b.repairDocking - a.repairDocking;
      if (c === 0 || (!isFinite(a.repairDocking) && !isFinite(b.repairDocking))) {
        c = b.repairAkashi - a.repairAkashi;
      }
      return c;
    },
    repair_akashi: (a, b) => {
      let c = b.repairAkashi - a.repairAkashi;
      if (c === 0 || (!isFinite(a.repairAkashi) && !isFinite(b.repairAkashi))) {
        c = b.repairDocking - a.repairDocking;
      }
      return c;
    },
  };

  /**
   * The sorter, then sort no and id as tie breakers, all in the same direction.
   * @param {{name: string, reverse: boolean}} sorter
   */
  const makeComparator = (sorter) => {
    const names = [
      sorter.name,
      "sortno",
    ];
    if (sorter.name !== "id") {
      names.push("id");
    }
    const sign = sorter.reverse ? -1 : 1;
    return (l, r) => {
      for (const name of names) {
        const c = COMPARATORS[name](l, r);
        if (c) {
          return sign * c;
        }
      }
      return 0;
    };
  };

  // #endregion

  KC3Strategy2.components.Docking = KC3Strategy2.loadComponent(
    "components/docking/docking.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
      },
      data: () => ({
        sorter: {
          name: "repair_docking",
          reverse: false,
        },
        ships: [],
      }),
      mounted() {
        this.cancelLoad = KC3Strategy2.utils.afterPaint(() => this.reload());
      },
      beforeUnmount() {
        this.cancelLoad();
        $(this.$el).hideChildrenTooltips();
      },
      computed: {
        rows() {
          const isFullUsed = ConfigManager.info_ship_class_name
            && ConfigManager.sr_auto_width
            && $("#wrapper").width() >= 1000;
          return this.ships
            .slice()
            .sort(makeComparator(this.sorter))
            .map((ship, index) => ({
              id: ship.id,
              masterId: ship.masterId,
              level: ship.level,
              levelClass: ship.levelClass,
              damageStatus: ship.damageStatus,
              icon: ConfigManager.info_chuuha_icon
                ? KC3Ship.shipIcon(ship.masterId, ship.maxhp, ship.hp)
                : KC3Ship.shipIcon(ship.masterId),
              name: isFullUsed
                ? KC3Meta.term("ShipListFullNamePattern").format(KC3Meta.ctypeName(ship.ctype), ship.name)
                : ship.name,
              type: KC3Meta.stype(ship.stype, ConfigManager.info_stype_cve && ship.isCve),
              hpText: `${ship.hp} / ${ship.maxhp}`,
              hpWidth: parseInt(ship.hp / ship.maxhp * 100, 10),
              dockingText: String(ship.repairDocking).toHHMMSS(),
              akashiText: Number.isFinite(ship.repairAkashi)
                ? String(ship.repairAkashi).toHHMMSS()
                : "-",
              rowClass: [
                index % 2 === 0 ? "even" : "odd",
                this.indicatorClass(ship),
              ],
              equips: this.equipIcons(ship),
            }));
        },
      },
      watch: {
        rows() {
          this.$nextTick(() => this.setupTooltips());
        },
      },
      methods: {
        /** Loads latest states of ships and repair docks. */
        reload() {
          ConfigManager.load();
          PlayerManager.loadFleets();
          KC3ShipManager.load();
          const cachedDockingShips = PlayerManager.getCachedDockingShips();
          // For detecting ships in expedition fleets
          this.expeditionFleets = getExpeditionFleets();
          // For detecting ships covered by Akashi repairing
          this.anchoredShips = getAnchoredShips();
          // Prepare damaged ship list
          this.ships = Object.values(KC3ShipManager.list)
            // Exclude ship(s) that not exist in master to avoid render error
            .filter((shipObj) => KC3Master.ship(shipObj.masterId)
              && shipObj.hp[0] !== shipObj.hp[1])
            .map((shipObj) => mapShipDockingStatus(shipObj, cachedDockingShips));
          this.ships.forEach((ship) => {
            if (ship.damageStatus === "full"
              || ship.damageStatus === "dummy") {
              console.warn("Damage status shouldn't be full or dummy in this docking page", ship);
            }
          });
        },
        /** Mutually exclusive indicators: docking, then expedition, then Akashi repairing. */
        indicatorClass(ship) {
          if (ship.docking) {
            return "ship_docking";
          }
          if (ship.fleet > 0
            && this.expeditionFleets.includes(ship.fleet - 1)) {
            return "ship_expedition";
          }
          if (this.anchoredShips.includes(ship.id)
            && (ship.damageStatus === "normal" || ship.damageStatus === "shouha")) {
            return "ship_akashi_repairing";
          }
          return "";
        },
        /** List up equipment 5 slots (ex-slot not included). */
        equipIcons(ship) {
          const shipObj = KC3ShipManager.get(ship.id);
          return [1, 2, 3, 4, 5].map((num) => {
            const slotSize = ship.slots[num - 1];
            const gearId = ship.equip[num - 1];
            if (gearId > -1) {
              const gear = KC3GearManager.get(gearId);
              if (gear.isDummy()) {
                return { num, dummy: true };
              }
              return {
                num,
                icon: KC3Meta.itemIcon(gear.master().api_type[3]),
                title: gear.htmlTooltip(slotSize, shipObj),
                masterId: gear.master().api_id,
              };
            }
            // nothing equipped, show slot capacity instead if possible
            return {
              num,
              slotText: slotSize > 0 ? slotSize : "",
            };
          });
        },
        sortBy(name) {
          if (this.sorter.name === name) {
            this.sorter.reverse = !this.sorter.reverse;
          } else {
            this.sorter = {
              name,
              reverse: false,
            };
          }
        },
        pageLabel(index) {
          return KC3Meta.term("ShipListPageNoPattern").format(Math.ceil((1 + index) / 10));
        },
        setupTooltips() {
          const list = this.$refs.list;
          if (!list) {
            return;
          }
          // Damaged ships are few, so reading each name width is fine here
          list.querySelectorAll(".ship_name").forEach((name) => {
            if (name.scrollWidth > name.clientWidth) {
              name.setAttribute("title", name.textContent);
            } else {
              name.removeAttribute("title");
            }
          });
          $(list).createChildrenTooltips();
        },
        openShip(masterId) {
          KC3Strategy2.utils.gotoPage("mstship", { id: masterId });
        },
        openGear(masterId) {
          KC3Strategy2.utils.gotoPage("mstgear", { id: masterId });
        },
        iconFallback(event) {
          event.target.src = EMPTY_ICON;
        },
      },
    }
  );
})();
