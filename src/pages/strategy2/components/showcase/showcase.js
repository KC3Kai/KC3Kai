(() => {
  "use strict";
  /* global KC3Strategy2 */

  const Constants = KC3Strategy2.showcaseConstants;

  // #region DATA

  /**
   * Remaining modernization of one stat, or a check mark when maxed.
   * @returns {{text: string, max: boolean}}
   */
  const modStat = (ship, apiStat, modIndex) => {
    const [minStat, maxStat] = ship.master()[apiStat];
    const left = maxStat - (minStat + ship.mod[modIndex]);
    return left === 0 ? { text: "✓", max: true } : { text: String(left), max: false };
  };

  /** Top leveled ships per type box, max 6 per type. */
  const buildShipBoxes = () => {
    const lists = {};
    Constants.SHIP_BOXES.forEach((box) => { lists[box.key] = []; });
    Object.values(KC3ShipManager.list)
      // Order by level
      .sort((a, b) => b.level - a.level)
      .forEach((ship) => {
        const key = Constants.STYPE_BOXES[ship.master().api_stype];
        if (key && lists[key].length < Constants.MAX_SHIPS_PER_BOX) {
          lists[key].push(ship);
        }
      });
    return Constants.SHIP_BOXES.map((box) => ({
      key: box.key,
      term: box.term,
      ships: lists[box.key]
        .filter((ship) => ship.level > 1)
        .map((ship) => ({
          id: ship.rosterId,
          icon: KC3Meta.shipIcon(ship.masterId),
          name: ship.name(),
          level: ship.level,
          mods: [
            ["fp", modStat(ship, "api_houg", 0)],
            ["tp", modStat(ship, "api_raig", 1)],
            ["aa", modStat(ship, "api_tyku", 2)],
            ["ar", modStat(ship, "api_souk", 3)],
            ["lk", { text: String(ship.lk[0]), max: true }],
          ],
        })),
    }));
  };

  /** Top 4 owned gears per equipment type box. */
  const buildGearBoxes = () => {
    // Organize all owned equipment by slotitem_id
    const gearCounts = {};
    Object.values(KC3GearManager.list).forEach((gear) => {
      gearCounts[gear.masterId] = (gearCounts[gear.masterId] || 0) + 1;
    });
    // Organize slotitem_ids into their types
    const gearCache = {};
    Object.keys(gearCounts).forEach((masterId) => {
      const gearMaster = KC3Master.slotitem(masterId);
      if (!gearMaster) return;
      const gearType = gearMaster.api_type[3];
      const key = "t" + gearType;
      gearCache[key] = gearCache[key] || [];
      gearCache[key].push({
        id: gearMaster.api_id,
        name: KC3Meta.gearName(gearMaster.api_name),
        count: gearCounts[masterId],
        fp: gearMaster.api_houg,
        tp: gearMaster.api_raig,
        aa: gearMaster.api_tyku,
        dv: gearMaster.api_baku,
        ls: gearMaster.api_saku,
        as: gearMaster.api_tais,
        ht: gearMaster.api_houm,
        ev: gearMaster.api_houk,
        type: gearType,
      });
    });
    return Object.entries(Constants.EQUIP_TYPES).map(([index, element]) => {
      let mergedList = [];
      let gearTypeIcon = 0;
      if (gearCache[index] !== undefined) {
        // Is type-specific
        mergedList = gearCache[index].slice();
        gearTypeIcon = Number(index.substr(1));
      } else if (element.types === undefined) {
        // Does not have any of this gear type
        return null;
      } else {
        // Is type-collection: merge each type on this list
        element.types.forEach((gearTypeId) => {
          mergedList = mergedList.concat(gearCache["t" + gearTypeId] || []);
        });
      }
      if (element.order !== undefined) {
        mergedList.sort((a, b) => b[element.order] - a[element.order]);
      }
      return {
        key: index,
        title: gearTypeIcon > 0 ? KC3Meta.gearTypeName(3, gearTypeIcon)
          : element.nameTypeIdx !== undefined ? KC3Meta.gearTypeName(element.nameTypeIdx, element.nameTypeId)
          : KC3Meta.term("ShowcaseEquipType" + element.name.replace(" ", "")),
        statIcon: element.order ? KC3Meta.statIcon(element.order) : "",
        // Get 4 most powerful gear on this type
        gears: mergedList.slice(0, Constants.MAX_GEARS_PER_BOX).map((gear) => ({
          id: gear.id,
          icon: KC3Meta.itemIcon(gearTypeIcon || gear.type),
          name: gear.name,
          stat: element.order ? gear[element.order] : null,
          count: gear.count,
        })),
      };
    }).filter((box) => box);
  };

  // #endregion

  KC3Strategy2.components.Showcase = KC3Strategy2.loadComponent(
    "components/showcase/showcase.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
      },
      data: () => ({
        settings: Object.assign({}, Constants.DEFAULT_SETTINGS, localStorage.getObject("srShowcase") || {}),
        busy: {},
        results: [],
        shipBoxes: [],
        gearBoxes: [],
      }),
      watch: {
        settings: {
          deep: true,
          handler(settings) {
            localStorage.setObject("srShowcase", settings);
          },
        },
      },
      mounted() {
        localStorage.setObject("srShowcase", this.settings);
        // Data sent to export.kc3.moe after its page is ready
        this.shipsToExport = [];
        this.gearsToExport = [];
        this.onWindowMessage = (event) => this.windowMessageHandler(event);
        this.cancelLoad = KC3Strategy2.utils.afterPaint(() => this.reload());
      },
      beforeUnmount() {
        this.cancelLoad();
        window.removeEventListener("message", this.onWindowMessage);
      },
      methods: {
        /** Prepares latest fleets data. */
        reload() {
          KC3ShipManager.load();
          KC3GearManager.load();
          PlayerManager.hq.load();
          this.shipBoxes = buildShipBoxes();
          this.gearBoxes = buildGearBoxes();
        },

        // #region IMAGE EXPORT

        /**
         * Runs one image exporter, the button stays disabled until it completes.
         * @param {string} button - busy key
         * @param {string} exporterName - "ShowcaseExporter" or "ShowcaseEventList"
         * @param {string} method - exporter method to call
         */
        runExporter(button, exporterName, method) {
          if (this.busy[button]) {
            return;
          }
          // ShowcaseExporter reads the gear sort methods from the classic gears tab
          if (!window.KC3StrategyTabs) {
            window.KC3StrategyTabs = {
              gears: { definition: { _defaultCompareMethod: KC3Strategy2.gearsConstants.DEFAULT_COMPARE } },
            };
          }
          this.busy[button] = true;
          const exporter = new window[exporterName]();
          exporter.buildSettings = Object.assign({}, this.settings);
          exporter.complete = (result) => {
            this.displayExportResult(result);
            this.busy[button] = false;
          };
          exporter[method]();
        },
        displayExportResult(result) {
          if (result && (result.url || result.downloadId)) {
            this.results.push(result);
          }
        },
        showDownload(result) {
          chrome.downloads.show(result.downloadId);
        },

        // #endregion

        // #region SITE EXPORT

        windowMessageHandler(event) {
          if (event.origin === Constants.EXPORT_SITE_HOST && event.data === "EXPORTER_STATE_READY" && event.source) {
            if (this.shipsToExport.length || this.gearsToExport.length) {
              event.source.postMessage({
                ships: JSON.stringify(this.shipsToExport),
                gears: JSON.stringify(this.gearsToExport),
                kc3assets: window.location.origin + "/assets/img/ships/",
                type: "KC3_DATA",
              }, Constants.EXPORT_SITE_HOST);
              console.debug("Ships & gears data have been sent to " + Constants.EXPORT_SITE_HOST, this.shipsToExport, this.gearsToExport);
              this.shipsToExport = [];
              this.gearsToExport = [];
            }
            window.removeEventListener("message", this.onWindowMessage);
            this.busy.site = false;
            return true;
          }
          return false;
        },
        exportToExternalSite() {
          if (this.busy.site) {
            return;
          }
          this.busy.site = true;
          const settings = this.settings;
          // Build the list of latest ships
          KC3ShipManager.load();
          this.shipsToExport = [];
          Object.values(KC3ShipManager.list).forEach((ship) => {
            // Skip ships not heart-locked
            if (!settings.exportIncludesUnlocked && !ship.lock) return;
            const shipMst = ship.master();
            this.shipsToExport.push({
              id: ship.rosterId,
              masterId: ship.masterId,
              lvl: ship.level,
              sally: ship.sally,
              extra_slot: ship.ex_item !== 0 ? 1 : 0,
              fp: shipMst.api_houg[0] + ship.mod[0],
              tp: shipMst.api_raig[0] + ship.mod[1],
              aa: shipMst.api_tyku[0] + ship.mod[2],
              ar: shipMst.api_souk[0] + ship.mod[3],
              lk: shipMst.api_luck[0] + ship.mod[4],
              hp: ship.maxHp() + ship.mod[5],
              as: ship.nakedAsw(),
            });
          });
          // Summarize improvement of all gears
          KC3GearManager.load();
          const gears = {};
          Object.values(KC3GearManager.list).forEach((gear) => {
            // Skip unlocked gears
            if (!settings.exportIncludesUnlocked && !gear.lock) return;
            const key = `g${gear.masterId}`;
            if (gears[key] === undefined) {
              gears[key] = {
                id: gear.masterId,
                mod: Array(11).fill(0),
              };
            }
            gears[key].mod[gear.stars || 0]++;
          });
          this.gearsToExport = Object.values(gears)
            .filter((gear) => gear.id)
            .sort((a, b) => a.id - b.id);
          window.removeEventListener("message", this.onWindowMessage);
          window.addEventListener("message", this.onWindowMessage, false);
          window.open(Constants.EXPORT_SITE_HOST + "/#/newTab/");
        },
        exportToKcwebSite(event) {
          const settings = this.settings;
          KC3ShipManager.load();
          KC3GearManager.load();
          const ships = [];
          Object.values(KC3ShipManager.list).forEach((ship) => {
            // Skip ships not heart-locked or erroneous
            if (!settings.exportIncludesUnlocked && !ship.lock) return;
            if (!ship.masterId || ship.masterId <= 0) return;
            const dto = {
              // aircalc needs member id for locking tags identifying:
              // https://twitter.com/noro_006/status/1693571400873992501
              api_id: ship.rosterId,
              api_ship_id: ship.masterId,
              api_lv: ship.level,
              api_kyouka: ship.mod,
              api_exp: ship.exp,
              api_slot_ex: ship.ex_item,
              api_sally_area: ship.sally,
              api_slotnum: ship.slotnum,
            };
            if (Array.isArray(ship.spitems) && ship.spitems.length > 0) {
              dto.api_sp_effect_items = ship.spitems.map((o) => ({
                api_kind: o.type,
                api_houg: o.fp,
                api_raig: o.tp,
                api_souk: o.ar,
                api_kaih: o.ev,
              }));
            }
            if (Array.isArray(ship.slotsMax)) {
              dto.api_onslot_max = ship.slotsMax.slice(0);
            }
            ships.push(dto);
          });
          const items = [];
          Object.values(KC3GearManager.list).forEach((gear) => {
            // Skip unlocked or erroneous gears
            if (!settings.exportIncludesUnlocked && !gear.lock) return;
            if (!gear.masterId || gear.masterId <= 0) return;
            const dto = {
              api_id: gear.itemId,
              api_slotitem_id: gear.masterId,
              api_level: gear.stars,
            };
            if (gear.ace >= 0) dto.api_alv = gear.ace;
            items.push(dto);
          });
          const objectToExport = { ships, items };
          const kcwebBaseUrl = "https://noro6.github.io/kc-web#import:".format(({
            "jp": "ja",
            "kr": "ja",
            "scn": "ja",
            "tcn": "ja",
            "tcn-yue": "ja",
          })[ConfigManager.language] || "en");
          const url = kcwebBaseUrl + JSON.stringify(objectToExport);
          if (event.altKey) {
            this.copyToClipboard(url, (clipboardEvent) => {
              if (!clipboardEvent.clipboardData) {
                console.warn("Browser does not support Clipboard event");
              } else {
                console.debug("Copied to clipboard", objectToExport);
              }
            });
            return;
          }
          window.open(url, "kcweb");
        },
        copyToClipboard(stringData, callback) {
          const copyHandler = (event) => {
            event.preventDefault();
            if (event.clipboardData) {
              event.clipboardData.setData("text/plain", stringData);
            }
            if (typeof callback === "function") {
              callback(event);
            }
          };
          document.addEventListener("copy", copyHandler);
          document.execCommand("copy");
          document.removeEventListener("copy", copyHandler);
        },

        // #endregion
      },
    }
  );
})();
