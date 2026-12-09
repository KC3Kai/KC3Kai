(() => {
  "use strict";
  /* global KC3Strategy2 */

  const ITEM_TYPES = [6, 7, 8, 9, 45, 46, 58, 60, 39, 40, 59, 10, 51, 50, 43, 33, 37, 48, 49, 38, 56, 57, 44, 47, 21, 22];
  const STATS = [
    ["fp", "ShipFire"],
    ["tp", "ShipTorpedo"],
    ["aa", "ShipAntiAir"],
    ["ar", "ShipArmor"],
    ["as", "ShipAsw"],
    ["ev", "ShipEvasion"],
    ["ls", "ShipLos"],
    ["dv", "ShipBombing"],
    ["ht", "ShipAccuracy"],
    ["rn", "ShipLength"],
    ["or", "ShipRadius"],
    ["hk", "ShipGearEvadeAAFire"],
    ["rk", "ShipGearAntiLand"],
    ["rm", "ShipGearHighAltitude"],
  ];

  // #region DATA

  /** Sort master items by the two main stats of their type, then common stats. */
  const sortMasterItem = (a, b) => {
    const type = a.type_id;
    let s1 = "aa", s2 = "aa";
    switch (type) {
      case 6: case 45: case 43: case 60: // (Night/Seaplane/Jet) fighter
        s1 = "aa"; s2 = "fp"; break;
      case 7: case 58: case 39: case 40: case 59: // (Night/Flying-wing) Dive/Jet bomber
        s1 = "dv"; s2 = "aa"; break;
      case 8: case 46: // (Night) Torpedo bomber
        s1 = "tp"; s2 = "as"; break;
      case 9: case 33: // Recon / Large flying boat
        s1 = "ls"; s2 = "or"; break;
      case 10: // Seaplane Bomber/Recon
        s1 = "dv"; s2 = "ls"; break;
      case 51: // Seaplane Night Bomber
        s1 = "dv"; s2 = "ls"; break;
      case 50: // Seaplane Night Recon
        s1 = "ht"; s2 = "ls"; break;
      case 37: // LB Attacker
      case 48: // LB Assault
        s1 = "dv"; s2 = "tp"; break;
      case 38: // Interceptor (ht = Anti-bomber)
      case 56: // LB Jet Fighter
      case 57: // LB Canard Interceptor
        s1 = "ht"; s2 = "aa"; break;
      case 44: // LB Fighter (ev = Interception)
        s1 = "aa"; s2 = "ev"; break;
      case 21: case 47: // Autogyro, LB ASW bomber
        s1 = "as"; s2 = "dv"; break;
      case 22: // ASW-PBY
        s1 = "dv"; s2 = "as"; break;
    }
    return b.stats[s1] - a.stats[s1]
      || b.stats[s2] - a.stats[s2]
      || b.stats.ht - a.stats.ht
      || b.stats.ev - a.stats.ev
      || b.stats.ls - a.stats.ls
      || a.id - b.id;
  };

  /** Squad names, without empty names or planes that no longer exist. */
  const loadCleanedSquadNames = () => {
    let squadNames = {};
    try {
      squadNames = JSON.parse(localStorage.planes || "{}");
    } catch (error) {
      console.log("Unexpected plane names in storage: " + localStorage.planes, error);
    }
    const isGearCached = KC3GearManager.count() > 0;
    Object.keys(squadNames).forEach((pkey) => {
      if (!squadNames[pkey]
        || (isGearCached && KC3GearManager.get(pkey.substr(1)).isDummy())) {
        delete squadNames[pkey];
      }
    });
    localStorage.planes = JSON.stringify(squadNames);
    return squadNames;
  };

  /**
   * Master items by type, with their owned instances and the holder of each.
   * @returns {{items: Object, holders: Object, slotNums: Object}}
   */
  const compileItems = () => {
    const holders = {};
    const slotNums = {};
    // Compile equipment holders, no plane is able to be equipped in ex-slot for now
    Object.values(KC3ShipManager.list).forEach((ship) => {
      ship.items.forEach((itemId, slot) => {
        if (itemId > 0) {
          holders["s" + itemId] = ship;
          slotNums["s" + itemId] = slot;
        }
      });
    });
    PlayerManager.bases.forEach((landBase) => {
      landBase.planes.forEach((squad) => {
        if (squad.api_slotid > 0) {
          holders["s" + squad.api_slotid] = landBase;
        }
      });
    });
    (PlayerManager.baseConvertingSlots || []).forEach((itemId) => {
      holders["s" + itemId] = "LbasMoving";
    });
    const items = {};
    Object.values(KC3GearManager.list).forEach((gear) => {
      const masterItem = gear.master();
      if (!masterItem) return;
      const typeKey = "t" + masterItem.api_type[3];
      const thisType = items[typeKey] = items[typeKey] || {};
      if (thisType["s" + masterItem.api_id] === undefined) {
        thisType["s" + masterItem.api_id] = {
          id: gear.masterId,
          category_id: masterItem.api_type[2],
          type_id: masterItem.api_type[3],
          english: gear.name(),
          japanese: masterItem.api_name,
          stats: {
            fp: masterItem.api_houg,
            tp: masterItem.api_raig,
            aa: masterItem.api_tyku,
            ar: masterItem.api_souk,
            as: masterItem.api_tais,
            ev: masterItem.api_houk,
            ls: masterItem.api_saku,
            dv: masterItem.api_baku,
            ht: masterItem.api_houm,
            rn: masterItem.api_leng,
            or: masterItem.api_distance,
            rk: KC3GearManager.antiLandDiveBomberIds.includes(gear.masterId) & 1,
            rm: KC3GearManager.highAltitudeInterceptorIds.includes(gear.masterId) & 1,
            hk: KC3GearManager.evadeAntiAirFireIds.includes(gear.masterId) & 1,
          },
          instances: [],
        };
      }
      const thisMasterItem = thisType["s" + masterItem.api_id];
      thisMasterItem.instances.push(gear);
    });
    const sortSlotItem = (a, b) => (
      // Order by proficiency desc first
      b.ace - a.ace || a.itemId - b.itemId
    );
    Object.keys(items).forEach((typeKey) => {
      items[typeKey] = Object.values(items[typeKey]);
      items[typeKey].forEach((masterItem) => masterItem.instances.sort(sortSlotItem));
      items[typeKey].sort(sortMasterItem);
    });
    return { items, holders, slotNums };
  };

  // #endregion

  KC3Strategy2.components.Aircraft = KC3Strategy2.loadComponent(
    "components/aircraft/aircraft.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
      },
      data: () => ({
        typeId: ITEM_TYPES[0],
        showJapanese: ConfigManager.language != "jp",
        loaded: false,
        squadNames: {},
      }),
      computed: {
        typeIcons() {
          return ITEM_TYPES.map((type) => ({
            type,
            icon: KC3Meta.itemIcon(type),
            title: KC3Meta.gearTypeName(3, type),
          }));
        },
        slotItems() {
          if (!this.loaded) {
            return [];
          }
          const typeId = this.typeId;
          const isInterceptor = KC3GearManager.interceptorsType3Ids.includes(typeId);
          return (this.compiled.items["t" + typeId] || []).map((slotItem) => ({
            id: slotItem.id,
            icon: KC3Meta.itemIcon(typeId),
            english: slotItem.english,
            japanese: slotItem.japanese,
            stats: STATS.map(([stat, term]) => this.slotitemStat(slotItem, stat, term, isInterceptor))
              .filter((stat) => stat.show),
            instances: slotItem.instances.map((plane) => this.planeRow(slotItem, plane)),
          }));
        },
      },
      created() {
        /** Left/Right arrows switch to the previous/next type, as in gears. */
        this.onKeydown = (event) => {
          const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
          const target = event.target;
          if (!step || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
            || target.isContentEditable
            || ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName)) {
            return;
          }
          event.preventDefault();
          this.stepType(step);
        };
      },
      mounted() {
        const type = Number(KC3Strategy2.utils.parseRoute().params.get("type"));
        if (ITEM_TYPES.includes(type)) {
          this.typeId = type;
        }
        this.cancelLoad = KC3Strategy2.utils.afterPaint(() => this.reload());
        document.addEventListener("keydown", this.onKeydown);
      },
      beforeUnmount() {
        document.removeEventListener("keydown", this.onKeydown);
        this.cancelLoad();
      },
      methods: {
        /** Prepares latest player data. */
        reload() {
          KC3ShipManager.load();
          KC3GearManager.load();
          PlayerManager.loadBases();
          this.squadNames = loadCleanedSquadNames();
          this.compiled = compileItems();
          this.loaded = true;
        },
        /** Shows another type in place, the route keeps the type. */
        showType(type) {
          this.typeId = type;
          const url = new URL(window.location.href);
          url.search = "";
          url.hash = KC3Strategy2.utils.hashRoute("aircraft", { type });
          window.history.replaceState(null, "", url.href);
        },
        /**
         * Switch to the previous or next type, wrapping around at both ends.
         * @param {number} step - -1 for previous, 1 for next.
         */
        stepType(step) {
          const index = ITEM_TYPES.indexOf(this.typeId);
          this.showType(ITEM_TYPES[(index + step + ITEM_TYPES.length) % ITEM_TYPES.length]);
        },
        /** Determine if an item has a specific stat. */
        slotitemStat(slotItem, stat, term, isInterceptor) {
          const value = slotItem.stats[stat];
          const result = { stat, show: false, text: "", icon: KC3Meta.statIcon(stat), title: KC3Meta.term(term) };
          if (isInterceptor && stat === "ht") {
            Object.assign(result, { icon: KC3Meta.statIcon("ib"), title: KC3Meta.term("ShipAccAntiBomber") });
          } else if (isInterceptor && stat === "ev") {
            Object.assign(result, { icon: KC3Meta.statIcon("if"), title: KC3Meta.term("ShipEvaInterception") });
          }
          if (stat === "rk" || stat === "rm") {
            result.show = !!value;
          } else if (stat === "hk") {
            result.show = !!value;
            if (value) {
              result.text = "x{0}/x{1}".format(KC3Meta.antiAirResistMods(slotItem.id));
              result.wide = true;
            }
          } else if (value !== 0 && (stat !== "or"
            || KC3GearManager.landBasedAircraftType3Ids.indexOf(slotItem.type_id) > -1)) {
            result.show = true;
            result.text = stat === "rn" ? KC3Meta.gearRange(value) : value;
          }
          return result;
        },
        /** One owned plane with its holder, capacity and fighter power. */
        planeRow(slotItem, plane) {
          const rosterId = plane.itemId;
          const holder = this.compiled.holders["s" + rosterId];
          const row = {
            rosterId,
            title: `[${slotItem.id}] #${rosterId}`,
            unlocked: !plane.lock,
            stars: plane.stars > 0 ? (plane.stars > 9 ? "m" : plane.stars) : "",
            chev: plane.ace > 0 ? "/assets/img/client/achev/" + plane.ace + ".png" : "",
            slot: "",
            aaval: "",
            holder: null,
          };
          if (!holder) {
            // Compute fighter power when not equipped by a slot
            row.aaval = Math.qckInt("floor", slotItem.stats.aa + (
              // Add improvement bonus to AA stat
              ConfigManager.air_formula == 1 ? 0 : plane.aaStatImprovementBonus()
            ) + (
              // Add Interception power to AA stat
              1.5 * (KC3GearManager.interceptorsType2Ids.includes(slotItem.category_id) ? slotItem.stats.ev : 0)
            ), 1);
            return row;
          }
          let capacity = 0;
          if (holder instanceof KC3LandBase) {
            row.holder = { icon: KC3Meta.itemIcon(33), nameHtml: KC3Meta.term("AircraftListLbasWorld").format(holder.map), level: "#" + holder.rid };
            capacity = (holder.planes.find((s) => s.api_slotid === rosterId) || {}).api_max_count || "?";
          } else if (holder === "LbasMoving") {
            row.holder = { icon: KC3Meta.itemIcon(33), nameHtml: KC3Meta.term("AircraftListLbasMoving"), level: "" };
            capacity = "";
          } else {
            row.holder = {
              icon: KC3Meta.shipIcon(holder.masterId),
              iconTitle: `[${holder.masterId}] #${holder.rosterId}`,
              masterId: holder.masterId,
              name: holder.name(),
              level: KC3Meta.term("LevelShort") + holder.level,
            };
            capacity = holder.slotSize(this.compiled.slotNums["s" + rosterId]);
          }
          if (capacity > 0) {
            // Compute fighter power for ace & improvement according setting
            row.aaval = ConfigManager.air_formula == 1
              ? plane.fighterPower(capacity)
              : "~" + plane.fighterVeteran(capacity);
          }
          row.slot = capacity;
          return row;
        },
        saveSquadName(rosterId, event) {
          this.squadNames["p" + rosterId] = event.target.value;
          localStorage.planes = JSON.stringify(this.squadNames);
        },
        openGear(masterId) {
          KC3Strategy2.utils.gotoPage("mstgear", { id: masterId });
        },
        openShip(masterId) {
          KC3Strategy2.utils.gotoPage("mstship", { id: masterId });
        },
      },
    }
  );
})();
