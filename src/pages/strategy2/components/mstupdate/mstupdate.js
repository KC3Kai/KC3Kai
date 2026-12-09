(() => {
  "use strict";
  /* global KC3Strategy2, KC3Master, KC3Meta, ConfigManager, PlayerManager */

  const Constants = KC3Strategy2.mstupdateConstants;

  /** Version query of a ship graph, empty when the graph has no version. */
  const graphVersion = (shipId) => (KC3Master.graph(shipId).api_version || [])[0];

  KC3Strategy2.components.Mstupdate = KC3Strategy2.loadComponent(
    "components/mstupdate/mstupdate.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
      },
      data: () => ({
        devOnly: !!ConfigManager.devOnlyPages,
        newShips: [],
        newAbyssals: [],
        newGears: [],
        newCgs: [],
        archivedCgs: [],
        iconsVisible: false,
        allShips: [],
        moreVisible: true,
      }),
      created() {
        this.alive = true;
        this.cancelLoad = null;
        this.allFrame = 0;
        this.listedShipId = 1;
        this.gameServer = PlayerManager.hq.getServer();
      },
      mounted() {
        // The page title and sections paint first, the master data check follows
        this.cancelLoad = KC3Strategy2.utils.afterPaint(() => this.loadUpdates());
      },
      beforeUnmount() {
        this.alive = false;
        if (this.cancelLoad) {
          this.cancelLoad();
        }
        window.cancelAnimationFrame(this.allFrame);
      },
      methods: {
        // #region DATA

        /** Drops the expired updates from the master data, then builds the cards. */
        loadUpdates() {
          if (!this.alive) {
            return;
          }
          const timeNow = Date.now();
          const newShips = [];
          const newGears = [];
          const newCgs = [];
          const archivedCgs = [];
          let masterChanged = false;
          KC3Master.load();
          const checkExpired = (masterColle, colleName, removeMethod, resolve) => {
            Object.keys(masterColle).forEach((mstId) => {
              if (timeNow - masterColle[mstId] > KC3Master.newUpdatesExpiredAfter) {
                removeMethod.call(KC3Master, mstId);
                console.debug("{0} {1} has expired from update list".format(colleName, mstId));
                masterChanged = true;
              } else {
                resolve(Number(mstId));
              }
            });
          };
          checkExpired(KC3Master.new_ships(), "Ship", KC3Master.remove_new_ship, (id) => {
            newShips.push(KC3Master.ship(id));
          });
          checkExpired(KC3Master.new_slotitems(), "Item", KC3Master.remove_new_slotitem, (id) => {
            newGears.push(KC3Master.slotitem(id));
          });
          checkExpired(KC3Master.new_graphs(), "New Graph", KC3Master.remove_new_graphs, (id) => {
            // Only seasonal IDs needed, other parts are same things with new ships
            if (KC3Master.isSeasonalShip(id)) {
              archivedCgs.push(id);
            }
          });
          checkExpired(KC3Master.changed_graphs(), "Updated Graph", KC3Master.remove_changed_graphs, (id) => {
            if (KC3Master.isRegularShip(id)) {
              newCgs.push(KC3Master.ship(id));
            } else {
              console.debug("Seasonal CG or Abyssals graph {0} version change detected".format(id));
            }
          });
          if (masterChanged) {
            KC3Master.save();
          }
          console.debug("Current updates", newShips, newGears, newCgs, archivedCgs);

          // SEASONAL CG, no longer work since 2017-04-05 no seasonal item leak
          // don't handle it here even seasonal leak again since 2017-09-12
          const ships = newShips.filter((ship) => ship && !KC3Master.isSeasonalShip(ship.api_id));
          this.newShips = Object.freeze(ships
            .filter((ship) => !KC3Master.isAbyssalShip(ship.api_id))
            .map((ship) => this.shipCard(ship.api_id, "card")));
          this.newAbyssals = Object.freeze(ships
            .filter((ship) => KC3Master.isAbyssalShip(ship.api_id))
            .map((ship) => this.shipCard(ship.api_id, "full")));
          this.newGears = Object.freeze(newGears.filter(Boolean).map((gear) => this.gearCard(gear)));
          this.newCgs = Object.freeze(newCgs.map((ship) => Object.assign(
            this.shipCard(ship.api_id, "full"),
            { icon: KC3Meta.shipIcon(ship.api_id) }
          )));
          this.archivedCgs = Object.freeze(archivedCgs.map((id) => this.archivedCard(id)));
          this.$nextTick(() => $(this.$el).createChildrenTooltips());
        },

        /** Url of a ship image of the game server, with the graph version. */
        shipImage(shipId, type) {
          const version = graphVersion(shipId);
          const png = KC3Master.png_file(shipId, type, "ship")
            + (!version ? "" : "?version=" + version);
          return `${this.gameServer.urlPrefix}/kcs2/resources${png}`;
        },

        shipCard(shipId, type) {
          const isAprilFool = KC3Meta.isAF() && shipId == KC3Meta.getAF(4);
          return {
            id: shipId,
            name: KC3Meta.shipName(shipId),
            title: "[{0}]".format(shipId),
            image: isAprilFool
              ? KC3Meta.getAF(3).format("bk")
              : this.shipImage(shipId, type),
            link: true,
          };
        },

        gearCard(gear) {
          const isAbyssal = KC3Master.isAbyssalGear(gear.api_id);
          const cardPng = !isAbyssal && KC3Master.png_file(gear.api_id, "card", "slot");
          return {
            id: gear.api_id,
            name: KC3Meta.gearName(gear.api_name),
            title: "[{0}]".format(gear.api_id),
            image: isAbyssal
              ? KC3Meta.itemIcon(gear.api_type[3])
              : `${this.gameServer.urlPrefix}/kcs2/resources${cardPng}`,
          };
        },

        archivedCard(shipId) {
          const seasonalData = KC3Master.seasonal_ship(shipId);
          return {
            id: shipId,
            name: seasonalData && seasonalData.api_name
              ? seasonalData.api_name
              : "Not available",
            title: "[{0}]".format(shipId),
            image: this.shipImage(shipId, "character_full"),
            link: !!seasonalData,
          };
        },

        onIconError(event) {
          if (!event.target.src.endsWith(Constants.EMPTY_IMAGE)) {
            event.target.src = Constants.EMPTY_IMAGE;
          }
        },

        // #endregion

        // #region OPEN

        openShip(card) {
          if (card.link) {
            KC3Strategy2.utils.gotoPage("mstship", { id: card.id });
          }
        },

        openGear(card) {
          KC3Strategy2.utils.gotoPage("mstgear", { id: card.id });
        },

        // #endregion

        // #region DEV ONLY

        /** Next player ship after the last listed one, false at the end of the regular ids. */
        nextShip() {
          let shipData = false;
          while (!shipData && KC3Master.isRegularShip(this.listedShipId)) {
            shipData = KC3Master.ship(this.listedShipId);
            this.listedShipId += 1;
          }
          return shipData;
        },

        addShips(count) {
          let shipsAdded = 0;
          const cards = [];
          for (let cnt = 0; cnt < count; cnt++) {
            const shipData = this.nextShip();
            if (!shipData) {
              break;
            }
            const shipId = shipData.api_id;
            cards.push({
              id: shipId,
              name: "[{0}] {1}".format(shipId, KC3Meta.shipName(shipId)),
              full: this.shipImage(shipId, "full"),
              char: this.shipImage(shipId, "character_full"),
              charImage: false,
            });
            shipsAdded += 1;
          }
          this.allShips.push(...cards);
          return shipsAdded;
        },

        showMoreShips() {
          this.moreVisible = this.addShips(Constants.SHIPS_PER_PAGE) > 0;
        },

        /** Adds all ships left, a chunk per frame. */
        showAllShips() {
          this.moreVisible = false;
          const addChunk = () => {
            if (this.alive && this.addShips(Constants.ALL_CHUNK_SIZE) > 0) {
              this.allFrame = window.requestAnimationFrame(addChunk);
            }
          };
          addChunk();
        },

        toggleIcons() {
          this.iconsVisible = !this.iconsVisible;
          const updatedIds = this.newCgs.map((card) => card.id);
          console.debug("IDs of updated CGs:", JSON.stringify(updatedIds));
          console.debug("IDs of current seasonal:", JSON.stringify(KC3Meta._seasonal));
          console.debug("Diff:", JSON.stringify(KC3Meta._seasonal.filter((id) => !updatedIds.includes(id))));
        },

        // #endregion
      },
    }
  );
})();
