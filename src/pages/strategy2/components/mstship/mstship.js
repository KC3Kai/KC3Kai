(() => {
  "use strict";
  /* global KC3Strategy2, KC3Master, KC3Meta, KC3Ship, KC3Gear, KC3Calc, KC3Database,
     KC3Translation, ConfigManager, PictureBook, PlayerManager, RemodelDb,
     WhoCallsTheFleetDb, AntiAir, wanakana */

  const Constants = KC3Strategy2.mstshipConstants;
  const Utils = KC3Strategy2.mstshipUtils;

  // Quotes load with a synchronous request; load them on the first voice played only
  let quotesLoaded = false;

  /** Picture book marks: ever owned base ships and married ships. */
  const pictureBookSets = () => {
    const pictureBook = PictureBook.load();
    const shipsByPage = pictureBook.ship || {};
    return {
      owned: new Set(pictureBook.baseShips || []),
      ringed: new Set(Object.values(shipsByPage).flatMap((page) => page.rings || [])),
    };
  };

  /** All list entries: player ships, abyssal ships, then seasonal CGs, by id. */
  const listShips = () => {
    const ships = Object.assign({}, KC3Master._raw.ship || {});
    Object.keys(KC3Master._seasonalShips || {}).forEach((id) => {
      if (!ships[id]) {
        ships[id] = KC3Master._seasonalShips[id];
      }
    });
    const list = Object.values(ships).filter(Boolean);
    if (!ConfigManager.sr_dexorder) {
      return list;
    }
    return list.sort((a, b) => {
      const mstIda = a.api_id, mstIdb = b.api_id;
      let sortNoa = a.api_sortno, sortNob = b.api_sortno;
      if (KC3Master.isRegularShip(mstIda) && KC3Master.isRegularShip(mstIdb)) {
        // Order remodels not in their own pages to follow base remodel,
        // Souya's remodels in her own pages, although kc3_ values are incorrect.
        if (sortNoa > 1300) { sortNoa = ships[a.kc3_bship].api_sortno; }
        if (sortNob > 1300) { sortNob = ships[b.kc3_bship].api_sortno; }
        return sortNoa - sortNob || a.kc3_model - b.kc3_model || mstIda - mstIdb;
      }
      return mstIda - mstIdb;
    });
  };

  const defaultShipId = () => ConfigManager.sr_dexorder
    ? Constants.DEFAULT_DEXORDER_SHIP_ID
    : Constants.DEFAULT_SHIP_ID;

  /** `tbc` for values WhoCallsTheFleetDb does not have yet. */
  const dbValue = (value) => value < 0 || value === "" ? "tbc" : value;

  KC3Strategy2.components.Mstship = KC3Strategy2.loadComponent(
    "components/mstship/mstship.html",
    {
      data() {
        // Read the route here, so the detail panel renders once with the right ship
        const params = KC3Strategy2.utils.parseRoute().params;
        const routeId = Number(params.get("id"));
        const openSections = (params.get("open") || "").split(",");
        return {
          helpVisible: false,
          shipId: Utils.mergedShip(routeId) ? routeId : defaultShipId(),
          tryBigMode: false,
          tryDamaged: false,
          showAllGraphs: false,
          cgLoaded: false,
          shipRows: [],
          open: Object.fromEntries(Constants.SECTIONS.map((section) => [
            section.id,
            openSections.includes(section.id),
          ])),
          extras: null,
          abyssal: null,
          subtitles: "",
          level: 0,
          saltVersion: 0,
        };
      },
      computed: {
        shipData() {
          return Utils.mergedShip(this.shipId);
        },
        isRegular() {
          return KC3Master.isRegularShip(this.shipId);
        },
        isAbyssal() {
          return KC3Master.isAbyssalShip(this.shipId);
        },
        isSeasonal() {
          return KC3Master.isSeasonalShip(this.shipId);
        },
        /** `regular`, `abyssal`, or `large` for seasonal CGs, big CG mode and the all CG view. */
        kind() {
          if (this.isRegular && !this.tryBigMode && !this.showAllGraphs) {
            return "regular";
          }
          if (this.isAbyssal && !this.showAllGraphs) {
            return "abyssal";
          }
          return "large";
        },
        header() {
          const shipData = this.shipData;
          const id = this.shipId;
          const shipName = KC3Meta.shipName(shipData.api_name);
          // For Abyssal ships, or seasonal CGs
          let displayName = this.isAbyssal ? KC3Meta.abyssShipName(id) : shipName;
          if (this.isRegular && ConfigManager.info_ship_class_name) {
            displayName = KC3Meta.term("ShipListFullNamePattern")
              .format(KC3Meta.ctypeName(shipData.api_ctype), shipName);
          }
          const name = "[{0}] {1} {2}".format(id, displayName,
            this.isAbyssal ? "" : KC3Meta.shipReadingName(shipData.api_yomi));
          let nameTitle = displayName;
          let nameJp = "";
          if (this.isRegular) {
            nameTitle = [
              // Show whole long text field
              ConfigManager.info_ship_class_name ? name : "",
              // Show ship class ID and name
              "[{0}] {1}".format(shipData.api_ctype, KC3Meta.ctypeName(shipData.api_ctype)),
            ].filter((v) => !!v).join("\n");
            nameJp = [
              `No.${shipData.api_sortno}`,
              KC3Meta.ctype(shipData.api_ctype),
              shipData.api_name,
              `'${wanakana.toRomaji(shipData.api_yomi.replace(/^-$/, ""))}'`,
            ].join(" ");
          }
          return {
            name,
            nameTitle,
            type: KC3Meta.shipTypeNameSp(id, shipData.api_stype, shipData.api_tais > 0),
            typeTitle: "[{0}] {1}".format(shipData.api_stype, KC3Meta.stype(shipData.api_stype)),
            nameJp,
            json: '"{0}":{1}'.format(id, JSON.stringify(shipData)),
          };
        },
        /** Size, zoom and image of the CG viewer. */
        cg() {
          const id = this.shipId;
          const graph = KC3Master.graph(id);
          // Changed to an Array from 2016-04-01
          const cardVersion = (graph.api_version || [])[0];
          let box = { width: "218px", height: "300px", scale: 218 / 327 };
          let viewport = { width: 218, height: 300, type: "square" };
          if (this.kind === "abyssal") {
            box = { width: "100%", height: "400px", scale: 400 / 1000 };
            viewport = { width: 234, height: 200, type: "square" };
          } else if (this.kind === "large") {
            box = { width: "100%", height: "600px", scale: this.isSeasonal ? 600 / 645 : 600 / 1300 };
            if (this.tryBigMode && this.isRegular) {
              viewport = { width: 234, height: 300, type: "square" };
            }
          }
          const cgType = this.isSeasonal
            ? "character_full"
            : this.isAbyssal || this.tryBigMode
              ? "full"
              : "card";
          let src = `${this.gameServer.urlPrefix}/kcs2/resources`
            + KC3Master.png_file(id, cgType, "ship", this.tryDamaged);
          if (cardVersion) {
            src += `?version=${cardVersion}`;
          }
          if (KC3Meta.isAF() && id == KC3Meta.getAF(4)) {
            src = KC3Meta.getAF(3).format("bk");
          }
          return { box, viewport, src, cardVersion };
        },
        /** Images of the all CG view. */
        cgList() {
          if (!this.showAllGraphs) {
            return [];
          }
          const id = this.shipId;
          const isSpFlagGraph = !!KC3Master.graph(id).api_sp_flag;
          // New suffix `_b` (previously `_g`) used by Mu-class CL
          // see also `ShipLoader.prototype.isLoadEnemyDamagedGraph` and `ShipUtil.isEnemyBreakGraph`
          const isSpDamagedSuffix = isSpFlagGraph && this.isAbyssal;
          return Utils.cgListTypes(id, this.shipData).map((type) => {
            const isDebuffedBoss = type.endsWith("_d");
            const isBrokenGraph = type.endsWith("_b");
            const isDamaged = type.endsWith("_dmg");
            if (!isSpDamagedSuffix && isBrokenGraph || isSpDamagedSuffix && isDebuffedBoss) {
              return null;
            }
            const qualifiedType = isDebuffedBoss || isBrokenGraph
              ? type.slice(0, -2)
              : isDamaged
                ? type.slice(0, -4)
                : type;
            const fileSuffix = isSpDamagedSuffix && isBrokenGraph
              ? "_b"
              : isDebuffedBoss
                ? Constants.DAMAGED_BOSS_FILE_SUFFIX
                : "";
            const uri = KC3Master.png_file(id, qualifiedType, "ship", isDamaged, fileSuffix);
            return {
              type,
              uri,
              src: `${this.gameServer.urlPrefix}/kcs2/resources${uri}`
                + (this.cg.cardVersion ? `?version=${this.cg.cardVersion}` : ""),
            };
          }).filter(Boolean);
        },
        /** Stats, stock equipment and more info of a player ship. */
        regular() {
          if (this.kind !== "regular") {
            return null;
          }
          const shipData = this.shipData;
          const id = this.shipId;
          const statFromDb = WhoCallsTheFleetDb.getShipStat(id);
          const stats = Constants.SHIP_STATS.map(([icon, field, term]) => {
            const stat = {
              key: icon + field,
              icon: KC3Meta.statIcon(icon),
              name: field,
              title: KC3Meta.term(term) || "",
              text: null,
              min: "",
              max: null,
              maxTitle: "",
            };
            if (icon === "rn") {
              stat.text = Constants.SHIP_RANGE_NAMES[shipData.api_leng];
            } else if (icon === "sp") {
              stat.text = Constants.SHIP_SPEED_NAMES[shipData.api_soku];
            } else if (icon === "hp") {
              stat.min = shipData.api_taik[0];
              // Show our max value for married ship, as api_taik[1] is usually unreachable
              stat.max = KC3Ship.getMaxHp(id);
              // api_taik[1] is used as upper limit for marriage increasing & HP modding
              stat.maxTitle = shipData.api_taik[1];
            } else if (field.startsWith("db_")) {
              const realName = field.slice(3);
              stat.name = realName;
              if (realName === "carry") {
                // WCTFDB may out of date, accurate carry summed from slots instead
                stat.min = KC3Ship.getCarrySlots(id);
              } else {
                // New initial asw statistic added for Escort Carrier (CVE)
                stat.min = icon === "as" && shipData.api_tais
                  ? shipData.api_tais[0]
                  : dbValue(statFromDb[realName]);
                stat.max = dbValue(statFromDb[realName + "_max"]);
              }
            } else {
              stat.min = shipData[`api_${field}`][0];
              stat.max = shipData[`api_${field}`][1];
            }
            return stat;
          });
          const stockEquipments = WhoCallsTheFleetDb.getStockEquipment(id);
          const slots = Array.from({ length: 5 }, (unused, index) => {
            const slot = { visible: index < shipData.api_slot_num, capacity: shipData.api_maxeq[index] };
            let equipId = stockEquipments && stockEquipments[index];
            if (equipId && (equipId > 0 || equipId.id > 0)) {
              let star = 0;
              if (equipId.id) {
                star = equipId.star;
                equipId = equipId.id;
              }
              const equipment = KC3Master.slotitem(equipId);
              const gearId = equipId;
              Object.assign(slot, {
                gearId,
                icon: KC3Meta.itemIcon(equipment.api_type[3]),
                name: KC3Meta.gearName(equipment.api_name),
                star: star > 0 ? `★+${star}` : "",
                tip: () => new KC3Gear({ itemId: 1, masterId: gearId }).htmlTooltip(shipData.api_maxeq[index]),
              });
            }
            return slot;
          });
          return {
            stats,
            slots,
            intro: shipData.api_getmes,
            more: this.buildMore(shipData),
            voices: KC3Translation.getShipVoiceNums(id, false, true).map((vnum) => ({
              vnum,
              text: KC3Translation.voiceNumToDesc(vnum),
            })),
            hourlies: !KC3Meta.shipHasHourlyVoices(id)
              ? []
              : Object.keys(Constants.HOURLIES)
                .map((vnum) => ({ vnum: Number(vnum), text: Constants.HOURLIES[vnum] })),
          };
        },
        /** Equipment slots of the current kind, for the shared slot rows. */
        slots() {
          if (this.regular) {
            return this.regular.slots;
          }
          return this.abyssal && this.abyssal.known ? this.abyssal.equipments : [];
        },
        /** Stats of the current kind, for the shared stat boxes. */
        stats() {
          if (this.regular) {
            return this.regular.stats;
          }
          return this.abyssal && this.abyssal.known ? this.abyssal.stats : [];
        },
        /** Level slider bounds, from the lowest remodel level to the max level. */
        levelRange() {
          const min = RemodelDb.lowestLevel(this.shipId);
          const married = KC3Ship.getMarriedLevel() - 1;
          const max = KC3Ship.getMaxLevel();
          return { min, max, ticks: [min, married, max] };
        },
        levelStats() {
          return Constants.LEVEL_STATS.map((stat) => {
            const value = WhoCallsTheFleetDb.estimateStat(
              WhoCallsTheFleetDb.getStatBound(this.shipId, stat.key), this.level
            );
            return {
              key: stat.key,
              icon: KC3Meta.statIcon(stat.icon),
              title: KC3Meta.term(stat.term),
              text: value === false ? "???" : String(value),
            };
          });
        },
        saltedShips() {
          // `saltVersion` changes when the list is edited in place
          return this.saltVersion >= 0 ? new Set(ConfigManager.salt_list) : null;
        },
        isSalted() {
          return !!ConfigManager.info_salt && !!this.shipData.kc3_bship
            && this.saltedShips.has(this.shipData.kc3_bship);
        },
        saltTerm() {
          return this.isSalted ? "MasterShipSaltUnCheck" : "MasterShipSaltCheck";
        },
      },
      watch: {
        shipId() {
          this.tryBigMode = false;
          this.tryDamaged = false;
          this.showAllGraphs = false;
          this.subtitles = "";
          this.refreshShip();
        },
      },
      created() {
        this.sections = Constants.SECTIONS;
        this.resources = Constants.RESOURCES;
        this.gameServer = PlayerManager.hq.getServer();
        this.devOnly = !!ConfigManager.devOnlyPages;
        this.infoSalt = !!ConfigManager.info_salt;
        this.subtitleFont = KC3Translation.getSubtitleFontFamily();
        this.alive = true;
        this.cancelLoad = null;
        this.cancelExtras = null;
        this.listFrame = 0;
        this.audio = null;
        this.request = 0;
        this.cgRequest = 0;
        this.croppie = false;
        // Builders of the html tooltips, read on hover only
        this.slotTips = [];
        this.remodelTip = null;
      },
      mounted() {
        this.refreshShip();
        this.cancelLoad = KC3Strategy2.utils.afterPaint(() => this.loadList());
      },
      beforeUnmount() {
        this.alive = false;
        if (this.cancelLoad) {
          this.cancelLoad();
        }
        if (this.cancelExtras) {
          this.cancelExtras();
        }
        window.cancelAnimationFrame(this.listFrame);
        // Voices play only on this page
        if (this.audio) {
          this.audio.pause();
        }
        this.destroyCroppie();
      },
      methods: {
        /* LIST
        ------------------------------*/

        /** Build all list rows, then render them a chunk per frame. */
        loadList() {
          const dexorder = !!ConfigManager.sr_dexorder;
          const dexmark = !!ConfigManager.sr_dexmark;
          const marks = dexmark ? pictureBookSets() : null;
          const rows = listShips().map((shipData) => {
            const id = shipData.api_id;
            const isRegularShip = KC3Master.isRegularShip(id);
            const isAbyssalShip = KC3Master.isAbyssalShip(id);
            const name = isAbyssalShip ? KC3Meta.abyssShipName(id) : KC3Meta.shipName(shipData.api_name);
            const marked = dexmark && isRegularShip;
            const owned = marked && marks.owned.has(RemodelDb.originOf(id));
            return Object.freeze({
              id,
              bship: shipData.kc3_bship,
              icon: isAbyssalShip ? KC3Meta.abyssIcon(id) : KC3Meta.shipIcon(id),
              label: `[${dexorder && isRegularShip ? shipData.api_sortno : id}] ${name}`,
              name,
              unlocked: owned,
              norecord: marked && !owned,
              ringed: marked && marks.ringed.has(RemodelDb.originOf(id)),
            });
          });
          const step = (start) => {
            if (!this.alive) {
              return;
            }
            this.shipRows.push(...rows.slice(start, start + Constants.LIST_CHUNK_SIZE));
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
          const item = list && list.querySelector(".shipRecord.active");
          if (list) {
            // The list is the offset parent (`position: relative`)
            list.scrollTop = item ? item.offsetTop : 0;
          }
        },

        onIconError(event) {
          event.target.src = "/assets/img/ui/empty.png";
        },

        /**
         * Change the ship in place; `replaceState` keeps the list mounted.
         * @param {number} id - Master id.
         * @param {boolean} scroll - Scroll the list to the ship.
         */
        selectShip(id, scroll = false) {
          id = Number(id);
          if (id === this.shipId || !Utils.mergedShip(id)) {
            return;
          }
          const url = new URL(window.location.href);
          url.hash = KC3Strategy2.utils.hashRoute("mstship", { id });
          window.history.replaceState(null, "", url.href);
          this.shipId = id;
          if (scroll) {
            this.$nextTick(() => this.scrollListToSelected());
          }
        },

        openGear(id) {
          KC3Strategy2.utils.gotoPage("mstgear", { id });
        },

        /* SHIP
        ------------------------------*/

        /** Reload the parts that do not come from computed values. */
        refreshShip() {
          const request = ++this.request;
          this.level = KC3Ship.getMarriedLevel() - 1;
          this.extras = null;
          this.abyssal = null;
          this.slotTips = [];
          this.remodelTip = null;
          if (this.cancelExtras) {
            this.cancelExtras();
            this.cancelExtras = null;
          }
          console.debug("Viewing shipData", this.shipData);
          if (this.kind === "regular") {
            this.slotTips = this.regular.slots.map((slot) => slot.tip || null);
            this.remodelTip = this.regular.more.remodel && this.regular.more.remodel.tip;
            // The folded sections are heavy, compute them after the panel paints
            this.cancelExtras = KC3Strategy2.utils.afterPaint(() => {
              if (!this.alive || request !== this.request) {
                return;
              }
              const shipData = this.shipData;
              this.extras = Object.freeze({
                equippable: Utils.buildEquippable(shipData),
                aaci: Utils.buildAaciList(shipData),
                gunfits: Utils.buildGunfits(shipData.api_id),
                bonuses: Utils.buildBonusList(shipData),
              });
            });
          } else if (this.kind === "abyssal") {
            this.loadAbyssal(request);
          }
          this.$nextTick(() => {
            this.setupTooltips();
            this.updateCgViewer();
          });
        },

        /** Next remodel, other forms, seasonal CGs, scrap, modernization and consumption. */
        buildMore(shipData) {
          const remodelInfo = RemodelDb.remodelInfo(shipData.api_id) || {};
          let remodel = null;
          if (shipData.api_aftershipid > 0) {
            // show blueprint icon for any special material except these attributes in RemodelDb.js
            const specialMatKeys = Object.keys(remodelInfo)
              .filter((k) => !Constants.REMODEL_BASE_KEYS.includes(k));
            const matIcon = (key) => {
              const icon = Constants.REMODEL_MAT_ICONS[key];
              return typeof icon === "string" ? icon : KC3Meta.useitemIcon(icon || 0);
            };
            remodel = {
              id: shipData.api_aftershipid,
              name: KC3Meta.shipName(shipData.api_aftershipid),
              level: shipData.api_afterlv,
              ammo: shipData.api_afterbull,
              steel: shipData.api_afterfuel,
              blueprint: specialMatKeys.some((k) => remodelInfo[k] > 0),
              blueprintIcon: ["blueprint", "report"].some((k) => remodelInfo[k] > 0)
                ? KC3Meta.useitemIcon(58)
                : "/assets/img/client/devmat.png",
              tip: () => `<div><p>${KC3Meta.term("MasterShipRequiredLabel")}</p>`
                + specialMatKeys.filter((key) => remodelInfo[key] > 0).map((key) => (
                  `<img src="${matIcon(key)}" style="width:15px;height:15px;margin-right:2px;vertical-align:top" />`
                  + `<span style="margin-right:10px">${remodelInfo[key]}</span>`
                )).join("") + "</div>",
            };
          }
          return {
            remodel,
            otherForms: RemodelDb.remodelGroup(shipData.api_id)
              .filter((x) => x !== shipData.api_id && x !== shipData.api_aftershipid)
              .map((id) => ({ id, name: KC3Meta.shipName(id) })),
            seasonalCgs: Object.keys(KC3Master._seasonalShips || {})
              .map((id) => KC3Master._seasonalShips[id])
              .filter((cg) => cg && cg.api_yomi === shipData.api_yomi)
              .map((cg) => ({ id: cg.api_id, name: KC3Meta.shipName(cg.api_name) })),
            scrap: shipData.api_broken,
            modfods: Constants.MOD_STATS.map((stat, index) => ({
              key: stat,
              icon: KC3Meta.statIcon(stat),
              value: shipData.api_powup[index],
            })),
            fuel: shipData.api_fuel_max,
            ammo: shipData.api_bull_max,
            consumptionTitle: [
              `api_backs: ${shipData.api_backs}`,
              `api_buildtime: ${shipData.api_buildtime}`,
              `api_sort_id: ${shipData.api_sort_id}`,
              `api_voicef: ${shipData.api_voicef}`,
            ].join("\n"),
          };
        },

        /** Abyssal stats and equipment: from the encounter DB, else from internal data. */
        loadAbyssal(request) {
          const shipId = this.shipId;
          const isStale = () => !this.alive || request !== this.request;
          KC3Database.get_enemyInfo(shipId, (enemyDbStats) => {
            if (isStale()) {
              return;
            }
            const abyssDb = KC3Master.abyssalShip(shipId, false);
            const abyssMaster = this.shipData;
            console.debug("Enemy DB stats", enemyDbStats);
            console.debug("Abyssal internal stats", abyssDb);
            console.debug("Merged abyssal master", abyssMaster);
            if (!enemyDbStats && !abyssDb) {
              this.abyssal = { known: false, encounter: false };
              return;
            }
            const equipMasters = [];
            const kc3Slots = abyssMaster.kc3_slots || [];
            const equipments = Array.from({ length: 5 }, (unused, index) => {
              const slot = { visible: true };
              let maxeq;
              if (abyssDb && abyssDb.api_maxeq && typeof abyssMaster.api_maxeq[index] !== "undefined") {
                maxeq = abyssMaster.api_maxeq[index];
                slot.capacity = maxeq;
              } else {
                slot.capacity = index >= abyssMaster.api_slot_num ? "-" : "?";
              }
              // Priority to show equipment recorded via encounter
              const equipId = enemyDbStats
                ? enemyDbStats["eq" + (index + 1)] || (index >= 4 ? kc3Slots[index] : undefined)
                : kc3Slots[index];
              const equipment = KC3Master.slotitem(equipId);
              if (equipId > 0 && !!equipment) {
                equipMasters.push(equipment);
                Object.assign(slot, {
                  gearId: equipId,
                  icon: KC3Meta.itemIcon(equipment.api_type[3]),
                  name: KC3Meta.gearName(equipment.api_name),
                  tip: () => new KC3Gear({ itemId: 2, masterId: equipId }).htmlTooltip(maxeq),
                });
                // Check diff for updating `abyssal_stats.json`
                if (enemyDbStats && (!abyssDb || !abyssDb.kc3_slots
                  || typeof abyssMaster.kc3_slots[index] === "undefined"
                  || enemyDbStats["eq" + (index + 1)] != abyssMaster.kc3_slots[index])) {
                  const diff = "{0} => {1}".format(kc3Slots[index], enemyDbStats["eq" + (index + 1)]);
                  slot.diff = true;
                  slot.tip = () => diff;
                }
              }
              return slot;
            });
            this.slotTips = equipments.map((slot) => slot.tip || null);
            this.abyssal = {
              known: true,
              encounter: !!enemyDbStats,
              boss: KC3Meta.abyssShipBorderClass(abyssMaster) === "boss",
              equipments,
              stats: this.buildAbyssalStats(enemyDbStats, abyssDb, abyssMaster, equipMasters),
            };
            this.$nextTick(() => this.setupTooltips());
          }).catch((error) => {
            if (!isStale()) {
              this.abyssal = { known: false, encounter: false };
            }
            console.debug("Abyssal stats unexpected", error);
          });
        },

        buildAbyssalStats(enemyDbStats, abyssDb, abyssMaster, equipMasters) {
          const sumEquipTotalStat = (statName) => equipMasters.reduce((total, mst) => (
            total + (mst && mst.api_id > 0 ? mst[`api_${statName}`] || 0 : 0)
          ), 0);
          const maxEquipStat = (statName) => Math.max(...equipMasters.map((mst) => (
            mst && mst.api_id > 0 ? mst[`api_${statName}`] || 0 : 0
          )));
          return Constants.ABYSSAL_STATS.map(([icon, field, term, hiddenField]) => {
            const stat = {
              key: icon + field,
              icon: KC3Meta.statIcon(icon),
              name: field,
              title: KC3Meta.term(term) || "",
              text: null,
              min: "",
              max: null,
            };
            if (icon === "sp") {
              stat.text = Constants.ABYSSAL_SPEED_NAMES[abyssMaster.api_soku] || abyssMaster.api_soku;
              stat.textTitle = abyssMaster.api_soku;
            } else if (icon === "rn") {
              const masterLeng = abyssMaster.api_leng;
              const maxLengFromEquips = !equipMasters.length ? 0 : maxEquipStat("leng");
              const maxLeng = Math.max(masterLeng, maxLengFromEquips);
              stat.text = Constants.ABYSSAL_RANGE_NAMES[maxLeng] || "None";
              stat.textTitle = "{0} = max({1}, {2})".format(maxLeng, masterLeng, maxLengFromEquips);
              // Different color to indicate mismatched values between internal and max of equipment
              if (maxLengFromEquips > 0 && masterLeng !== maxLengFromEquips) {
                stat.textColor = masterLeng > maxLengFromEquips ? "blue" : "orangered";
              }
            } else if (field === "airpow") {
              // Compute fighter air power based on known slots
              const airpow = KC3Calc.enemyFighterPower([abyssMaster.api_id]);
              stat.min = airpow[0] || 0;
              stat.minTitle = airpow.slice(1, 3).sumValues();
              stat.max = KC3Calc.enemyFighterPower([abyssMaster.api_id], null, null, true)[0] || 0;
              stat.maxTitle = airpow.slice(1, 4).sumValues();
            } else if (field === "adjaa") {
              // Compute adjusted anti-air power based on known slots
              stat.min = Object.nullishTo(Math.floor(AntiAir.abyssalShipAdjustedAntiAir(abyssMaster.api_id)), "?");
              stat.max = Object.nullishTo(AntiAir.abyssalShipFleetAdjustedAntiAir(abyssMaster.api_id), "?");
            } else if (field === "aaci") {
              stat.min = abyssMaster.kc3_aaci || "-";
            } else if (field === "otorp") {
              let canOtorp = (
                abyssMaster.api_raig > 0
                && (abyssMaster.kc3_slots || []).some((id) => Constants.OTORP_GEAR_IDS.includes(id))
              ) || (
                [13, 14].includes(abyssMaster.api_stype) && abyssMaster.api_yomi != ""
              );
              if (abyssMaster.kc3_otorp !== undefined) { canOtorp = !!abyssMaster.kc3_otorp; }
              stat.min = String(canOtorp);
            } else if (field === "oasw") {
              stat.min = Object.nullishTo(abyssMaster.kc3_oasw, "?");
            } else if (field === "cvnb") {
              stat.min = !abyssMaster.kc3_cvnb ? "-" : Constants.CVNB_TYPES[abyssMaster.kc3_cvnb] || "?";
            } else {
              // Priority to show master stats recorded by encounters db
              let masterStat = enemyDbStats ? enemyDbStats[icon] : abyssMaster[`api_${field}`];
              // Show those hidden stats in db partially, but not included in master data
              let isUnknownStat = false;
              if (masterStat === undefined && !!hiddenField) {
                masterStat = abyssMaster[hiddenField] || undefined;
                isUnknownStat = true;
              }
              if (masterStat === undefined) {
                stat.min = "-";
                masterStat = 0;
                isUnknownStat = true;
              } else {
                stat.min = masterStat;
              }
              if (equipMasters.length && icon !== "hp") {
                stat.max = masterStat + sumEquipTotalStat(field);
              }
              // Check diff for updating internal db: `abyssal_stats.json`
              if (!isUnknownStat && enemyDbStats && (!abyssDb
                || typeof abyssDb[`api_${field}`] === "undefined"
                || enemyDbStats[icon] != abyssDb[`api_${field}`])) {
                // Different color to indicate stats attribute to be updated
                stat.minColor = "orangered";
                stat.minTitle = "{0} => {1}".format(abyssDb && abyssDb[`api_${field}`], enemyDbStats[icon]);
              }
            }
            return stat;
          });
        },

        /* CG VIEWER
        ------------------------------*/

        destroyCroppie() {
          if (this.croppie) {
            $(this.$refs.cgImage).croppie("destroy");
            this.croppie = false;
          }
        },

        /** (Re)bind the croppie viewer to the current CG; needs the box laid out. */
        updateCgViewer() {
          const request = ++this.cgRequest;
          this.destroyCroppie();
          this.cgLoaded = false;
          if (!this.alive || this.showAllGraphs) {
            return;
          }
          const box = this.$refs.cgswf;
          const image = $(this.$refs.cgImage);
          image.croppie({
            boundary: { width: box.clientWidth, height: box.clientHeight },
            viewport: this.cg.viewport,
            showZoomer: false,
          });
          this.croppie = true;
          $(box).find(".cr-viewport").css("border", "none").css("box-shadow", "none");
          $(box).find(".cr-image").attr("alt", "Loading");
          image.croppie("bind", {
            url: this.cg.src,
            zoom: this.cg.box.scale,
          }).then(() => {
            if (request === this.cgRequest) {
              this.cgLoaded = true;
            }
          }).catch(() => {
            // unable to handle errors other than status 404 since error type unknown
            if (request === this.cgRequest) {
              $(box).find(".cr-image").attr("alt", "ERROR: failed to load image");
            }
          });
        },

        /** View big CG mode of our shipgirl. */
        toggleBigMode() {
          if (!this.isRegular) {
            return;
          }
          this.tryBigMode = !this.tryBigMode;
          this.showAllGraphs = false;
          this.$nextTick(() => this.updateCgViewer());
        },

        /** Show damaged CG of shipgirl or abyssal boss. */
        toggleDamaged() {
          this.tryDamaged = !this.tryDamaged;
          this.showAllGraphs = false;
          this.$nextTick(() => this.updateCgViewer());
        },

        /** View all CG types. */
        toggleAllGraphs() {
          this.showAllGraphs = !this.showAllGraphs;
          this.$nextTick(() => this.updateCgViewer());
        },

        onCgListError(event, type) {
          // Hide optional debuffed abyssal boss alt lines,
          // since damaged boss state can be only determined via battle API `api_xal01` property.
          // And _dmg images are not available since boss 1846
          if (type.endsWith("_d") || type.endsWith("_dmg")) {
            event.target.style.display = "none";
          }
        },

        /* VOICES
        ------------------------------*/

        playVoice(vnum) {
          if (this.audio) {
            this.audio.pause();
          }
          const shipId = this.shipId;
          const voiceFile = KC3Meta.getFilenameByVoiceLine(shipId, vnum);
          if (!voiceFile || voiceFile == 100000) {
            this.subtitles = "This voice is currently disabled to be replayable in KC3Kai";
            return;
          }
          if (!quotesLoaded) {
            KC3Meta.loadQuotes();
            quotesLoaded = true;
          }
          const graph = KC3Master.graph(shipId);
          const shipVersions = graph.api_version || [];
          const isPortVoices = vnum >= 2 && vnum <= 4;
          // 0: ship card version, 1: voice version, 2: poke voice version?
          const soundVersion = shipVersions[isPortVoices ? 2 : 1] || 1;
          const voiceSrc = `${this.gameServer.urlPrefix}/kcs/sound/kc${graph.api_filename}/${voiceFile}.mp3`
            + (soundVersion > 1 ? `?version=${soundVersion}` : "");
          const playAndShowSubtitle = (voiceSize) => {
            if (!this.alive || shipId !== this.shipId) {
              return;
            }
            // Playback voice audio file
            if (this.audio) {
              this.audio.pause();
            }
            this.audio = new Audio(voiceSrc);
            this.audio.play();
            // Emulate subtitles
            const shipGirl = KC3Master.graph_file(graph.api_filename);
            const voiceLine = KC3Meta.getVoiceLineByFilename(shipGirl, voiceFile);
            const quote = KC3Meta.quote(shipGirl, voiceLine, voiceSize);
            console.debug("Playing subtitle: shipId, vnum, voiceLine, voiceFile, voiceSize:",
              shipGirl, vnum, voiceLine, voiceFile, voiceSize);
            const quoteText = typeof quote === "string" ? quote : Object.values(quote || {}).join("</br>");
            this.subtitles = quote
              ? quoteText
              : "Quote not found yet for: ship={0}, vnum={1}, vline={2}".format(shipGirl, vnum, voiceLine);
          };
          if (!isPortVoices) {
            playAndShowSubtitle(0);
            return;
          }
          // Get audio file size first for seasonal Poke(1/2/3),
          // the actual request send by Audio tag simulated for better cache hit
          fetch(voiceSrc, { headers: { Range: "bytes=0-" } }).then((response) => {
            const voiceSize = parseInt(response.headers.get("Content-Length"), 10) || 0;
            if (response.body) {
              response.body.cancel();
            }
            playAndShowSubtitle(voiceSize);
          }).catch(() => {
            // try to playback even head failed, since cache may be hit
            playAndShowSubtitle(0);
          });
        },

        /* SECTIONS and BUTTONS
        ------------------------------*/

        /** The equippable section always shows; the others only when they have rows. */
        isSectionVisible(id) {
          if (id === "equip") {
            return true;
          }
          const extras = this.extras;
          return !!extras && ({
            aaci: extras.aaci,
            gunfit: extras.gunfits,
            bonus: extras.bonuses,
          })[id].length > 0;
        },

        toggleSection(id) {
          this.open[id] = !this.open[id];
        },

        /** Seasonal CGs go to the base ship that has the same reading. */
        goBaseShip() {
          const yomi = this.shipData.api_yomi;
          const ship = Object.values(KC3Master._raw.ship || {})
            .find((s) => KC3Master.isRegularShip(s.api_id) && s.api_yomi === yomi);
          if (ship) {
            this.selectShip(RemodelDb.originOf(ship.api_id), true);
          }
        },

        goQuotes() {
          KC3Strategy2.utils.gotoPage("quotes", { id: this.shipId });
        },

        toggleSalt() {
          const saltList = ConfigManager.salt_list;
          const saltPos = saltList.indexOf(this.shipData.kc3_bship);
          if (saltPos >= 0) {
            saltList.splice(saltPos, 1);
          } else {
            saltList.push(this.shipData.kc3_bship);
          }
          ConfigManager.save();
          this.saltVersion += 1;
        },

        /** Html tooltips build their content on hover, from the current ship. */
        setupTooltips() {
          const root = $(this.$el);
          root.find(".equipments .equipment .slotitem").each((index, el) => {
            $(el).lazyTooltip(() => (this.slotTips[index] ? this.slotTips[index]() : ""));
          });
          root.find(".remodel_blueprint .rsc_icon").lazyTooltip(
            () => (this.remodelTip ? this.remodelTip() : "")
          );
        },
      },
    }
  );
})();
