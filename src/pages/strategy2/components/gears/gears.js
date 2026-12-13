(() => {
  "use strict";
  /* global KC3Strategy2 */

  const Constants = KC3Strategy2.gearsConstants;
  const Utils = KC3Strategy2.gearsUtils;
  const EMPTY_ICON = "/assets/img/ui/empty.png";

  /**
   * The akashi.json request, shared by every mount: the file never
   * changes while the page is open, so it is fetched once.
   * @type {?Promise<Object>}
   */
  let akashiRequest = null;

  KC3Strategy2.components.Gears = KC3Strategy2.loadComponent(
    "components/gears/gears.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
        "order-type-select": KC3Strategy2.components.OrderTypeSelect,
        "icon-select": KC3Strategy2.components.IconSelect,
      },
      data() {
        return {
          settings: Utils.loadSettings(),
          typeId: 1,
          catIds: [],
          itemId: 0,
          compareMethod: "overall",
          version: 0,
          shownCount: 0,
          showJapanese: ConfigManager.language !== "jp",
          sortAllIcon: Utils.sortIcon(Constants.SORT_ICON_ALL),
          keyLevel: 0,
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
        isIngame() {
          return this.settings.filterMode === "ingame";
        },
        /**
         * In-game categories with titles and icon URLs. Mains and subs
         * without types stay, like in game; types in no main go to a last
         * "other" main, one sub per type.
         */
        ingameCategories() {
          const mapped = new Set();
          const mains = Constants.INGAME_CATEGORIES
            .map((main) => {
              const subs = main.subs
                .map((sub) => {
                  sub.types.forEach((type) => mapped.add(type));
                  return {
                    id: sub.id,
                    icon: Utils.sortIcon(sub.icon),
                    title: sub.subs
                      ? Utils.categoryTitle(sub.subs)
                      : Utils.typeTitle(sub.types),
                    types: Utils.uniqueTypes(sub.types),
                    subs: sub.subs,
                  };
                });
              const types = Utils.uniqueTypes([].concat(...subs.map((sub) => sub.types)));
              return {
                id: main.id,
                icon: Utils.sortIcon(main.icon),
                title: Utils.typeTitle(types),
                types,
                subs,
              };
            });
          // Skip Saiun (Disassembled for Transport), as the icon row does
          const otherTypes = KC3Master.all_slotitem_icontypes()
            .filter((type) => type !== 41 && !mapped.has(type));
          if (otherTypes.length) {
            mains.push({
              id: "other",
              icon: Utils.sortIcon(Constants.SORT_ICON_OTHER),
              title: Utils.typeTitle(otherTypes),
              types: otherTypes,
              subs: otherTypes.map((type) => ({
                id: String(type),
                icon: KC3Meta.itemIcon(type),
                title: Utils.typeTitle([type]),
                types: [type],
              })),
            });
          }
          return mains;
        },
        /** Main category options of the in-game dropdown. */
        mainOptions() {
          return this.ingameCategories.map((main) => ({
            id: main.id,
            icon: main.icon,
            title: main.title,
            children: main.subs.map((sub) => ({
              id: sub.id,
              icon: sub.icon,
              title: sub.title,
            })),
          }));
        },
        /** The picked main category, or undefined. */
        pickedMain() {
          return this.findCategory(this.catIds[0]);
        },
        /** The picked sub category, or undefined. */
        pickedSub() {
          return this.pickedMain && this.findSub(this.pickedMain, this.catIds[1]);
        },
        /** Sub category options of the picked main. */
        subOptions() {
          return this.pickedMain
            ? this.pickedMain.subs.map((sub) => ({
              id: sub.id,
              icon: sub.icon,
              title: sub.title,
            }))
            : [];
        },
        /** The picked icon type of the picked sub, or undefined. */
        pickedType() {
          return this.pickedSub && this.catIds[2]
            ? Number(this.catIds[2])
            : undefined;
        },
        /** Icon type options of the picked sub; none for a single type. */
        typeOptions() {
          return this.pickedSub && this.pickedSub.types.length > 1
            ? this.pickedSub.types.map((type) => ({
              id: String(type),
              icon: KC3Meta.itemIcon(type),
              title: Utils.typeTitle([type]),
            }))
            : [];
        },
        /** Number of shown in-game dropdowns: main, sub, type. */
        levelCount() {
          if (!this.pickedMain) {
            return 1;
          }
          return this.typeOptions.length
            ? 3
            : 2;
        },
        /** The dropdown the keys change (0 main, 1 sub, 2 type). */
        activeLevel() {
          return Math.min(this.keyLevel, this.levelCount - 1);
        },
        /** Icon types the current filter shows, in type order. */
        typeList() {
          // Items are not reactive; `version` changes after each load.
          if (!this.version) {
            return [];
          }
          if (!this.isIngame) {
            return this.typeId === "all"
              ? this.allTypes()
              : [this.typeId];
          }
          if (!this.pickedMain) {
            return this.allTypes();
          }
          if (this.pickedType) {
            return [this.pickedType];
          }
          return this.pickedSub
            ? this.pickedSub.types
            : this.pickedMain.types;
        },
        /** True when the filter shows every type. */
        isAllTypes() {
          return this.isIngame
            ? !this.pickedMain
            : this.typeId === "all";
        },
        /** Key of the saved sort in `settings.types`. */
        filterKey() {
          return this.isIngame
            ? `ingame:${this.catIds.join(":")}`
            : this.typeId;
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
          // In-game: the picked sub, or any sub of the picked main
          const subs = !this.isIngame
            ? undefined
            : this.pickedSub
              ? [this.pickedSub]
              : this.pickedMain && this.pickedMain.subs;
          const items = this.slotItemsOfTypes(this.typeList)
            .filter((slotitem) => !subs || subs.some((sub) => Utils.subHasItem(sub, slotitem)));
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
          if (this.isAllTypes) {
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
          const types = this.typeList;
          const isAllTypes = this.isAllTypes;
          const statSets = {};
          Constants.ALL_PROPERTIES.forEach((p) => {
            statSets[p] = new Set();
          });
          // Grab stat from all available slotitems
          this.listing.items.forEach((slotitem) => {
            Constants.ALL_PROPERTIES.forEach((p) => statSets[p].add(slotitem.stats[p]));
          });
          // Show special stats icon for interceptor and land base fighter
          const isInterceptor = types.length > 0
            && types.every((type) => KC3GearManager.interceptorsType3Ids.includes(type));
          const singleDefault = types.length === 1 && Constants.DEFAULT_COMPARE["t" + types[0]];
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
            const hidden = (statSets[p].size <= 1 && singleDefault !== p)
              || (p === "or" && (isAllTypes
                || !types.some((type) => KC3GearManager.landBasedAircraftType3Ids.includes(type))))
              || (isAllTypes && Constants.ALL_TYPES_HIDDEN.includes(p));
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
            hidden: key === "type" && types.length <= 1,
          }));
          const sorters = stats.concat(extras).filter((sorter) => !sorter.hidden);
          // Lead sorters first, in their order, then the rest
          const lead = Constants.LEAD_SORTERS;
          return sorters.filter((sorter) => lead.includes(sorter.key))
            .sort((a, b) => lead.indexOf(a.key) - lead.indexOf(b.key))
            .concat(sorters.filter((sorter) => !lead.includes(sorter.key)));
        },
        /** Cards of the shown rows; old cards come from the cache. */
        shownCards() {
          return this.listing.items
            .slice(0, this.shownCount)
            .map((slotitem) => this.cardOf(slotitem));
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
      watch: {
        /** A new list starts again from the first batch. */
        listing() {
          this.startBatches();
        },
        /** A hidden dropdown moves the key highlight to the last shown one. */
        levelCount(count) {
          this.keyLevel = Math.min(this.keyLevel, count - 1);
        },
      },
      created() {
        // Not reactive: rebuilt on each load, read through `version`.
        this.comparators = Utils.buildComparators();
        this.gearItems = {};
        this.upgrades = {};
        this.alive = true;
        this.cancelLoad = null;
        // Cards per slot item; a load makes new slot items, so old cards drop
        this.cardCache = new WeakMap();
        this.cancelBatch = null;
        /**
         * Arrow keys, or WASD. Default mode: Left/Right switch to the
         * previous/next type. In-game mode: Left/Right move the highlight
         * across the shown dropdowns, Up/Down step its option.
         */
        this.onKeydown = (event) => {
          const key = { a: "ArrowLeft", d: "ArrowRight", w: "ArrowUp", s: "ArrowDown" }[event.key.toLowerCase()]
            || event.key;
          const step = { ArrowLeft: -1, ArrowRight: 1 }[key];
          const optionStep = { ArrowUp: -1, ArrowDown: 1 }[key];
          const target = event.target;
          if ((!step && !optionStep) || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
            || target.isContentEditable
            || ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName)) {
            return;
          }
          // Default mode: Up/Down keep scrolling the page
          if (optionStep && !this.isIngame) {
            return;
          }
          event.preventDefault();
          if (!this.isIngame) {
            this.stepType(step);
            return;
          }
          if (step) {
            this.stepLevel(step);
            return;
          }
          [this.stepType, this.stepSub, this.stepTypeOption][this.activeLevel](optionStep);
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
        this.stopBatches();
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
        /**
         * Switch between the icon row and the in-game dropdowns, then
         * apply the recent filter of that mode.
         * @param {string} mode - "default" or "ingame".
         */
        setFilterMode(mode) {
          this.settings.filterMode = mode;
          this.select({});
        },
        toggleGroupByType() {
          this.settings.groupIconsByType = !this.settings.groupIconsByType;
          this.saveSettings();
        },
        /**
         * Reset the settings of the current filter mode to the defaults;
         * the filter mode and the other mode's settings stay.
         */
        resetSettings() {
          const settings = this.settings;
          const defaults = Constants.DEFAULT_SETTINGS;
          const isIngameKey = (key) => key.startsWith("ingame:");
          if (this.isIngame) {
            settings.recentCategory = defaults.recentCategory;
          } else {
            settings.groupIconsByType = defaults.groupIconsByType;
            settings.recentType = defaults.recentType;
          }
          Object.keys(settings.types)
            .filter((key) => isIngameKey(key) === this.isIngame)
            .forEach((key) => delete settings.types[key]);
          this.select({});
        },

        // #endregion

        // #region DATA

        /** Prepares latest player data, then the static Akashi data. */
        loadData() {
          // Reload data from local storage, unless start-up just loaded it
          if (!KC3Strategy2.utils.takeStartupData()) {
            KC3ShipManager.load();
            KC3GearManager.load();
          }
          // Start-up does not load the land bases
          PlayerManager.loadBases();
          this.gearItems = this.compileItems();
          akashiRequest = akashiRequest || fetch("../../data/akashi.json")
            .then((response) => response.json())
            .catch((error) => {
              console.warn("Failed to load akashi.json", error);
              return {};
            });
          akashiRequest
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
        /**
         * Every loaded icon type, in type order.
         * @returns {number[]} Icon types.
         */
        allTypes() {
          return Object.keys(this.gearItems)
            .map((key) => Number(key.slice(1)))
            .sort((a, b) => a - b);
        },
        /**
         * Slot items of icon types, in the given type order.
         * @param {number[]} types - Icon types.
         * @returns {Object[]} Slot items.
         */
        slotItemsOfTypes(types) {
          return types.reduce((list, type) => list.concat(Object.values(this.gearItems["t" + type] || {})), []);
        },
        /**
         * Main category of an id.
         * @param {string} catId - Main id.
         * @returns {Object|undefined} The main, or undefined if not found.
         */
        findCategory(catId) {
          return catId
            ? this.ingameCategories.find((main) => main.id === catId)
            : undefined;
        },
        /**
         * Sub category of an id in a main.
         * @param {Object} main - Main category.
         * @param {string} catSubId - Sub id.
         * @returns {Object|undefined} The sub, or undefined if not found.
         */
        findSub(main, catSubId) {
          return catSubId
            ? main.subs.find((sub) => sub.id === catSubId)
            : undefined;
        },
        /**
         * Valid leading levels of a category path: main, sub, then an icon
         * type of the sub. An unknown level drops it and all after it.
         * @param {string[]} ids - Category path.
         * @returns {string[]} The valid path.
         */
        parseCategory(ids) {
          const main = this.findCategory(ids[0]);
          if (!main) {
            return [];
          }
          const sub = this.findSub(main, ids[1]);
          if (!sub) {
            return [main.id];
          }
          return sub.types.includes(Number(ids[2]))
            ? [main.id, sub.id, String(Number(ids[2]))]
            : [main.id, sub.id];
        },

        /**
         * First main category that shows an icon type.
         * @param {number} type - Icon type.
         * @returns {string|undefined} The main id, or undefined if none.
         */
        mainOfType(type) {
          const main = this.ingameCategories.find((category) => category.types.includes(type));
          return main && main.id;
        },

        // #endregion

        // #region VIEW

        /**
         * Make the card of one slot item, once per load.
         * @param {Object} slotitem - Slot item from `compileItems`.
         * @returns {Object} The card the template shows.
         */
        cardOf(slotitem) {
          const cached = this.cardCache.get(slotitem);
          if (cached) {
            return cached;
          }
          const dayOfWeek = Date.getJstDate().getDay();
          const card = {
            id: slotitem.id,
            elementId: `gears-${slotitem.type_id}-${slotitem.id}`,
            icon: KC3Meta.itemIcon(slotitem.type_id),
            iconTitle: `[${slotitem.id}]\n${Utils.getItemList(slotitem.held, slotitem.extras).join("\n")}`,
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
                  shipIds: ships,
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
          };
          this.cardCache.set(slotitem, card);
          return card;
        },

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
                iconTitle: Utils.getItemList(level.held).join("\n"),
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
              iconTitle: `[${masterId}] ${holder.name()} #${holder.rosterId}\n${Utils.getItemList(entry.held).join("\n")}`,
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
        isPlainText: Utils.isPlainText,
        /**
         * Set an Akashi day link's ship list tooltip on its first hover.
         * @param {Object} day - Day of a card, with `shipIds`.
         * @param {MouseEvent} event - The mouseenter event.
         */
        dayTitle(day, event) {
          if (!event.target.title) {
            event.target.title = day.shipIds.map((shipId) => KC3Meta.shipName(shipId)).join(", ");
          }
        },
        iconFallback(event) {
          if (!event.target.src.endsWith(EMPTY_ICON)) {
            event.target.src = EMPTY_ICON;
          }
        },

        // #endregion

        // #region BATCHES

        /** Show the list from the first batch, then add a batch per frame. */
        startBatches() {
          this.stopBatches();
          this.shownCount = Constants.BATCH_FIRST;
          this.queueBatch();
        },

        /** Add the next batch after the next paint, until all rows show. */
        queueBatch() {
          if (this.shownCount >= this.listing.items.length) {
            return;
          }
          this.cancelBatch = KC3Strategy2.utils.afterPaint(() => {
            this.cancelBatch = null;
            this.shownCount += Constants.BATCH_SIZE;
            this.queueBatch();
          });
        },

        /** Cancel the pending batch. */
        stopBatches() {
          if (this.cancelBatch) {
            this.cancelBatch();
            this.cancelBatch = null;
          }
        },

        /**
         * Show every row up to an index at once, plus a first batch below
         * it, so the page is long enough to scroll the row to the top;
         * batches go on after it.
         * @param {number} index - Index in `listing.items`.
         */
        showUpTo(index) {
          this.shownCount = Math.max(this.shownCount, index + 1 + Constants.BATCH_FIRST);
        },

        // #endregion

        // #region ROUTE

        /**
         * Apply the filter, item and sort from route params, then save them
         * as the recent filter and its sort. `cat` sets the in-game mode,
         * `type` the default mode; without both the saved mode stays. Then
         * a known `id` picks its icon type, or its first main category in
         * the in-game mode; else the recent filter applies. Unknown
         * category ids fall back to no filter.
         * @param {URLSearchParams} params - Route params.
         */
        applyRoute(params) {
          const settings = this.settings;
          if (params.has("cat")) {
            settings.filterMode = "ingame";
          } else if (params.has("type")) {
            settings.filterMode = "default";
          }
          const master = !params.has("cat") && !params.has("type")
            && KC3Master.slotitem(Number(params.get("id")));
          const itemType = master ? master.api_type[3] : undefined;
          if (this.isIngame) {
            // Query path is joined by "." ("," still read for old links), the saved one by ":"
            this.catIds = this.parseCategory(params.has("cat")
              ? params.get("cat").split(/[.,]/)
              : itemType
                ? [this.mainOfType(itemType)]
                : (settings.recentCategory || "").split(":"));
            settings.recentCategory = this.catIds.join(":");
          } else {
            this.typeId = Utils.normalizeType(params.get("type")
              || itemType
              || settings.recentType
              || this.typeIcons[0].type);
            settings.recentType = this.typeId;
          }
          const filterKey = this.filterKey;
          const typeSettings = settings.types[filterKey];
          const sortMethod = params.get("sort") || (typeSettings && typeSettings.sort) || undefined;
          this.itemId = Number(params.get("id")) || 0;
          this.compareMethod = sortMethod
            || (this.isIngame ? "ingame" : Constants.DEFAULT_COMPARE["t" + this.typeId])
            || "overall";
          if (!this.comparators[this.compareMethod]) {
            console.warn("Missing comparator for:", this.compareMethod);
          }
          settings.types[filterKey] = settings.types[filterKey] || {};
          settings.types[filterKey].sort = sortMethod;
          this.saveSettings();
        },
        /**
         * Route params of the current filter.
         * @returns {Object} `cat`, or `type`.
         */
        filterParams() {
          return this.isIngame
            ? { cat: this.catIds.join(".") }
            : { type: this.typeId };
        },
        /**
         * Change the route in place, like `syncRoute` in sortie-logs.
         * `replaceState` fires no `popstate`, so the page is not remounted
         * and loaded data is kept; this avoids the empty-list flicker.
         * An empty `cat` (no filter) stays, so `id` alone does not pick
         * the item's main category.
         */
        select(params) {
          const query = {};
          Object.keys(params).forEach((key) => {
            if (params[key] || key === "cat") {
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
         * Select an in-game category. Saved first, so a blank main (no
         * `cat` in the route) keeps no filter on the next load.
         * @param {string[]} ids - Category path: main, sub, type; [] = no filter.
         */
        selectCategory(ids) {
          this.settings.recentCategory = ids.join(":");
          this.select({
            cat: ids.join("."),
          });
        },
        /**
         * Select an in-game category from a dropdown, and move the key
         * highlight to that dropdown.
         * @param {number} level - The dropdown: 0 main, 1 sub, 2 type.
         * @param {string[]} ids - Category path.
         */
        pickCategory(level, ids) {
          this.keyLevel = level;
          this.selectCategory(ids);
        },

        /**
         * Select a sub category from the row of the main dropdown, and
         * move the key highlight to the sub dropdown.
         * @param {string} mainId - Main id.
         * @param {string} subId - Sub id.
         */
        pickSub(mainId, subId) {
          this.pickCategory(1, [mainId, subId]);
        },

        /**
         * Move the key highlight to the previous or next shown dropdown,
         * wrapping at both ends.
         * @param {number} step - -1 for previous, 1 for next.
         */
        stepLevel(step) {
          const levels = [0, 1, 2].slice(0, this.levelCount);
          this.keyLevel = KC3Strategy2.utils.stepIn(levels, this.activeLevel, step);
        },
        /**
         * Switch to the previous or next type in the visible icon order,
         * "all" included, or in the in-game mode to the previous or next
         * main category, no filter included, wrapping at both ends.
         * @param {number} step - -1 for previous, 1 for next.
         */
        stepType(step) {
          if (this.isIngame) {
            const ids = this.ingameCategories.map((main) => main.id).concat("");
            const next = KC3Strategy2.utils.stepIn(ids, this.catIds[0] || "", step);
            this.selectCategory(next ? [next] : []);
            return;
          }
          const types = this.typeIcons.map((icon) => icon.type).concat("all");
          this.selectType(KC3Strategy2.utils.stepIn(types, this.typeId, step));
        },
        /**
         * Switch to the previous or next sub category of the picked main,
         * the whole main included, wrapping at both ends. Clears the type.
         * @param {number} step - -1 for previous, 1 for next.
         */
        stepSub(step) {
          const main = this.pickedMain;
          if (!main) {
            return;
          }
          const ids = main.subs.map((sub) => sub.id).concat("");
          const next = KC3Strategy2.utils.stepIn(ids, this.catIds[1] || "", step);
          this.selectCategory(next ? [main.id, next] : [main.id]);
        },
        /**
         * Switch to the previous or next icon type of the picked sub, the
         * whole sub included, wrapping at both ends.
         * @param {number} step - -1 for previous, 1 for next.
         */
        stepTypeOption(step) {
          if (!this.typeOptions.length) {
            return;
          }
          const path = [this.pickedMain.id, this.pickedSub.id];
          const ids = this.typeOptions.map((option) => option.id).concat("");
          const next = KC3Strategy2.utils.stepIn(ids, this.catIds[2] || "", step);
          this.selectCategory(next ? path.concat(next) : path);
        },
        selectSort(sort) {
          this.select(Object.assign(this.filterParams(), {
            id: this.itemId,
            sort,
          }));
        },
        /** Ensure scroll window to specified anchor. */
        scrollToItem() {
          if (!this.version || this.itemId <= 0) {
            return;
          }
          // After the list watcher reset the batches, show rows down to the item
          this.$nextTick(() => {
            this.showUpTo(this.listing.items.findIndex((slotitem) => slotitem.id === this.itemId));
            this.$nextTick(() => {
              const target = this.$el.querySelector(`.slotitem[id$="-${this.itemId}"]`);
              if (target) {
                // Land below the sticky filter and sort rows
                const sticky = this.$el.querySelector(".sticky_top");
                target.style.scrollMarginTop = `${parseFloat(window.getComputedStyle(sticky).top) + sticky.offsetHeight}px`;
                target.scrollIntoView();
              }
            });
          });
        },

        // #endregion

        // #region OPEN

        openGear(card, event) {
          if (event.altKey) {
            this.select(Object.assign(this.filterParams(), {
              id: card.id,
            }));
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
