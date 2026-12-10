(() => {
  "use strict";
  /* global KC3Strategy2 */

  const Constants = KC3Strategy2.gearsConstants;
  const EMPTY_ICON = "/assets/img/ui/empty.png";

  /** Route and settings keep "all" as text and other types as numbers. */
  const normalizeType = (type) => String(type) === "all" ? "all" : Number(type);

  const loadSettings = () => {
    const settings = JSON.parse(JSON.stringify(Constants.DEFAULT_SETTINGS));
    return Object.assign(settings, localStorage.getObject(Constants.SETTINGS_KEY) || {});
  };

  /**
   * Build the comparators. For equipment, greater usually means better,
   * so the comparison is flipped.
   */
  const buildComparators = () => {
    const comparators = {};
    const sumAll = (obj) => Constants.ALL_PROPERTIES
      .map((p) => obj.stats[p] || 0)
      .reduce((a, b) => a + b, 0);
    const mkComparator = (getter) => (a, b) => {
      const result = getter(b) - getter(a);
      // Additionally, if they look the same on the given stat,
      // we compare all properties by taking their sum.
      if (result === 0) {
        return sumAll(b) - sumAll(a)
          || a.id - b.id;
      }
      return result;
    };
    Constants.ALL_PROPERTIES.forEach((property) => {
      comparators[property] = mkComparator((obj) => obj.stats[property]);
    });
    comparators.overall = (a, b) => sumAll(b) - sumAll(a)
      || a.id - b.id;
    comparators.type = (a, b) => a.type_id - b.type_id
      || comparators[Constants.DEFAULT_COMPARE["t" + a.type_id] || "overall"](a, b)
      || a.id - b.id;
    comparators.total = (a, b) => (b.held.length + b.extras.length) - (a.held.length + a.extras.length)
      || b.extras.length - a.extras.length
      || a.type_id - b.type_id
      || a.id - b.id;
    // In-game it sorted by sp(api_type[2]) asc, masterId asc, itemId asc
    comparators.ingame = (a, b) => a.category - b.category
      || a.id - b.id;
    return comparators;
  };

  /**
   * Build details of gear instances. Notes: 'locked' emojis have to be
   * UTF16 escaped for compatibility of old browser.
   */
  const getItemList = (held = [], extras = []) => held.concat(extras)
    .sort((a, b) => a.id - b.id)
    .map((i) => `#${i.id}\t★+${i.level}`
      + `\t${!i.locked
        ? (!i.holder ? "🔓" : "🔑")
        : (!i.holder ? "🔒" : "🔐")}`);

  KC3Strategy2.components.Gears = KC3Strategy2.loadComponent(
    "components/gears/gears.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
      },
      data() {
        return {
          settings: loadSettings(),
          typeId: 1,
          itemId: 0,
          compareMethod: "overall",
          version: 0,
          showJapanese: ConfigManager.language !== "jp",
        };
      },
      computed: {
        typeIcons() {
          const types = this.settings.groupIconsByType
            ? Constants.GROUPED_TYPES
            // Skip Saiun (Disassembled for Transport)
            : KC3Master.all_slotitem_icontypes().filter((type) => type !== 41);
          return types.map((type) => ({
            type,
            icon: KC3Meta.itemIcon(type),
            title: KC3Meta.gearTypeName(3, type),
          }));
        },
        /** Slot items of the current type, sorted, with type totals. */
        listing() {
          // Items are not reactive; `version` changes after each load.
          if (!this.version) {
            return {
              items: [],
              typeStats: null,
            };
          }
          const items = this.slotItemsOfType(this.typeId);
          const typeStats = {
            total: 0,
            unheld: 0,
            unlocked: 0,
            nostar: 0,
          };
          items.forEach((slotitem) => {
            typeStats.total += slotitem.held.length + slotitem.extras.length;
            typeStats.unheld += slotitem.extras.length;
            slotitem.held.concat(slotitem.extras).forEach((itemSimple) => {
              typeStats.unlocked += !itemSimple.locked & 1;
              typeStats.nostar += !itemSimple.level & 1;
            });
          });
          if (this.typeId === "all") {
            typeStats.useitem = typeStats.total - KC3GearManager.countNonUseitem();
          }
          const comparator = this.comparators[this.compareMethod];
          if (comparator) {
            items.sort(comparator);
          }
          return {
            items,
            typeStats,
          };
        },
        /** Check available items and show or hide sorters accordingly. */
        sorters() {
          const typeId = this.typeId;
          const statSets = {};
          Constants.ALL_PROPERTIES.forEach((p) => {
            statSets[p] = new Set();
          });
          // Grab stat from all available slotitems
          this.listing.items.forEach((slotitem) => {
            Constants.ALL_PROPERTIES.forEach((p) => statSets[p].add(slotitem.stats[p]));
          });
          // Show special stats icon for interceptor and land base fighter
          const isInterceptor = KC3GearManager.interceptorsType3Ids.includes(Number(typeId));
          const stats = Object.keys(Constants.STAT_TERMS).map((p) => {
            let icon = p;
            let title = Constants.STAT_TERMS[p];
            if (isInterceptor && p === "ht") {
              icon = "ib";
              title = "ShipAccAntiBomber";
            } else if (isInterceptor && p === "ev") {
              icon = "if";
              title = "ShipEvaInterception";
            }
            const hidden = (statSets[p].size <= 1 && Constants.DEFAULT_COMPARE["t" + typeId] !== p)
              || (p === "or" && !KC3GearManager.landBasedAircraftType3Ids.includes(Number(typeId)))
              || (typeId === "all" && Constants.ALL_TYPES_HIDDEN.includes(p));
            return {
              key: p,
              icon: KC3Meta.statIcon(icon),
              title: this.$t(title),
              hidden,
            };
          });
          const extras = Constants.EXTRA_SORTERS.map((key) => ({
            key,
            label: this.$t(Constants.EXTRA_SORTER_TERMS[key][0]),
            title: this.$t(Constants.EXTRA_SORTER_TERMS[key][1]),
            hidden: key === "type" && typeId !== "all",
          }));
          return stats.concat(extras).filter((sorter) => !sorter.hidden);
        },
        cards() {
          const dayOfWeek = Date.getJstDate().getDay();
          return this.listing.items.map((slotitem) => ({
            id: slotitem.id,
            elementId: `gears-${slotitem.type_id}-${slotitem.id}`,
            icon: KC3Meta.itemIcon(slotitem.type_id),
            iconTitle: `[${slotitem.id}]\n${getItemList(slotitem.held, slotitem.extras).join("\n")}`,
            english: slotitem.english,
            japanese: slotitem.japanese,
            stats: Constants.ALL_PROPERTIES
              .map((statName) => this.slotitemStat(slotitem, statName))
              .filter((stat) => stat),
            days: KC3Strategy2.constants.WEEKDAY_KEYS
              .map((day, dayIndex) => {
                const ships = this.upgrades[day] && this.upgrades[day][slotitem.id];
                return Array.isArray(ships) && {
                  label: Date.getDayName(dayIndex),
                  title: ships.map((shipId) => KC3Meta.shipName(shipId)).join(", "),
                  href: KC3Strategy2.utils.hashRoute("akashi", { day, gear_id: slotitem.id }),
                  selected: dayIndex === dayOfWeek,
                };
              })
              .filter((day) => day),
            levels: Object.keys(slotitem.arranged).map((star) => {
              const level = slotitem.arranged[star];
              return {
                star,
                countHtml: "x" + (level.heldCount + level.extraCount)
                  + (!level.heldCount ? "" : this.$t("EquipmentListEquipLabel").format(level.heldCount, level.extraCount)),
                holders: level.heldCount ? this.holderList(level) : [],
              };
            }),
            totalHtml: this.$t("EquipmentListTotalLabel").format(
              slotitem.held.length + slotitem.extras.length,
              !slotitem.held.length ? "" : this.$t("EquipmentListEquipLabel").format(slotitem.held.length, slotitem.extras.length)
            ),
          }));
        },
        footerHtml() {
          const typeStats = this.listing.typeStats;
          if (!typeStats) {
            return "";
          }
          return this.$t("EquipmentListSummaryFooter").format(
            typeStats.total, typeStats.unheld, typeStats.unlocked,
            typeStats.useitem === undefined ? "" : this.$t("EquipmentListUseitemLabel").format(
              typeStats.useitem,
              "{0} /{1}".format(KC3GearManager.countNonUseitem(), PlayerManager.hq.gearSlots)
            )
          );
        },
      },
      created() {
        // Not reactive: rebuilt on each load, read through `version`.
        this.comparators = buildComparators();
        this.gearItems = {};
        this.upgrades = {};
        this.alive = true;
        this.cancelLoad = null;
        /** Left/Right arrows switch to the previous/next type. */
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
        this.applyRoute(KC3Strategy2.utils.parseRoute().params);
        this.cancelLoad = KC3Strategy2.utils.afterPaint(() => this.loadData());
        document.addEventListener("keydown", this.onKeydown);
      },
      beforeUnmount() {
        document.removeEventListener("keydown", this.onKeydown);
        this.alive = false;
        if (this.cancelLoad) {
          this.cancelLoad();
          this.cancelLoad = null;
        }
      },
      methods: {
        // #region SETTINGS

        saveSettings() {
          localStorage.setObject(Constants.SETTINGS_KEY, this.settings);
        },
        toggleGroupByType() {
          this.settings.groupIconsByType = !this.settings.groupIconsByType;
          this.saveSettings();
        },
        resetSettings() {
          localStorage.removeItem(Constants.SETTINGS_KEY);
          this.settings = loadSettings();
          this.select({});
        },

        // #endregion

        // #region DATA

        /** Prepares latest player data, then the static Akashi data. */
        loadData() {
          // Reload data from local storage
          KC3ShipManager.load();
          KC3GearManager.load();
          PlayerManager.loadBases();
          this.gearItems = this.compileItems();
          fetch("../../data/akashi.json")
            .then((response) => response.json())
            .catch((error) => {
              console.warn("Failed to load akashi.json", error);
              return {};
            })
            .then((upgrades) => {
              if (!this.alive) {
                return;
              }
              this.upgrades = upgrades;
              this.version += 1;
              this.scrollToItem();
            });
        },
        /**
         * Compile equipment holders, then group gear instances by
         * icon type and master id.
         * @returns {Object} `{ t<type>: { s<masterId>: slotitem } }`
         */
        compileItems() {
          const holders = {};
          const items = {};
          // Check a ship's equipment slots and ex-slot
          Object.values(KC3ShipManager.list).forEach((ship) => {
            ship.items.forEach((itemId) => {
              if (itemId > 0) {
                holders["s" + itemId] = ship;
              }
            });
            if (ship.ex_item > 0) {
              holders["s" + ship.ex_item] = ship;
            }
          });
          // Check LBAS slots of aircraft
          Object.values(PlayerManager.bases).forEach((landBase) => {
            (landBase.planes || []).forEach((plane) => {
              if (plane.api_slotid > 0) {
                holders["s" + plane.api_slotid] = landBase;
              }
            });
          });
          Object.values(KC3GearManager.list).forEach((gear) => {
            const master = gear.master();
            if (!master) {
              return;
            }
            const typeKey = "t" + master.api_type[3];
            const thisType = items[typeKey] = items[typeKey] || {};
            const slotKey = "s" + master.api_id;
            if (!thisType[slotKey]) {
              thisType[slotKey] = {
                id: gear.masterId,
                type_id: master.api_type[3],
                category: KC3Master.equip_type_sp(gear.masterId, master.api_type[2]),
                english: gear.name(),
                japanese: master.api_name,
                stats: {
                  fp: master.api_houg,
                  tp: master.api_raig,
                  aa: master.api_tyku,
                  ar: master.api_souk,
                  as: master.api_tais,
                  ev: master.api_houk,
                  ls: master.api_saku,
                  dv: master.api_baku,
                  ht: master.api_houm,
                  rn: master.api_leng,
                  or: master.api_distance,
                  // Following not real stats, sc = super categories this icon type belonged to
                  sc: KC3Meta.itemTypesByType3(master.api_type[3]).length,
                  dc: gear.isDepthCharge() & 1,
                  dp: gear.isDepthChargeProjector() & 1,
                  ap: KC3GearManager.aswArmorPenetrationIds.includes(gear.masterId) & 1,
                  rk: KC3GearManager.antiLandDiveBomberIds.includes(gear.masterId) & 1,
                  rm: KC3GearManager.highAltitudeInterceptorIds.includes(gear.masterId) & 1,
                  hk: KC3GearManager.evadeAntiAirFireIds.includes(gear.masterId)
                    ? Math.max(0, 2 - KC3Meta.antiAirResistMods(gear.masterId).sumValues())
                    : 0,
                },
                held: [],
                extras: [],
                arranged: {},
              };
            }
            const item = thisType[slotKey];
            const holder = holders["s" + gear.itemId];
            const level = item.arranged[gear.stars] = item.arranged[gear.stars] || {
              held: [],
              holder: {},
              extraCount: 0,
              heldCount: 0,
            };
            if (holder) {
              // Add this item to the instances if being held by someone
              const itemSimple = {
                id: gear.itemId,
                level: gear.stars,
                locked: gear.lock,
                holder,
              };
              item.held.push(itemSimple);
              level.held.push(itemSimple);
              const byHolder = level.holder[holder.rosterId] = level.holder[holder.rosterId] || {
                held: [],
                holder,
                inexslot: holder.ex_item === gear.itemId,
                count: 0,
              };
              byHolder.held.push(itemSimple);
              byHolder.count += 1;
              level.heldCount += 1;
            } else {
              // It's an extra equip on inventory
              item.extras.push({
                id: gear.itemId,
                level: gear.stars,
                locked: gear.lock,
              });
              level.extraCount += 1;
            }
          });
          return items;
        },
        /** Slot items of one icon type, or of every type in type order for "all". */
        slotItemsOfType(typeId) {
          const typeKeys = typeId === "all"
            ? Object.keys(this.gearItems)
              .map((key) => Number(key.slice(1)))
              .sort((a, b) => a - b)
              .map((type) => "t" + type)
            : ["t" + typeId];
          return typeKeys.reduce((list, key) => list.concat(Object.values(this.gearItems[key] || {})), []);
        },

        // #endregion

        // #region VIEW

        /** Holders of one star level, ships or land bases. */
        holderList(level) {
          return Object.keys(level.holder).map((rosterId) => {
            const entry = level.holder[rosterId];
            const holder = entry.holder;
            if (holder instanceof KC3LandBase) {
              return {
                key: "lbas" + rosterId,
                ship: false,
                icon: KC3Meta.itemIcon(33),
                iconTitle: getItemList(level.held).join("\n"),
                name: this.$t("EquipmentListLbasWorld").format(holder.map),
                nameTitle: null,
                info: `#${holder.rid}`,
                count: `x${entry.count}`,
              };
            }
            const masterId = holder.masterId;
            return {
              key: "ship" + rosterId,
              ship: true,
              masterId,
              exslot: !!entry.inexslot,
              icon: KC3Meta.shipIcon(masterId, EMPTY_ICON),
              iconTitle: `[${masterId}] ${holder.name()} #${holder.rosterId}\n${getItemList(entry.held).join("\n")}`,
              name: holder.name(),
              nameTitle: `#${rosterId} ${holder.name()}${!holder.lock ? " 🔓" : ""}`,
              info: `Lv${holder.level}`,
              count: `x${entry.count}`,
            };
          });
        },
        /**
         * Determine if an item has a specific stat.
         * @returns {Object|null} Cell data, or null when the stat is hidden.
         */
        slotitemStat(slotitem, statName) {
          const value = slotitem.stats[statName];
          const cell = {
            key: statName,
            icon: KC3Meta.statIcon(statName),
            title: Constants.STAT_TERMS[statName] ? this.$t(Constants.STAT_TERMS[statName]) : "",
            text: "",
            noval: false,
            wide: false,
          };
          if (statName === "sc") {
            // Show its super category icon as an indicator if this icon belonged to 2 more categories
            return value > 1 ? Object.assign(cell, {
              icon: KC3Meta.itemIcon(KC3Meta.itemUniqueIconByType2(slotitem.category, slotitem.type_id)),
              title: KC3Meta.gearTypeName(2, slotitem.category),
              noval: true,
            }) : null;
          }
          if (Constants.FLAG_PROPERTIES.includes(statName)) {
            return value ? Object.assign(cell, { noval: true }) : null;
          }
          if (statName === "hk") {
            return value > 0 ? Object.assign(cell, {
              text: "x{0}/x{1}".format(KC3Meta.antiAirResistMods(slotitem.id)),
              wide: true,
            }) : null;
          }
          if (value === 0
            || (statName === "or" && !KC3GearManager.landBasedAircraftType3Ids.includes(slotitem.type_id))) {
            return null;
          }
          const isInterceptor = KC3GearManager.interceptorsType2Ids.includes(Number(slotitem.category));
          // Accuracy icon -> anti-bomber
          if (statName === "ht" && isInterceptor) {
            cell.title = this.$t("ShipAccAntiBomber");
            cell.icon = KC3Meta.statIcon("ib");
          }
          // Evasion icon -> interception
          if (statName === "ev" && isInterceptor) {
            cell.title = this.$t("ShipEvaInterception");
            cell.icon = KC3Meta.statIcon("if");
          }
          cell.text = statName === "rn" ? KC3Meta.gearRange(value) : value;
          return cell;
        },
        iconFallback(event) {
          if (!event.target.src.endsWith(EMPTY_ICON)) {
            event.target.src = EMPTY_ICON;
          }
        },

        // #endregion

        // #region ROUTE

        /**
         * Apply type, item and sort from route params, then save them as
         * the recent type and its sort.
         * @param {URLSearchParams} params - Route params.
         */
        applyRoute(params) {
          const settings = this.settings;
          const typeId = normalizeType(params.get("type")
            || settings.recentType
            || this.typeIcons[0].type);
          const typeSettings = settings.types[typeId];
          const sortMethod = params.get("sort") || (typeSettings && typeSettings.sort) || undefined;
          this.typeId = typeId;
          this.itemId = Number(params.get("id")) || 0;
          this.compareMethod = sortMethod || Constants.DEFAULT_COMPARE["t" + typeId] || "overall";
          if (!this.comparators[this.compareMethod]) {
            console.warn("Missing comparator for:", this.compareMethod);
          }
          settings.recentType = typeId;
          settings.types[typeId] = settings.types[typeId] || {};
          settings.types[typeId].sort = sortMethod;
          this.saveSettings();
        },
        /**
         * Change the route in place, like `syncRoute` in sortie-logs.
         * `replaceState` fires no `popstate`, so the page is not remounted
         * and loaded data is kept; this avoids the empty-list flicker.
         */
        select(params) {
          const query = {};
          Object.keys(params).forEach((key) => {
            if (params[key]) {
              query[key] = params[key];
            }
          });
          const url = new URL(window.location.href);
          url.search = "";
          url.hash = KC3Strategy2.utils.hashRoute("gears", query);
          window.history.replaceState(null, "", url.href);
          this.applyRoute(new URLSearchParams(query));
          this.scrollToItem();
        },
        selectType(type) {
          this.select({ type });
        },
        /**
         * Switch to the previous or next type in the visible icon order,
         * "all" included, wrapping around at both ends.
         * @param {number} step - -1 for previous, 1 for next.
         */
        stepType(step) {
          const types = this.typeIcons.map((icon) => icon.type).concat("all");
          const index = types.indexOf(this.typeId);
          // A type not in the list (index -1) goes to the first or last one
          const next = index < 0
            ? (step > 0 ? 0 : types.length - 1)
            : (index + step + types.length) % types.length;
          this.selectType(types[next]);
        },
        selectSort(sort) {
          this.select({
            type: this.typeId,
            id: this.itemId,
            sort,
          });
        },
        /** Ensure scroll window to specified anchor. */
        scrollToItem() {
          if (!this.version || this.itemId <= 0) {
            return;
          }
          this.$nextTick(() => {
            const target = this.$el.querySelector(`.slotitem[id$="-${this.itemId}"]`);
            if (target) {
              target.scrollIntoView();
            }
          });
        },

        // #endregion

        // #region OPEN

        openGear(card, event) {
          if (event.altKey) {
            this.select({
              type: this.typeId,
              id: card.id,
            });
          } else {
            KC3Strategy2.utils.gotoPage("mstgear", { id: card.id });
          }
        },
        openShip(masterId) {
          KC3Strategy2.utils.gotoPage("mstship", { id: masterId });
        },

        // #endregion
      },
    }
  );
})();
