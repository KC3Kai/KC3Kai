(() => {
  "use strict";
  /* global KC3Strategy2, KC3Master, KC3Meta, KC3GearManager, ConfigManager,
     PictureBook, PlayerManager, RemodelDb, WhoCallsTheFleetDb */

  const Constants = KC3Strategy2.mstgearConstants;

  const orderByRemodel = (a, b) => (
    RemodelDb.originOf(a) - RemodelDb.originOf(b)
    || RemodelDb.remodelGroup(a).indexOf(a) - RemodelDb.remodelGroup(b).indexOf(b)
    || a - b
  );

  /** Master ids of the gears in the in-game picture book. */
  const ownedGearIds = () => {
    const gearsByPage = PictureBook.load().gear || {};
    return new Set(Object.values(gearsByPage).flatMap((page) => page.ids));
  };

  const isStatShown = (gear, stat) => (gear[`api_${stat.field}`] || 0) !== 0
    && (!stat.planeOnly
      || KC3GearManager.landBasedAircraftType3Ids.includes(gear.api_type[3])
      || gear.api_cost !== undefined)
    && (!stat.ids || KC3GearManager[stat.ids].includes(gear.api_id));

  KC3Strategy2.components.Mstgear = KC3Strategy2.loadComponent(
    "components/mstgear/mstgear.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
      },
      data() {
        // Read the route here, so the detail panel renders once with the right gear
        const routeId = Number(KC3Strategy2.utils.parseRoute().params.get("id"));
        return {
          gearId: KC3Master.slotitem(routeId) ? routeId : Constants.DEFAULT_GEAR_ID,
          gearRows: [],
        };
      },
      computed: {
        info() {
          return this.buildInfo(this.gearId);
        },
      },
      created() {
        this.scrap = Constants.SCRAP;
        this.alive = true;
        this.cancelLoad = null;
        this.listFrame = 0;
        this.gameServer = PlayerManager.hq.getServer();
      },
      mounted() {
        KC3Strategy2.utils.pinList(this.$refs.list);
        // The detail panel renders at once; the long list follows in chunks
        this.cancelLoad = KC3Strategy2.utils.afterPaint(() => this.loadList());
      },
      beforeUnmount() {
        this.alive = false;
        if (this.cancelLoad) {
          this.cancelLoad();
        }
        window.cancelAnimationFrame(this.listFrame);
      },
      methods: {
        // #region LIST

        /** Build all list rows, then render them a chunk per frame. */
        loadList() {
          const dexmark = !!ConfigManager.sr_dexmark;
          const owned = dexmark ? ownedGearIds() : null;
          const rows = Object.values(KC3Master.all_slotitems())
            .filter((gearData) => !!gearData)
            .map((gearData) => {
              const id = gearData.api_id;
              const name = KC3Meta.gearName(gearData.api_name);
              const marked = dexmark && !KC3Master.isAbyssalGear(id);
              return Object.freeze({
                id,
                icon: KC3Meta.itemIcon(gearData.api_type[3]),
                label: `[${id}] ${name}`,
                name,
                unlocked: marked && owned.has(id),
                norecord: marked && !owned.has(id),
              });
            });
          const step = (start) => {
            if (!this.alive) {
              return;
            }
            this.gearRows.push(...rows.slice(start, start + Constants.LIST_CHUNK_SIZE));
            const next = start + Constants.LIST_CHUNK_SIZE;
            if (next < rows.length) {
              this.listFrame = window.requestAnimationFrame(() => step(next));
            } else {
              this.$nextTick(() => this.scrollListToSelected());
            }
          };
          step(0);
        },

        scrollListToSelected() {
          const list = this.$refs.list;
          const item = list && list.querySelector(".gearRecord.active");
          // The list is the offset parent (`position: relative`)
          list.scrollTop = item ? item.offsetTop : 0;
        },

        onIconError(event) {
          event.target.src = "/assets/img/ui/empty.png";
        },

        /** Change the route in place; `replaceState` keeps the list mounted. */
        selectGear(id) {
          if (id === this.gearId) {
            return;
          }
          const url = new URL(window.location.href);
          url.hash = KC3Strategy2.utils.hashRoute("mstgear", { id });
          window.history.replaceState(null, "", url.href);
          this.gearId = id;
        },

        openShip(id) {
          KC3Strategy2.utils.gotoPage("mstship", { id });
        },

        // #endregion

        // #region DETAIL

        /**
         * Build the view data of one gear.
         * @param {number} gearId - Master id.
         * @returns {Object}
         */
        buildInfo(gearId) {
          const gearData = KC3Master.slotitem(gearId);
          const isAbyssal = KC3Master.isAbyssalGear(gearId);
          const isLandFighter = KC3GearManager.interceptorsType2Ids.includes(gearData.api_type[2]);
          // api_rare value not fully match with the stars on card image, at least 1 star for common rare
          const stars = "\u272f".repeat(Math.max(1, gearData.api_rare || 0));
          const types = "{0} {3:type2} \u21da {2:type1} \u21da {1:type0}".format(
            JSON.stringify(gearData.api_type),
            KC3Meta.gearTypeName(0, gearData.api_type[0]),
            KC3Meta.gearTypeName(1, gearData.api_type[1]),
            KC3Meta.gearTypeName(2, gearData.api_type[2]).replace("?", "")
              || KC3Master.slotitem_equiptype(gearData.api_type[2]).api_name
          );
          return {
            id: gearId,
            name: KC3Meta.gearName(gearData.api_name),
            nameJp: `[${gearId}] ${gearData.api_name}`,
            types,
            rare: gearData.api_rare,
            stars,
            rarityTitle: [
              `api_sortno: ${gearData.api_sortno}`,
              `api_atap: ${gearData.api_atap}`,
              `api_bakk: ${gearData.api_bakk}`,
              `api_raim: ${gearData.api_raim}`,
              `api_sakb: ${gearData.api_sakb}`,
            ].join("\n"),
            scrap: !isAbyssal && gearData.api_broken.length >= 4 ? gearData.api_broken : null,
            stats: Constants.STATS
              .filter((stat) => isStatShown(gearData, stat))
              .map((stat) => this.buildStat(gearData, stat, isLandFighter)),
            assets: this.buildAssets(gearData, isAbyssal),
            equippable: isAbyssal ? null : this.buildEquippable(gearId),
            stockShips: isAbyssal ? [] : this.toShipIcons(
              WhoCallsTheFleetDb.findShipsWithStockEquipment(gearId)
            ),
            // Devs removed this property from master since 2019-06-25
            // Picture book API will return it for those unlocked items only
            intro: gearData.api_info || "",
          };
        },

        buildStat(gearData, stat, isLandFighter) {
          const raw = gearData[`api_${stat.field}`];
          let text = raw;
          let wide = "";
          if (stat.icon === "rn") {
            // For range length
            text = KC3Meta.gearRange(raw);
          } else if (stat.icon === "kk") {
            // For bauxite cost when deploy to LBAS
            const landSlot = KC3GearManager.getLandBaseSlotSize(gearData.api_type[2]);
            text = `${raw * landSlot}(=${raw}x${landSlot})`;
            wide = "wide";
          } else if (stat.icon === "hk") {
            // For higher evasion from AA fire
            text = "x{0}/x{1}".format(KC3Meta.antiAirResistMods(gearData.api_id));
            wide = "medium";
          } else if (stat.ids) {
            // For dive bomber who can anti-land, or LB interceptors who can intercept High Altitude air-raid, or asw gears
            text = "";
          }
          return {
            key: stat.icon,
            icon: KC3Meta.statIcon(isLandFighter && stat.landIcon || stat.icon),
            title: KC3Meta.term(isLandFighter && stat.landTerm || stat.term) || "",
            text,
            wide,
          };
        },

        /** Card and cut-in images, from the game server. */
        buildAssets(gearData, isAbyssal) {
          const gearId = gearData.api_id;
          const host = `${this.gameServer.urlPrefix}/kcs2/resources`;
          const url = (id, kind) => {
            const file = host + KC3Master.png_file(id, kind, "slot");
            return gearData.api_version ? `${file}?version=${gearData.api_version}` : file;
          };
          if (isAbyssal) {
            // Map a abyssal gear to player gear for itemup image,
            // see `SlotLoader.prototype.add` or `ResourceManager.prototype.getSlotitem`
            const replacedId = KC3Meta.abyssalItemupReplace[gearId];
            const mappedId = gearId - KC3Master.abyssalGearIdFrom;
            const mappedGear = KC3Master.slotitem(mappedId);
            // Hide itemup image if category of mapped gear is different,
            // itemup is used on cut-in scene, so items never shown may not be mapped correctly
            return replacedId || (mappedGear.api_type && mappedGear.api_type[0] === gearData.api_type[0])
              ? [url(replacedId || mappedId, "item_up")]
              : [];
          }
          const kinds = ["card"]
            .concat(["item_character", "item_up", "item_on"]
              .filter((kind) => !Constants.EXCLUDE_RES[kind].includes(gearId)))
            .concat(Constants.ADD_IMAGE_SLOTS.includes(gearId) ? ["item_up2", "item_on2"] : []);
          return kinds.map((kind) => url(gearId, kind));
        },

        /** Equippable ship types, ships, and ex-slot info. */
        buildEquippable(gearId) {
          const equipOn = KC3Master.equip_on(gearId);
          if (!Array.isArray(equipOn.stypes)) {
            return null;
          }
          const excludes = equipOn.excludes || [];
          const exslotShips = !Array.isArray(equipOn.exslotIncludes) ? []
            : equipOn.exslotIncludes.filter((id) => KC3Master.equip_on_ship(id, gearId) & 2);
          const exslotStypes = Array.isArray(equipOn.exslotStypes) ? equipOn.exslotStypes : [];
          const exslotIncapable = (equipOn.exslotExcludes || []).filter(
            (id) => !(excludes.includes(id) || exslotShips.includes(id))
          );
          const minStars = equipOn.exslotMinStars;
          return {
            stypes: KC3Meta.sortedStypes()
              .filter((stype) => stype.id > 0 && stype.order !== 999)
              .map((stype) => ({
                id: stype.id,
                name: stype.name,
                capable: equipOn.stypes.includes(stype.id),
              })),
            ships: this.toShipIcons(equipOn.includes)
              .concat(this.toShipIcons(excludes, true)),
            reicon: !!equipOn.exslot || exslotShips.length > 0 || exslotStypes.length > 0,
            reiconIncapable: !equipOn.exslot,
            reiconStar: minStars > 0 ? "\u2605" + (minStars >= 10 ? "m" : minStars) : "",
            exslotShips: this.toShipIcons(exslotShips)
              .concat(this.toShipIcons(exslotIncapable, true)),
            exslotStypes: exslotStypes.map((stype) => ({ id: stype, name: KC3Meta.stype(stype) })),
          };
        },

        /**
         * @param {number[]} shipIds - Master ids, sorted here by remodel order.
         * @param {boolean} incapable - Mark as unable to equip.
         */
        toShipIcons(shipIds, incapable = false) {
          if (!Array.isArray(shipIds)) {
            return [];
          }
          return shipIds.slice().sort(orderByRemodel).map((shipId) => {
            const shipMst = KC3Master.ship(shipId);
            const remodelLv = RemodelDb.lowestLevel(shipId);
            return {
              id: shipId,
              icon: KC3Meta.shipIcon(shipId, undefined, false),
              title: "[{0}] {1} {2} {3}".format(shipId,
                KC3Meta.shipName(shipMst.api_id),
                KC3Meta.stype(shipMst.api_stype),
                remodelLv > 1 ? KC3Meta.term("LevelShort") + remodelLv : ""
              ),
              incapable,
            };
          });
        },

        // #endregion
      },
    }
  );
})();
