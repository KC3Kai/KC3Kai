(() => {
  "use strict";
  /* global KC3Strategy2 */

  KC3Strategy2.components.CleanupTools = KC3Strategy2.loadComponent(
    "components/management/cleanup-tools/cleanup-tools.html",
    {
      computed: {
        storageUsage: () => {
          const usedChars = localStorage.usedSpace();
          const kiloChars = Math.floor(usedChars / 1024);
          const usedPercent = Math.floor(usedChars / localStorage.quotaLength * 1000) / 10;
          return {
            text: KC3Meta.term("ProfileLocalStorageUsage").format(kiloChars, usedPercent),
            warning: usedPercent > 75,
          };
        },
      },
      methods: {
        /** Clear Quick Data */
        clearStorage() {
          if (!confirm(KC3Meta.term("ProfileBugFixDataLostWarning"))) {
            return;
          }
          localStorage.clear();
          window.location.reload();
        },
        /** Clear Histories */
        clearHistory() {
          if (!confirm(KC3Meta.term("ProfileBugFixDataLostWarning"))) {
            return;
          }
          KC3Database.clear(() => {
            window.location.reload();
          });
        },
        /** Clear all ledger data if tab becomes unavailable thank to unknown corrupted records */
        clearLedger() {
          if (!confirm(KC3Meta.term("ProfileBugFixDataLostWarning"))) {
            return;
          }
          KC3Database.con.navaloverall.clear().then(() => {
            alert(KC3Meta.term("ProfileBugFixDonePopup").format("!"));
          });
        },
        /** Reset Dismissed messages */
        clearDismissed() {
          // These variables may be moved into ConfigManager
          delete localStorage.read_api_notice;
          delete localStorage.read_api_notice_55;
          delete localStorage.read_dmm_notice_55;
          delete localStorage.repotedQuests;
          delete localStorage.fixed_lbas_ledger;
          delete localStorage.fixed_ledger_db;
          delete localStorage.apiUsage;
          ConfigManager.load();
          ConfigManager.dismissed_hints = {};
          delete ConfigManager.air_average;
          delete ConfigManager.air_bounds;
          delete ConfigManager.DBSubmission_enabled;
          delete ConfigManager.DBSubmission_key;
          delete ConfigManager.OpenDBSubmission_enabled;
          ConfigManager.save();
          // Give a response instead of alert
          window.location.reload();
        },
        /** Clear RemodelDb (will be rebuilt on page reloaded) */
        clearRemodelDb() {
          if (confirm(KC3Meta.term("ProfileBugFixRemodelDialog"))) {
            delete localStorage.remodelDb;
            window.location.reload();
          }
        },
        /** Clear inconsistent localStorage cached ships & gears */
        clearLocalCache() {
          if (!confirm(KC3Meta.term("ProfileBugFixConfirmDialog"))) {
            return;
          }
          delete localStorage.ships;
          delete localStorage.gears;
          alert(KC3Meta.term("ProfileBugFixDonePopup").format("!"));
        },
        /** Clear next reset time of quests and trigger a reset check at once */
        clearQuestReset() {
          if (!confirm("Have you synced your computer clock?\nThis fix won't work if your time doesn't match with game server's."
            + "\nThis fix will also reset your daily quests if it hasn't done today.")) {
            return;
          }
          // Only re-calc yearlies for now
          Object.keys(localStorage).forEach((key) => {
            if (key.startsWith("timeToResetYearly")) {
              delete localStorage[key];
            }
          });
          KC3QuestManager.checkAndResetQuests(Date.now());
          alert(KC3Meta.term("ProfileBugFixDonePopup").format("!"));
        },
        /** Clear transient properties */
        clearFcf() {
          if (!confirm(KC3Meta.term("ProfileBugFixConfirmDialog"))) {
            return;
          }
          let json = localStorage.ships;
          const hash = json.hashCode();
          json = json.replace(/,"didFlee":(true|false)/g, "")
            .replace(/,"mvp":(true|false)/g, "");
          if (hash !== json.hashCode()) {
            localStorage.ships = json;
            KC3ShipManager.load();
            alert("Done!");
          } else {
            alert("No bug found!");
          }
        },
        /** Clear buggy encounter data */
        clearEncounters() {
          KC3Database.con.encounters.filter((d) => {
            const ke = JSON.parse(d.ke || null);
            const letter = KC3Meta.nodeLetter(d.world, d.map, d.node);
            return d.world <= 0 || !Array.isArray(ke) || ke.length < 6
              || (!KC3Meta.isEventWorld(d.world) && letter === d.node)
              || d.uniqid.indexOf(d.ke) === -1;
          }).delete().then((count) => {
            if (count) alert("Done!"); else alert("No bug found!");
          });
        },
        /** Clear old encounter data from phase 1 normal maps */
        clearOldEncounters() {
          if (!confirm(KC3Meta.term("ProfileBugFixDataLostWarning"))) {
            return;
          }
          KC3Database.con.encounters.where("world").below(10).delete().then(() => {
            alert("Done!");
          }).catch((err) => {
            console.error("Removing encounters entries", err);
            alert("Oops! There is something wrong. You might report the error logs.");
          });
        },
        /**
         * Fix buggy ledger data, current possible types:
         * 1: LBAS type, 2: Consumables empty useitem
         */
        fixLedger() {
          if (!confirm(KC3Meta.term("ProfileBugFixDbConfirmDialog"))) {
            return;
          }
          // Fix LBAS type
          KC3Database.get_lodger_data(Range(0, Infinity, 0, 1), (ld) => {
            ld.forEach((d) => {
              if (d.type === "sortie0" || d.type === "lbas") {
                KC3Database.con.navaloverall.where("id").equals(d.id).modify((r) => {
                  r.type = "lbas6";
                });
              }
            });
            console.info("Ledger data of LBAS have been fixed");/*RemoveLogging:skip*/
          });
          alert("Done 1/2~");

          // Fix "hq": "0"
          KC3Database.con.useitem.where("hq").equals("0").modify((mr) => {
            mr.hq = PlayerManager.hq.id;
          });
          // Fix undefined consumables via using values of previous hour
          KC3Database.get_useitem(null, (rs) => {
            let i, j, r, rp;
            for (i in rs) {
              r = rs[i];
              for (j = i - 1; j > 0; j--) {
                rp = rs[j];
                if (typeof rp.torch !== "undefined") break;
              }
              if (typeof r.torch === "undefined" && typeof rp.torch !== "undefined") {
                rp.id = r.id;
                rp.hour = r.hour;
                KC3Database.con.useitem.put(rp);
              }
            }
            console.info("Graph data of Consumables have been fixed");/*RemoveLogging:skip*/
          });
          alert("Done 2/2!");
        },
        /** Fix abyssal master IDs after 2017-04-05 (bump 1000) */
        fixAbyssal() {
          if (!confirm(KC3Meta.term("ProfileBugFixDbConfirmDialog"))) {
            return;
          }
          const handleError = (err, msg) => {
            console.error(msg || "Fixing abyssal IDs error", err);
            alert(`Oops! ${msg || "There is something wrong"}. You might report the error logs.`);
          };

          // Fix table `enemy`. To update primary key, have to delete all records first
          KC3Database.con.enemy.toArray((enemyList) => {
            KC3Database.con.enemy.clear();
            for (const r of enemyList) {
              if (r.id > 500 && r.id < 1501) {
                r.id += 1000;
              }
              KC3Database.Enemy(r);
            }
            console.info("Enemy stats have been fixed");/*RemoveLogging:skip*/
            alert("Done 1/3~");
          }).catch((e) => {
            handleError(e, "Fixing enemy stats error");
          });

          const updateKe = (keArr) => {
            if (Array.isArray(keArr) && keArr.some((id) => id > 500 && id < 1501)) {
              return keArr.map((id) => id > 500 && id < 1501 ? id + 1000 : id);
            }
            return keArr;
          };

          // Fix table `encounters`. To update primary key, have to delete all records first
          KC3Database.con.encounters.toArray((encList) => {
            KC3Database.con.encounters.clear();
            for (const r of encList) {
              const ke = JSON.parse(r.ke || null);
              const keu = updateKe(ke);
              if (ke !== keu) {
                r.ke = JSON.stringify(keu);
                const id = r.uniqid.split("/");
                id[4] = r.ke;
                r.uniqid = id.join("/");
              }
              KC3Database.Encounter(r, true);
            }
            console.info("Encounters have been fixed");/*RemoveLogging:skip*/
            alert("Done 2/3~");
          }).catch((e) => {
            handleError(e, "Fixing encounters error");
          });

          // Fix table `battle`, don't iterate all records by `toArray` to save memory
          KC3Database.con.battle.reverse().modify((battle) => {
            const day = battle.data;
            const night = battle.yasen;
            if (day.api_ship_ke) {
              day.api_ship_ke = updateKe(day.api_ship_ke);
            }
            if (day.api_ship_ke_combined) {
              day.api_ship_ke_combined = updateKe(day.api_ship_ke_combined);
            }
            if (night.api_ship_ke) {
              night.api_ship_ke = updateKe(night.api_ship_ke);
            }
            if (night.api_ship_ke_combined) {
              night.api_ship_ke_combined = updateKe(night.api_ship_ke_combined);
            }
          }).then(() => {
            console.info("Battle enemies have been fixed");/*RemoveLogging:skip*/
            alert("Done 3/3!");
          }).catch((e) => {
            handleError(e, "Fixing battle enemies error");
          });
        },
        /** Fix abyssal equipment master IDs after 2022-11-09 (bump 1000) */
        fixAbyssalGear() {
          if (!confirm(KC3Meta.term("ProfileBugFixDbConfirmDialog"))) {
            return;
          }
          const handleError = (err, msg) => {
            console.error(msg || "Fixing abyssal gear IDs error", err);
            alert(`Oops! ${msg || "There is something wrong"}. You might report the error logs.`);
          };
          const bumpEqId = (id) => id > 500 && id < 1501 ? Number(id) + 1000 : id;

          // Fix table `enemy`
          KC3Database.con.enemy.reverse().modify((enemy) => {
            if (enemy.eq1 !== undefined) enemy.eq1 = bumpEqId(enemy.eq1);
            if (enemy.eq2 !== undefined) enemy.eq2 = bumpEqId(enemy.eq2);
            if (enemy.eq3 !== undefined) enemy.eq3 = bumpEqId(enemy.eq3);
            if (enemy.eq4 !== undefined) enemy.eq4 = bumpEqId(enemy.eq4);
            if (enemy.eq5 !== undefined) enemy.eq5 = bumpEqId(enemy.eq5);
          }).then(() => {
            console.info("Enemy stats equipment have been fixed");/*RemoveLogging:skip*/
            alert("Done 1/3~");
          }).catch((e) => {
            handleError(e, "Fixing enemy stats equipment error");
          });

          const updateEslot = (slotArrList) => {
            if (Array.isArray(slotArrList)) {
              return slotArrList.map((slotArr) => {
                if (Array.isArray(slotArr) && slotArr.some((id) => id > 500 && id < 1501)) {
                  return slotArr.map(bumpEqId);
                }
                return slotArr;
              });
            }
            return slotArrList;
          };

          // Fix table `sortie`, for land-base air-raid eSlot
          KC3Database.con.sortie.reverse().modify((sortie) => {
            const nodes = sortie.nodes;
            if (Array.isArray(nodes)) {
              nodes.forEach((node) => {
                if (node.airRaid && node.airRaid.api_eSlot) {
                  node.airRaid.api_eSlot = updateEslot(node.airRaid.api_eSlot);
                }
                if (node.heavyAirRaid && node.heavyAirRaid.api_eSlot) {
                  node.heavyAirRaid.api_eSlot = updateEslot(node.heavyAirRaid.api_eSlot);
                }
              });
            }
          }).then(() => {
            console.info("Airraid enemy equipment have been fixed");/*RemoveLogging:skip*/
            alert("Done 2/3~");
          }).catch((e) => {
            handleError(e, "Fixing airraid enemy equipment error");
          });

          // Fix table `battle`, for enemy eSlot
          KC3Database.con.battle.reverse().modify((battle) => {
            const day = battle.data;
            const night = battle.yasen;
            if (day.api_eSlot) {
              day.api_eSlot = updateEslot(day.api_eSlot);
            }
            if (day.api_eSlot_combined) {
              day.api_eSlot_combined = updateEslot(day.api_eSlot_combined);
            }
            if (night.api_eSlot) {
              night.api_eSlot = updateEslot(night.api_eSlot);
            }
            if (night.api_eSlot_combined) {
              night.api_eSlot_combined = updateEslot(night.api_eSlot_combined);
            }
          }).then(() => {
            console.info("Battle enemy equipment have been fixed");/*RemoveLogging:skip*/
            alert("Done 3/3!");
          }).catch((e) => {
            handleError(e, "Fixing battle enemy equipment error");
          });
        },
        /** Fix ship bugged/desynced pendingConsumption records for some reasons */
        fixPendingLedger() {
          if (!confirm(KC3Meta.term("ProfileBugFixDbConfirmDialog"))) {
            return;
          }
          KC3ShipManager.load();
          const badStateShips = KC3ShipManager.find((ship) => {
            const sortieCnt = ship.lastSortie.length,
              pendingCnt = Object.size(ship.pendingConsumption);
            return sortieCnt > 1 && pendingCnt > 0 && pendingCnt !== (sortieCnt - 1);
          });
          if (!badStateShips.length) {
            alert("No such ship found");
          } else {
            alert("Found {0} ships with pending data,\n".format(badStateShips.length) +
              "Will begin to update your database,\n" +
              "might take a long time for massive datasets.\n" +
              "Operation will be performed in background,\n" +
              "keep eyes on your computer's CPU/disk usage.");
            badStateShips.forEach((ship) => {
              ship.perform("repair");
              ship.perform("supply");
            });
            console.info("Fixed ships with unexpected pendingConsumption", badStateShips.length);
            alert("Might be still updating in background.\n" +
              "Do not leave this page until your CPU/disk calm down!");
          }
          // Extra fix if there are some IDs left in `lastSortie` but no `pendingConsumption` record
          const obsoleteSortieShips = KC3ShipManager.find((ship) => ship.lastSortie.length > 2
            && Object.size(ship.pendingConsumption) === 0);
          if (obsoleteSortieShips.length) {
            obsoleteSortieShips.forEach((ship) => {
              ship.lastSortie = ["sortie0"];
            });
            KC3ShipManager.save();
            console.info("Fixed ships with unexpected lastSortie", obsoleteSortieShips.length);
          }
        },
        isEventMapInfoMissing() {
          if (!localStorage.maps) {
            return true;
          }
          return !Object.keys(localStorage.getObject("maps"))
            .map((v) => Number(v.substr(1, v.length > 3 ? 2 : 1))).some((v) => v >= 10);
        },
        /** Craft localStorage.maps for event maps if player loses his data for some reasons */
        fixMapInfo() {
          if (!this.isEventMapInfoMissing() && !confirm(
            "The data of your event maps seem be existing already,\n" +
            "Continue to complete your missing data?")) {
            return;
          }
          const maps = JSON.parse(localStorage.maps || "{}");
          const fixed = [], cleared = {};
          KC3Database.con.sortie.where("world").above(9).reverse().each((r) => {
            const mapId = [r.world, r.mapnum].join(""), key = "m" + mapId;
            const event = r.eventmap || {}, map = maps[key] || {};
            if (!fixed.includes(key)
              && (maps[key] === undefined || map.pseudo || map.maxhp === 9999
                || (map.kind === "gauge-hp" && !map.baseHp))) {
              fixed.push(key);
              const isFirstPseudo = maps[key] === undefined || map.clear === undefined;
              maps[key] = {
                id: Number(mapId),
                difficulty: r.diff,
                // assume map cleared, and have these pseudo data:
                clear: isFirstPseudo ? 1 : map.clear,
                kind: map.kind || "gauge-hp",
                curhp: map.curhp || 0,
                maxhp: (map.maxhp === 9999 ? 0 : map.maxhp) || event.api_max_maphp || 9999,
                pseudo: true,
              };
              if (map.baseHp || map.kind === "gauge-hp") {
                maps[key].baseHp = map.baseHp || false;
              }
              // `stat` might be able to rebuild from all battle records of that map?
              if (map.stat) maps[key].stat = map.stat;
            }
            if (r.eventmap) {
              // can confirm clear flag from latest history records, but can not sure 'not cleared' easily,
              // maybe walk through all battle data to determine if map is finally cleared and the boss remained hp?
              //if(event.api_max_maphp) maps[key].maxhp = event.api_max_maphp;
              cleared[key] |= !!(event.api_cleared || event.api_first_clear);
            }
          }).then(() => {
            localStorage.setObject("maps", maps);
            console.info("Rebuilt event map info", fixed, cleared, maps);/*RemoveLogging:skip*/
            alert(`Done! Maps added: ${fixed.join(", ") || "none"}.` +
              "\nNOTE: they are assumed as cleared since lack of information.");
          }).catch((err) => {
            console.error("Rebuilding event map info", err);
            alert("Oops! There is something wrong. You might report the error logs.");
          });
        },
        /** Fix player member ID in all tables after 2018-08-01 if player transferred to another server */
        fixPlayerId() {
          const newId = PlayerManager.hq.id;
          if (!confirm("CAUTION: All your records of history database will be updated.\n" +
            "Do you confirm you have been transferred to a new server,\n" +
            "and is this your new player ID: {0}?\n".format(newId) +
            "If not, choose Cancel, restart your game then reload this page first.")) {
            return;
          }
          alert("Will begin to update your database,\n" +
            "might take a long time if your data amount is mass.\n" +
            "Do not leave this page until new dialog box shown.");
          let errorOccurred = false;
          const updateTable = (table) => KC3Database.con[table].toCollection()
            .modify((r) => {
              r.hq = newId;
            })
            .then((c) => {
              console.info(`Player ID for [${table}] updated, affected: ${c}`);/*RemoveLogging:skip*/
            }).catch((e) => {
              errorOccurred = true;
              console.error(`Player ID updating for [${table}]`, e);
            });
          const promiseArray = [];
          KC3Database.con.tables.forEach((table) => {
            if (Object.keys(table.schema.instanceTemplate).includes("hq")) {
              promiseArray.push(updateTable(table.name));
            }
          });
          Promise.all(promiseArray).then(() => {
            if (errorOccurred) {
              alert("Oops! There is something wrong. You might report the error logs.");
            } else {
              alert("All done!" + (!this.isEventMapInfoMissing()
                ? ""
                : "\nIt seems that your event map information in Profile have lost too." +
                  "\nTo fix events history map buttons, try the rebuild link above."));
            }
          });
        },
      },
    }
  );
})();
