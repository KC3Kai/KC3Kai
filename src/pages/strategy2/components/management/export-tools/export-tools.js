(() => {
  "use strict";
  /* global KC3Strategy2 */

  const {
    CSV_LINE_BREAKS,
    csvQuoteIfNecessary,
    makeFilename,
    saveFile,
  } = KC3Strategy2.managementUtils;

  KC3Strategy2.components.ExportTools = KC3Strategy2.loadComponent(
    "components/management/export-tools/export-tools.html",
    {
      methods: {
        /** Export all profile data */
        exportProfileData() {
          const keysToExport = [
            // KC3 configurations
            "config",
            "expedConfig",
            "expedTab",
            "goalTemplates",
            "goals",
            "planes",
            "player",
            "savedFleets",
            "srExpcalc",
            "srExpedscorer",
            "srShiplist",
            "srGearList",
            "srShowcase",
            "srAkashiPriorities",
            "srJukebox",
            "srLedger",
            // history/cached in-game data
            "fleets",
            "gears",
            "ships",
            "bases",
            "maps",
            "pictureBook",
            "quests",
            // other keys are cache data can be auto rebuilt on game start
          ];
          const exportObject = {};
          keysToExport.forEach((key) => {
            exportObject[key] = JSON.parse(localStorage[key] || "{}");
          });
          let exportString = JSON.stringify(exportObject);
          exportObject.hash = exportString.hashCode();
          exportString = JSON.stringify(exportObject);
          saveFile(makeFilename("Profile", "kc3"), exportString, "application/json");
        },
        /** Export settings data in profile only */
        exportConfig() {
          // No settings in other keys, only `config` for now
          const keysToExport = [
            "config",
          ];
          const exportObject = {};
          keysToExport.forEach((key) => {
            exportObject[key] = JSON.parse(localStorage[key] || "{}");
          });
          // Keys related to private will be excluded
          const keysToExclude = [
            "PushAlerts_enabled",
            "PushAlerts_key",
            "DBSubmission_key",
            "pan_pvp_friends",
            "info_salt",
            "info_troll",
            "salt_list",
            "wish_list",
            "lock_list",
            "lock_prep",
          ];
          keysToExclude.forEach((key) => {
            delete exportObject.config[key];
          });
          let exportString = JSON.stringify(exportObject);
          exportObject.hash = exportString.hashCode();
          exportString = JSON.stringify(exportObject);
          saveFile(makeFilename("Settings", "json"), exportString, "application/json");
        },
        exportExpedCsv(forNewExped) {
          let exportData = [
            "Expedition",
            "HQ Exp",
            "Fuel",
            "Ammo",
            "Steel",
            "Bauxite",
            "Reward 1",
            "Reward 2",
            "Result",
            "Date",
            "Fleet#",
            "Ship #1",
            "Ship #2",
            "Ship #3",
            "Ship #4",
            "Ship #5",
            "Ship #6",
          ].concat(forNewExped ? [
            "Total FP",
            "Total AA",
            "Total LoS",
            "Total ASW",
          ] : []).join(",") + CSV_LINE_BREAKS;
          const buildRewardItemText = (data, index) => {
            const flag = data.api_useitem_flag[index - 1],
              getItem = data["api_get_item" + index];
            return csvQuoteIfNecessary(
              (flag === 4
                ? KC3Meta.useItemName(getItem.api_useitem_id)
                : ({
                  "0": "None",
                  "1": "Bucket",
                  "2": "Blowtorch",
                  "3": "DevMat",
                  "5": "Fcoin",
                })[flag] || flag) +
              (flag > 0 && getItem ? " x" + getItem.api_useitem_count : "")
            );
          };
          const sumEquipStats = (equipArr, apiName) =>
            equipArr.reduce(
              (total, id) => (id > 0 ? KC3Master.slotitem(id)["api_" + apiName] || 0 : 0),
              0
            );
          const sumShipStats = (shipInfo) => {
            const stats = {
              fp: 0,
              fpEquip: 0,
              aa: 0,
              aaEquip: 0,
              los: 0,
              losEquip: 0,
              asw: 0,
              aswEquip: 0,
            };
            const shipMst = KC3Master.ship(shipInfo.mst_id);
            stats.fpEquip = sumEquipStats(shipInfo.equip, "houg");
            stats.aaEquip = sumEquipStats(shipInfo.equip, "tyku");
            stats.losEquip = sumEquipStats(shipInfo.equip, "saku");
            stats.aswEquip = sumEquipStats(shipInfo.equip, "tais");
            stats.aa = shipMst.api_houg[0] + shipInfo.kyouka[0];
            stats.fp = shipMst.api_tyku[0] + shipInfo.kyouka[2];
            if (shipInfo.stats) {
              stats.los = shipInfo.stats.ls || 0;
              stats.asw = shipInfo.stats.as || 0;
            } else {
              stats.los = WhoCallsTheFleetDb.estimateStat(
                WhoCallsTheFleetDb.getStatBound(shipInfo.mst_id, "los"),
                shipInfo.level
              ) || 0;
              stats.asw = WhoCallsTheFleetDb.estimateStat(
                WhoCallsTheFleetDb.getStatBound(shipInfo.mst_id, "asw"),
                shipInfo.level
              ) || 0;
            }
            return stats;
          };
          let db = KC3Database.con.expedition.where("hq").equals(PlayerManager.hq.id);
          if (forNewExped) {
            // Only need mission ID > 40 (not only asw, but all news)
            db = db.and((r) => r.mission > 40);
          }
          db.reverse().toArray((result) => {
            result.forEach((expedInfo) => {
              const fleetStats = {
                fp: 0,
                aa: 0,
                los: 0,
                asw: 0,
              };
              const shipsInfo = !Array.isArray(expedInfo.fleet)
                ? []
                : expedInfo.fleet.map((ship, idx) => {
                  if (ship.mst_id > 0) {
                    const stats = sumShipStats(ship);
                    fleetStats.fp += stats.fp + stats.fpEquip;
                    fleetStats.aa += stats.aa + stats.aaEquip;
                    fleetStats.los += stats.los + stats.losEquip;
                    fleetStats.asw += stats.asw + stats.aswEquip;
                    return csvQuoteIfNecessary([
                      KC3Meta.shipNameById(ship.mst_id),
                      "Lv:" + ship.level,
                      "Exp:" + expedInfo.shipXP[idx] || "?",
                      "Morale:" + ship.morale,
                      "Drums:" + ship.equip.reduce((drums, id) => drums += (id === 75), 0),
                    ].concat(forNewExped ? [
                      "Equip:" + ship.equip.filter((id) => !!id).join(":"),
                      "Stars:" + ship.stars.join(":"),
                      [
                        "FP+-AA+-LoS+-ASW+-",
                        stats.fp + stats.fpEquip,
                        stats.fp,
                        stats.aa + stats.aaEquip,
                        stats.aa,
                        stats.los + stats.losEquip,
                        stats.los,
                        stats.asw + stats.aswEquip,
                        stats.asw,
                      ].join(":"),
                    ] : []).join("/"));
                  }
                  return "-";
                });
              if (shipsInfo.length < 6) {
                shipsInfo.length = 6;
                shipsInfo.fill("-", expedInfo.fleet.length);
              }
              exportData += [
                expedInfo.mission,
                expedInfo.admiralXP,
                expedInfo.data.api_get_material[0],
                expedInfo.data.api_get_material[1],
                expedInfo.data.api_get_material[2],
                expedInfo.data.api_get_material[3],
                buildRewardItemText(expedInfo.data, 1),
                buildRewardItemText(expedInfo.data, 2),
                ["F", "S", "GS"][expedInfo.data.api_clear_result] || expedInfo.data.api_clear_result,
                csvQuoteIfNecessary(new Date(expedInfo.time * 1000).format("mmm dd, yyyy hh:MM tt")),
                expedInfo.fleetN,
              ].concat(shipsInfo)
                .concat(forNewExped ? [
                  fleetStats.fp,
                  fleetStats.aa,
                  fleetStats.los,
                  fleetStats.asw,
                ] : [])
                .join(",") + CSV_LINE_BREAKS;
            });
            saveFile(makeFilename("Expeditions", "csv"), exportData, "text/csv");
          }).catch((e) => {
            console.error("Export expedition error", e);
            alert(KC3Meta.term("ProfileExportErrorAlert"));
          });
        },
        exportBuild() {
          let exportData = [
            "Secretary",
            "Fuel",
            "Ammo",
            "Steel",
            "Bauxite",
            "Result",
            "Date",
          ].join(",") + CSV_LINE_BREAKS;
          KC3Database.con.build
            .where("hq").equals(PlayerManager.hq.id)
            .reverse()
            .toArray((result) => {
              result.forEach((buildInfo) => {
                exportData += [
                  csvQuoteIfNecessary(KC3Meta.shipNameById(buildInfo.flag)),
                  buildInfo.rsc1,
                  buildInfo.rsc2,
                  buildInfo.rsc3,
                  buildInfo.rsc4,
                  csvQuoteIfNecessary(KC3Meta.shipNameById(buildInfo.result)),
                  csvQuoteIfNecessary(new Date(buildInfo.time * 1000).format("mmm dd, yyyy hh:MM tt")),
                ].join(",") + CSV_LINE_BREAKS;
              });
              saveFile(makeFilename("Constructions", "csv"), exportData, "text/csv");
            });
        },
        exportCraft() {
          let exportData = [
            "Secretary",
            "Fuel",
            "Ammo",
            "Steel",
            "Bauxite",
            "Result",
            "Date",
          ].join(",") + CSV_LINE_BREAKS;
          KC3Database.con.develop
            .where("hq").equals(PlayerManager.hq.id)
            .reverse()
            .toArray((result) => {
              result.forEach((buildInfo) => {
                exportData += [
                  csvQuoteIfNecessary(KC3Meta.shipNameById(buildInfo.flag)),
                  buildInfo.rsc1,
                  buildInfo.rsc2,
                  buildInfo.rsc3,
                  buildInfo.rsc4,
                  csvQuoteIfNecessary(KC3Meta.gearNameById(buildInfo.result) || "Junk"),
                  csvQuoteIfNecessary(new Date(buildInfo.time * 1000).format("mmm dd, yyyy hh:MM tt")),
                ].join(",") + CSV_LINE_BREAKS;
              });
              saveFile(makeFilename("Crafting", "csv"), exportData, "text/csv");
            });
        },
        exportLSC() {
          let exportData = [
            "Secretary",
            "Fuel",
            "Ammo",
            "Steel",
            "Bauxite",
            "Dev Mat",
            "Result",
            "Date",
          ].join(",") + CSV_LINE_BREAKS;
          KC3Database.con.lsc
            .where("hq").equals(PlayerManager.hq.id)
            .reverse()
            .toArray((result) => {
              result.forEach((buildInfo) => {
                exportData += [
                  csvQuoteIfNecessary(KC3Meta.shipNameById(buildInfo.flag)),
                  buildInfo.rsc1,
                  buildInfo.rsc2,
                  buildInfo.rsc3,
                  buildInfo.rsc4,
                  buildInfo.devmat,
                  csvQuoteIfNecessary(KC3Meta.shipNameById(buildInfo.result)),
                  csvQuoteIfNecessary(new Date(buildInfo.time * 1000).format("mmm dd, yyyy hh:MM tt")),
                ].join(",") + CSV_LINE_BREAKS;
              });
              saveFile(makeFilename("LSC", "csv"), exportData, "text/csv");
            });
        },
        exportShipList() {
          let exportData = [
            "ID",
            "Name",
            "SType",
            "Class",
            "Level",
            "HP",
            "FP",
            "TP",
            "NB",
            "AA",
            "AR",
            "Luck",
            "Speed",
            "Exslot Opened",
            "Daihatsu Capable",
            "Tank Capable",
            "FCF Capable",
            "Heart Locked",
            "EventTag ID",
          ].join(",") + CSV_LINE_BREAKS;
          // Reload latest ship list first
          KC3ShipManager.load();
          $.each(KC3ShipManager.list, (i, shipObj) => {
            if (shipObj.isDummy()) {
              return;
            }
            const shipMst = shipObj.master();
            const stats = shipObj.nakedStats();
            exportData += [
              shipObj.rosterId,
              csvQuoteIfNecessary(shipObj.name()),
              csvQuoteIfNecessary(shipObj.stype()),
              csvQuoteIfNecessary(KC3Meta.ctypeName(shipMst.api_ctype)),
              shipObj.level,
              shipObj.hp[1],
              stats.fp,
              stats.tp,
              stats.fp + stats.tp,
              stats.aa,
              stats.ar,
              shipObj.lk[0],
              csvQuoteIfNecessary(shipObj.speedName()),
              shipObj.ex_item !== 0,
              shipObj.canEquipDaihatsu(),
              shipObj.canEquipTank(),
              shipObj.canEquipFCF(),
              !!shipObj.lock,
              shipObj.sally,
            ].join(",") + CSV_LINE_BREAKS;
          });
          saveFile(makeFilename("ShipList", "csv"), exportData, "text/csv");
        },
        exportEquipList() {
          let exportData = [
            "ID",
            "Name",
            "Japanese Name",
            "Category",
            "Master ID",
            "Types",
            "Stars",
            "Plane Level",
            "Locked",
          ].join(",") + CSV_LINE_BREAKS;
          // Reload latest gear list first
          KC3GearManager.load();
          // Sort gears by a reasonable order
          const sortedList = Object.keys(KC3GearManager.list)
            .map((key) => KC3GearManager.list[key])
            .sort((a, b) => (
              (a.master() && a.master().api_type[2]) - (b.master() && b.master().api_type[2])
              || a.masterId - b.masterId
              || a.itemId - b.itemId
            ));
          $.each(sortedList, (i, gearObj) => {
            if (gearObj.isDummy()) {
              return;
            }
            const gearMst = gearObj.master();
            exportData += [
              gearObj.itemId,
              csvQuoteIfNecessary(gearObj.name()),
              csvQuoteIfNecessary(gearMst.api_name),
              csvQuoteIfNecessary(KC3Meta.gearTypeName(2, KC3Master.equip_type_sp(gearMst.api_id, gearMst.api_type[2]))),
              gearObj.masterId,
              gearMst.api_type.join("/"),
              gearObj.stars,
              gearObj.ace >= 0 ? gearObj.ace : "-",
              !!gearObj.lock,
            ].join(",") + CSV_LINE_BREAKS;
          });
          saveFile(makeFilename("EquipmentList", "csv"), exportData, "text/csv");
        },
        exportShipgirls(event) {
          const onlyAbyssal = event.altKey;
          let exportData = [
            "ID",
            "Sortno",
            "Name",
            "Yomi",
            "Romaji",
            "SType",
            "Class",
            "Models",
            "HP",
            "FP",
            "AR",
            "TP",
            "AA",
            "Luck",
            "Speed",
            "Slots",
            "Costs",
            "BuildMins",
            "Graph",
          ].join(",") + CSV_LINE_BREAKS;
          $.each(KC3Master.all_ships(true), (i, s) => {
            const isAb = KC3Master.isAbyssalShip(s.api_id);
            if ((!onlyAbyssal && KC3Master.isRegularShip(s.api_id)) || (onlyAbyssal && isAb)) {
              exportData += [
                s.api_id,
                s.api_sortno,
                csvQuoteIfNecessary(isAb ? KC3Meta.abyssShipName(s.api_id) : KC3Meta.shipName(s.api_id)),
                csvQuoteIfNecessary(s.api_yomi),
                isAb ? "-" : csvQuoteIfNecessary(wanakana.toRomaji(s.api_yomi).capitalize()),
                csvQuoteIfNecessary([s.api_stype, KC3Meta.stype(s.api_stype)].join("/")),
                isAb ? "-" : csvQuoteIfNecessary([s.api_ctype, KC3Meta.ctype(s.api_ctype)].join("/")),
                isAb ? "-" : RemodelDb.remodelGroup(s.api_id).join("/"),
                isAb ? s.api_taik : s.api_taik.join("/"),
                isAb ? s.api_houg : s.api_houg.join("/"),
                isAb ? s.api_souk : s.api_souk.join("/"),
                isAb ? s.api_raig : s.api_raig.join("/"),
                isAb ? s.api_tyku : s.api_tyku.join("/"),
                isAb ? s.api_luck : s.api_luck.join("/"),
                s.api_soku,
                (s.api_maxeq || []).slice(0, s.api_slot_num).join("/"),
                isAb ? "-" : [s.api_fuel_max, s.api_bull_max].join("/"),
                isAb ? "-" : s.api_buildtime,
                KC3Master.graph(s.api_id).api_filename,
              ].join(",") + CSV_LINE_BREAKS;
            }
          });
          saveFile(makeFilename("Shipgirls", "csv", true), exportData, "text/csv");
        },
        exportEquipment(event) {
          const onlyAbyssal = event.altKey;
          let exportData = [
            "ID",
            "Name",
            "Japanese Name",
            "Rare",
            "Types",
            "Scrap Rsc",
            "Stats",
            "Unknown Stats",
          ].join(",") + CSV_LINE_BREAKS;
          const statsApiMap = {
            api_houg: "FP",
            api_raig: "TP",
            api_baku: "BP",
            api_souk: "AR",
            api_tyku: "AA",
            api_houk: "EV",
            api_houm: "AC",
            api_tais: "AS",
            api_saku: "LS",
            api_leng: "RN",
            api_distance: "RD",
            api_cost: "BC",
          };
          const unkStatsApiArr = [
            "api_atap",
            "api_bakk",
            "api_luck",
            "api_raik",
            "api_raim",
            "api_sakb",
            "api_soku",
            "api_taik",
          ];
          $.each(KC3Master.all_slotitems(), (i, s) => {
            if ((!onlyAbyssal && !KC3Master.isAbyssalGear(s.api_id))
              || (onlyAbyssal && KC3Master.isAbyssalGear(s.api_id))) {
              exportData += [
                s.api_id,
                csvQuoteIfNecessary(KC3Meta.gearName(s.api_name)),
                csvQuoteIfNecessary(s.api_name),
                s.api_rare,
                s.api_type.join("/"),
                s.api_broken.join("/"),
                Object.keys(statsApiMap).filter((k) => !!s[k])
                  .map((k) => statsApiMap[k] + ":" + s[k]).join("/"),
                unkStatsApiArr.filter((k) => !!s[k]).map((k) => k.substr(4) + ":" + s[k]).join("/"),
              ].join(",") + CSV_LINE_BREAKS;
            }
          });
          saveFile(makeFilename("Equipment", "csv", true), exportData, "text/csv");
        },
        exportAbyssal() {
          let exportData = [
            "ID",
            "Name",
            "SType",
            "HP",
            "FP",
            "AR",
            "TP",
            "AA",
            "Speed",
            "Equip1",
            "Equip2",
            "Equip3",
            "Equip4",
            "Equip5",
          ].join(",") + CSV_LINE_BREAKS;
          KC3Database.con.enemy.toArray((result) => {
            result.forEach((ab) => {
              exportData += [
                ab.id,
                csvQuoteIfNecessary(KC3Meta.abyssShipName(ab.id)),
                csvQuoteIfNecessary(KC3Meta.stype(KC3Master.ship(ab.id).api_stype)),
                ab.hp,
                ab.fp,
                ab.ar,
                ab.tp,
                ab.aa,
                csvQuoteIfNecessary(KC3Meta.shipSpeed(KC3Master.ship(ab.id).api_soku)),
                csvQuoteIfNecessary(["[" + ab.eq1 + "]", KC3Meta.gearNameById(ab.eq1)].join(" ")),
                csvQuoteIfNecessary(["[" + ab.eq2 + "]", KC3Meta.gearNameById(ab.eq2)].join(" ")),
                csvQuoteIfNecessary(["[" + ab.eq3 + "]", KC3Meta.gearNameById(ab.eq3)].join(" ")),
                csvQuoteIfNecessary(["[" + ab.eq4 + "]", KC3Meta.gearNameById(ab.eq4)].join(" ")),
                !ab.eq5 ? "[-1]" : csvQuoteIfNecessary(["[" + ab.eq5 + "]", KC3Meta.gearNameById(ab.eq5)].join(" ")),
              ].join(",") + CSV_LINE_BREAKS;
            });
            saveFile(makeFilename("AbyssalShips", "csv"), exportData, "text/csv");
          });
        },
        exportLogs() {
          KC3Database.con.logs
            .orderBy("timestamp")
            .and(({ type }) => type === "error" || type === "warn")
            .toArray()
            .then((data) => {
              saveFile(makeFilename("ErrorLog", "json"), JSON.stringify(data), "text/json");
            });
        },
      },
    }
  );
})();
