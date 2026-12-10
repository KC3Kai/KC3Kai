(() => {
  "use strict";
  /* global KC3Strategy2 */

  const readSavedFleets = () => {
    try {
      return JSON.parse(localStorage.savedFleets || "{}");
    } catch (e) {
      return {};
    }
  };

  KC3Strategy2.components.Fleet = KC3Strategy2.loadComponent(
    "components/fleet/fleet.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
      },
      data() {
        return {
          viewChoice: "current",
          viewType: "current",
          horizontal: false,
          savedFleets: readSavedFleets(),
          selectedSaved: "",
          histQuery: "",
          expedQuery: "",
          errorMessage: "",
          description: "",
          suggestedName: "",
          sortiedMap: "",
          sortiedFleet: 0,
          sortiedCombined: 0,
          currentFleetsObj: null,
          fleetList: [],
          viewKey: 0,
          alive: true,
          cancelLoad: null,
        };
      },
      computed: {
        savedNames() {
          return Object.keys(this.savedFleets).sort();
        },
        fleetEntries() {
          return this.fleetList
            .map((fleet, index) => ({
              fleet,
              index,
            }))
            .filter((entry) => entry.fleet && entry.fleet.active);
        },
      },
      watch: {
        viewKey() {
          this.$nextTick(this.setupTooltips);
        },
      },
      mounted() {
        const params = KC3Strategy2.utils.parseRoute().params;
        const view = params.get("view") || "current";
        if (view === "saved") {
          this.viewChoice = "saved";
          this.selectedSaved = params.get("name") || "";
        } else if (view === "history") {
          this.viewChoice = "history";
          this.histQuery = params.get("id") || "";
        } else if (view === "exped") {
          this.viewChoice = "exped";
          this.expedQuery = params.get("id") || "";
        }
        // Ensure localStorage has the part we need.
        if (typeof localStorage.savedFleets === "undefined") {
          localStorage.savedFleets = JSON.stringify({});
        }
        this.savedFleets = readSavedFleets();
        this.refreshSavedFleets();
        this.cancelLoad = KC3Strategy2.utils.afterPaint(() => this.loadFleets());
      },
      beforeUnmount() {
        this.alive = false;
        if (this.cancelLoad) {
          this.cancelLoad();
          this.cancelLoad = null;
        }
      },
      methods: {
        loadFleets() {
          // Latest user config (for eLoS & FPow)
          ConfigManager.load();
          // Latest data for current fleet (ships & gears)
          PlayerManager.loadFleets();
          PlayerManager.loadBases();
          PlayerManager.loadConsumables();
          KC3ShipManager.load();
          KC3GearManager.load();
          this.applyRoute();
          this.$nextTick(this.setupTooltips);
        },
        applyRoute() {
          const params = KC3Strategy2.utils.parseRoute().params;
          const view = params.get("view") || "current";
          if (view === "saved") {
            this.viewChoice = "saved";
            this.selectedSaved = params.get("name") || "";
            this.executeView("saved", this.selectedSaved, false);
          } else if (view === "history") {
            this.viewChoice = "history";
            this.histQuery = params.get("id") || "";
            this.executeView("history", this.histQuery, false);
          } else if (view === "exped") {
            this.viewChoice = "exped";
            this.expedQuery = params.get("id") || "";
            this.executeView("exped", this.expedQuery, false);
          } else {
            this.viewChoice = "current";
            this.executeView("current", undefined, false);
          }
        },
        updateRoute() {
          const params = new URLSearchParams();
          if (this.viewType === "saved") {
            params.set("view", "saved");
            if (this.selectedSaved) {
              params.set("name", this.selectedSaved);
            }
          } else if (this.viewType === "history") {
            params.set("view", "history");
            if (this.histQuery) {
              params.set("id", this.histQuery);
            }
          } else if (this.viewType === "exped") {
            params.set("view", "exped");
            if (this.expedQuery) {
              params.set("id", this.expedQuery);
            }
          }
          const url = new URL(window.location.href);
          url.search = "";
          url.hash = KC3Strategy2.utils.hashRoute("fleet", params);
          window.history.replaceState(null, "", url.href);
        },
        executeSelectedView() {
          this.executeView(this.viewChoice);
        },
        executeView(viewType, value, syncRoute = true) {
          this.errorMessage = "";
          this.viewType = viewType;
          this.viewChoice = viewType;
          if (syncRoute) {
            this.updateRoute();
          }
          if (viewType === "current") {
            this.showCurrentFleets();
          } else if (viewType === "saved") {
            if (value !== undefined) {
              this.selectedSaved = value;
            }
            if (this.selectedSaved) {
              this.showSavedFleets(this.selectedSaved);
            }
          } else if (viewType === "history") {
            if (value !== undefined) {
              this.histQuery = value;
            }
            const sortieId = parseInt(this.histQuery, 10);
            if (!sortieId) {
              this.errorMessage = KC3Meta.term("FleetManagerSortieInvalidInputError")
                .format(this.histQuery);
              return;
            }
            this.showFleetFromSortieId(sortieId);
          } else if (viewType === "exped") {
            if (value !== undefined) {
              this.expedQuery = value;
            }
            const expedId = parseInt(this.expedQuery, 10);
            if (!expedId) {
              this.errorMessage = KC3Meta.term("FleetManagerExpedInvalidInputError")
                .format(this.expedQuery);
              return;
            }
            this.showFleetFromExpedId(expedId);
          }
        },
        showCurrentFleets() {
          PlayerManager.loadFleets();
          this.fleetList = [
            0,
            1,
            2,
            3,
          ].map((index) => PlayerManager.fleets[index]);
          this.currentFleetsObj = this.getCurrentFleetsObj();
          this.description = KC3Meta.term("FleetManagerViewTypeCurrentLabel");
          this.suggestedName = KC3Meta.term("FleetManagerSavedSuggestFleetName")
            .format(new Date().format("yyyy-mm-dd HH:MM:ss"));
          this.sortiedMap = "";
          this.sortiedFleet = 0;
          this.sortiedCombined = PlayerManager.combinedFleet;
          this.viewKey += 1;
        },
        showSavedFleets(name) {
          const fleetsObj = this.savedFleets[name];
          if (!fleetsObj) {
            this.errorMessage = KC3Meta.term("FleetManagerSavedNameNotFoundError").format(name);
            return;
          }
          this.fleetList = fleetsObj.map((fleetObj) => KC3ImageBuilder.createKC3FleetObject(fleetObj));
          this.currentFleetsObj = fleetsObj;
          this.description = KC3Meta.term("FleetManagerSavedFleetName").format(name);
          this.suggestedName = name;
          this.sortiedMap = "";
          this.sortiedFleet = 0;
          this.sortiedCombined = 0;
          this.selectedSaved = name;
          this.viewKey += 1;
        },
        showFleetFromSortieId(sortieId) {
          KC3Database.get_sortie(sortieId, (sortieData) => {
            if (!this.alive) {
              return;
            }
            if (!sortieData) {
              this.errorMessage = KC3Meta.term("FleetManagerSortieIdNotFoundError").format(sortieId);
              return;
            }
            const fleetsObj = [
              1,
              2,
              3,
              4,
            ].map((fleetNum) =>
              KC3ImageBuilder.convertSortiedFleet(sortieData[`fleet${fleetNum}`], fleetNum)
            );
            this.currentFleetsObj = fleetsObj;
            this.sortiedMap = [
              sortieData.world,
              sortieData.mapnum,
            ].join("");
            this.sortiedFleet = sortieData.fleetnum;
            this.sortiedCombined = sortieData.fleetnum == 1 ? sortieData.combined : 0;
            this.suggestedName = KC3Meta.term("FleetManagerSortieSuggestFleetName").format(
              sortieId,
              KC3Meta.isEventWorld(sortieData.world) ? "E" : "W",
              sortieData.world,
              sortieData.mapnum
            );
            this.fleetList = fleetsObj.map((fleetObj) =>
              KC3ImageBuilder.createKC3FleetObject(fleetObj)
            );
            this.description = KC3Meta.term("FleetManagerSortieFleetName").format(
              this.suggestedName,
              sortieData.combined ? KC3Meta.term("FleetManagerSortieFleetNameIfCombined") : ""
            );
            this.viewKey += 1;
          });
        },
        showFleetFromExpedId(expedId) {
          KC3Database.get_exped(expedId, (expedData) => {
            if (!this.alive) {
              return;
            }
            if (!expedData) {
              this.errorMessage = KC3Meta.term("FleetManagerExpedIdNotFoundError").format(expedId);
              return;
            }
            const fleetsObj = [
              KC3ImageBuilder.convertSortiedFleet(expedData.fleet, expedData.fleetN),
            ];
            this.currentFleetsObj = fleetsObj;
            this.sortiedMap = "";
            this.sortiedFleet = 0;
            this.sortiedCombined = 0;
            this.suggestedName = KC3Meta.term("FleetManagerExpedSuggestFleetName").format(
              expedId,
              KC3Master.missionDispNo(expedData.mission),
              KC3Meta.term(`MissionActivity${expedData.data.api_clear_result + 1}`)
            );
            this.fleetList = fleetsObj.map((fleetObj) =>
              KC3ImageBuilder.createKC3FleetObject(fleetObj)
            );
            this.description = KC3Meta.term("FleetManagerExpedFleetName")
              .format(this.suggestedName);
            this.viewKey += 1;
          });
        },
        getCurrentFleetsObj() {
          const convertEquipmentsOf = (ship) => ship.equipment(true)
            .map((equipment) => {
              if (equipment.masterId === 0) {
                return null;
              }
              return {
                id: equipment.masterId,
                ace: equipment.ace,
                improve: equipment.stars,
              };
            });
          const convertFleet = (fleet) => {
            if (!fleet || !fleet.active) {
              return null;
            }
            const ships = fleet.ship().map((ship) => {
              if (ship.masterId === 0) {
                return null;
              }
              const shipObj = {
                id: ship.masterId,
                rid: ship.rosterId,
                level: ship.level,
                morale: ship.morale,
                luck: ship.lk[0],
                ls: ship.ls[0],
                as: ship.as[0],
                fp: ship.fp[0],
                tp: ship.tp[0],
                sp: ship.speed,
                slots: ship.slots,
                mod: ship.mod,
                spitems: ship.spitems,
                equipments: convertEquipmentsOf(ship),
              };
              if (ship.slotsMax) {
                shipObj.slotm = ship.slotsMax;
              }
              return shipObj;
            });
            return {
              name: fleet.name,
              ships,
            };
          };
          const fleetsObj = [];
          PlayerManager.loadFleets();
          [
            0,
            1,
            2,
            3,
          ].forEach((index) => {
            fleetsObj.push(convertFleet(PlayerManager.fleets[index]));
          });
          return fleetsObj;
        },
        persistSaved() {
          localStorage.savedFleets = JSON.stringify(this.savedFleets);
        },
        refreshSavedFleets() {
          const names = this.savedNames;
          if (!this.selectedSaved || !names.includes(this.selectedSaved)) {
            this.selectedSaved = names[0] || "";
          }
        },
        saveCurrent() {
          let name = prompt(
            KC3Meta.term("FleetManagerSavedInputNamePrompt"),
            this.suggestedName
          );
          if (!name) {
            return;
          }
          name = name.trim();
          if (!name) {
            this.errorMessage = KC3Meta.term("FleetManagerSavedEmptyNameError");
            return;
          }
          if (!this.currentFleetsObj) {
            this.errorMessage = KC3Meta.term("FleetManagerSavedEmptyDataError");
            return;
          }
          if (this.savedFleets[name]
            && !confirm(KC3Meta.term("FleetManagerSavedOverwritePrompt").format(name))) {
            return;
          }
          this.savedFleets[name] = this.currentFleetsObj;
          this.persistSaved();
          this.selectedSaved = name;
          this.refreshSavedFleets();
        },
        renameSaved() {
          const oldName = this.selectedSaved;
          if (!oldName) {
            return;
          }
          let newName = prompt(
            KC3Meta.term("FleetManagerSavedRenameToPrompt").format(oldName)
          );
          newName = (newName || "").trim();
          if (!newName || newName === oldName) {
            return;
          }
          if (this.savedFleets[newName]
            && !confirm(KC3Meta.term("FleetManagerSavedOverwritePrompt").format(newName))) {
            return;
          }
          this.savedFleets[newName] = this.savedFleets[oldName];
          delete this.savedFleets[oldName];
          this.persistSaved();
          this.selectedSaved = newName;
          this.refreshSavedFleets();
        },
        deleteSaved() {
          const name = this.selectedSaved;
          if (!name) {
            return;
          }
          if (!confirm(KC3Meta.term("FleetManagerSavedDeletePrompt").format(name))) {
            return;
          }
          delete this.savedFleets[name];
          this.persistSaved();
          this.refreshSavedFleets();
        },
        toggleHorizontal() {
          this.horizontal = !this.horizontal;
        },
        fleetsObjToDeckBuilder(fleetsObj, isImgBuilder = false) {
          const deckBuilder = KC3ImageBuilder.createDeckBuilderHeader(
            isImgBuilder,
            this.sortiedFleet,
            this.sortiedCombined
          );
          (fleetsObj || [])
            .map((fleetObj) => KC3ImageBuilder.createKC3FleetObject(fleetObj))
            .forEach((fleet, index) => {
              deckBuilder[`f${index + 1}`] = fleet.deckbuilder(isImgBuilder);
            });
          return deckBuilder;
        },
        exportImgBuilder() {
          if (this.viewType === "current") {
            KC3ImageBuilder.exportCurrentFleets();
          } else if (this.currentFleetsObj) {
            KC3ImageBuilder.openWebsite(this.fleetsObjToDeckBuilder(this.currentFleetsObj, true));
          }
        },
        exportKcweb() {
          if (this.viewType === "current") {
            KC3ImageBuilder.exportCurrentFleets(0, "kcweb", "aircalc", true);
          } else if (this.currentFleetsObj) {
            KC3ImageBuilder.openWebsite(
              this.fleetsObjToDeckBuilder(this.currentFleetsObj, true),
              "kcweb"
            );
          }
        },
        exportJervis() {
          if (this.viewType === "current") {
            KC3ImageBuilder.exportCurrentFleets(0, "jervis", "fleethub", true);
          } else if (this.currentFleetsObj) {
            KC3ImageBuilder.openWebsite(
              this.fleetsObjToDeckBuilder(this.currentFleetsObj, true),
              "jervis"
            );
          }
        },
        captureFleet(fleetIndex, event) {
          const button = event.currentTarget;
          const box = this.$el.querySelector(`.fleet_box[data-fleet='${fleetIndex}']`);
          if (!box) {
            return;
          }
          if (box.scrollIntoViewIfNeeded) {
            box.scrollIntoViewIfNeeded();
          } else if (box.scrollIntoView) {
            box.scrollIntoView();
          }
          button.style.display = "none";
          setTimeout(() => this.doCaptureFleet(fleetIndex, box, button), 100);
        },
        doCaptureFleet(fleetIndex, box, button) {
          // Added for touch device viewport zoom level since Chrome 61
          const vvp = window.visualViewport || {};
          const coords = {
            x: $(box).offset().left - (vvp.offsetLeft || 0),
            y: $(box).offset().top - (vvp.offsetTop || 0),
            w: $(box).width(),
            h: $(box).height(),
            t: $(document).scrollTop(),
          };
          // Also included page zoom level since Chrome 25
          const scale = window.devicePixelRatio || 1;
          const vvpScale = vvp.scale || 1;
          if (scale !== 1 || vvpScale !== 1) {
            Object.keys(coords).forEach((key) => {
              coords[key] *= scale * vvpScale;
            });
          }
          chrome.tabs.captureVisibleTab(undefined, { format: "png" }, (dataUrl) => {
            if (chrome.runtime.lastError) {
              console.log("Failed to screenshot fleet", chrome.runtime.lastError);
              const errorMessage = chrome.runtime.lastError.message || "";
              if (errorMessage.includes("'activeTab' permission")) {
                alert(KC3Meta.term("FleetManagerSnapshotPermissionError"));
              } else {
                alert(KC3Meta.term("FleetManagerSnapshotFailed"));
              }
              button.style.display = "";
              return;
            }
            const canvas = document.createElement("canvas");
            const img = new Image();
            img.onload = () => {
              canvas.width = coords.w;
              canvas.height = coords.h;
              const ctx = canvas.getContext("2d");
              ctx.imageSmoothingEnabled = false;
              ctx.drawImage(
                img,
                coords.x, coords.y - coords.t, coords.w, coords.h,
                0, 0, coords.w, coords.h
              );
              new KC3ImageExport(canvas, {
                filename: "{0} #{1} ({2})".format(
                  this.description,
                  fleetIndex + 1, dateFormat("yyyy-mm-dd HHMM")
                ),
              }).export((error, result) => {
                if (error) {
                  console.error("Failed to screenshot fleet", error);
                  alert(KC3Meta.term("FleetManagerSnapshotFailed"));
                } else if (result && result.filename) {
                  alert(KC3Meta.term("FleetManagerSnapshotSavedPrompt").format(result.filename));
                }
                button.style.display = "";
              });
            };
            img.src = dataUrl;
          });
        },
        setupTooltips() {
          const root = this.$el;
          $(root).find(".detail_value").each(function () {
            $(this).lazyInitTooltip();
          });
          $(root).find(".ship_name").each(function () {
            $(this).lazyInitTooltip();
          });
          root.querySelectorAll(".fleet_box").forEach((boxEl) => {
            const fleetIndex = Number(boxEl.dataset.fleet);
            const entry = this.fleetEntries.find((item) => item.index === fleetIndex);
            if (!entry) {
              return;
            }
            const ships = entry.fleet.ship();
            boxEl.querySelectorAll(".fleet_ship").forEach((shipEl) => {
              const shipIndex = Number(shipEl.dataset.shipIndex);
              const ship = ships[shipIndex];
              if (!ship) {
                return;
              }
              const gears = ship.equipment(true);
              shipEl.querySelectorAll(".ship_gear > div").forEach((gearEl, index) => {
                const gear = gears[index];
                const nameEl = gearEl.querySelector(".gear_name");
                if (!gear || !nameEl) {
                  return;
                }
                $(nameEl)
                  .attr("title", gear.htmlTooltip(ship.slotSize(index), ship))
                  .lazyInitTooltip();
              });
              // Only available for current fleet as no ship attribute omitted
              if (this.viewType === "current" && ship.exists()) {
                KC3QueueManager.deferTooltip(() => {
                  if (!shipEl.isConnected) {
                    return;
                  }
                  // Show a rich text tool-tip like stats in game
                  const tooltipBox = ship.htmlTooltip($(this.$refs.tooltipTemplate).clone());
                  const hover = $(shipEl).find(".ship_hover");
                  if (hover.tooltip("instance") !== undefined) {
                    hover.tooltip("destroy");
                  }
                  hover.tooltip({
                    position: {
                      my: "left top",
                      at: "right+10 top",
                    },
                    items: "div",
                    content: tooltipBox.prop("outerHTML"),
                    open: KC3Ship.onShipTooltipOpen,
                  });
                });
              }
            });
          });
        },
        fleetTitle(fleet, type) {
          try {
            if (type === "total") {
              return KC3Calc.buildFleetsTotalStatsText(fleet);
            }
            if (type === "elos") {
              return KC3Calc.buildFleetsElosText(fleet, 5);
            }
            if (type === "air") {
              return KC3Calc.buildFleetsFighterPowerText(fleet)
                + KC3Calc.buildFleetsAirstrikePowerText(fleet)
                + KC3Calc.buildFleetsContactChanceText(fleet);
            }
            if (type === "antiair") {
              return KC3Meta.formationText(ConfigManager.aaFormation)
                + "\n" + KC3Calc.buildFleetsAdjustedAntiAirText(fleet);
            }
            if (type === "speed") {
              return KC3Calc.buildFleetsSpeedText(fleet);
            }
            return KC3Calc.buildFleetExpedSupportText(fleet);
          } catch (e) {
            return "";
          }
        },
        fleetElosIcon() {
          return `/assets/img/stats/los${ConfigManager.elosFormula}.png`;
        },
        fleetElos(fleet) {
          return Math.qckInt("floor", fleet.eLoS(), 1);
        },
        fleetAntiAir(fleet) {
          return fleet.adjustedAntiAir(ConfigManager.aaFormation);
        },
        statIcon(name) {
          return KC3Meta.statIcon(name);
        },
        gearIconError(event) {
          event.target.src = "/assets/img/ui/empty.png";
        },
        gearCells(ship) {
          return ship.equipment(true).map((gear, index) => Object.assign({
            gear,
            index,
          }, this.gearCell(ship, gear, index)));
        },
        fleetMaxSlots(fleet) {
          return fleet.ship().reduce(
            (max, ship) => Math.max(max, ship.equipmentMaxCount(true)),
            0
          );
        },
        shipIcon(ship) {
          return ship.shipIcon();
        },
        shipType(ship) {
          return ship.stype();
        },
        shipMoraleIcon(ship) {
          return `/assets/img/client/morale/${ship.moraleIcon()}.png`;
        },
        ribbonClass(ship) {
          const ribbon = KC3Strategy2.constants.DEBUG.ribbon || ship.ribbonType();
          return ribbon > 0 ? `r-${ribbon}` : "";
        },
        ribbonVisible(ship) {
          return (KC3Strategy2.constants.DEBUG.ribbon || ship.ribbonType()) > 0;
        },
        gearCell(ship, gear, index) {
          if (!gear || !gear.masterId || !ship.masterId) {
            return {
              visible: false,
            };
          }
          const master = gear.master();
          const capacity = ship.slotSize(index);
          // To avoid red slot size 1 when Large Flying Boat equipped
          const slotMaxSize = master.api_type[2] === 41 ? 1 : ship.slotCapacity(index);
          const mstMaxSize = (ship.master().api_maxeq || [])[index] || 0;
          // Ex-slot capacity not implemented yet, no aircraft equippable
          const isExslot = index >= ship.slotnum;
          const percent = capacity / (slotMaxSize || 1);
          let capacityClass = "";
          if (slotMaxSize) {
            if (percent <= 0) {
              capacityClass = "empty";
            } else if (percent <= 0.25) {
              capacityClass = "taiha";
            } else if (percent <= 0.5) {
              capacityClass = "chuuha";
            } else if (percent <= 0.75) {
              capacityClass = "shouha";
            }
          }
          const classes = [
            capacityClass,
            slotMaxSize > mstMaxSize ? "expand" : "",
            isExslot || KC3GearManager.carrierBasedAircraftType3Ids
              .indexOf(master.api_type[3]) < 0 ? "unused" : "",
          ].filter((name) => name);
          return {
            visible: true,
            capacity: isExslot ? "-" : capacity,
            capacityClass: classes.join(" "),
            icon: KC3Meta.itemIcon(master.api_type[3]),
            alt: master.api_id,
            name: gear.name(),
            stars: gear.stars > 0 ? `★${gear.stars >= 10 ? "m" : gear.stars}` : "",
            ace: gear.ace > 0 ? `/assets/img/client/achev/${Math.min(gear.ace, 7)}.png` : "",
            exSlot: isExslot,
          };
        },
        openShip(ship) {
          // TODO Link to ship list instead of ship library
          KC3Strategy2.utils.gotoPage("mstship", {
            id: ship.masterId,
          });
        },
        openGear(ship, gear, event) {
          if (!gear || !gear.masterId) {
            return;
          }
          const master = gear.master();
          if (event.altKey) {
            KC3Strategy2.utils.gotoPage("gears", {
              type: master.api_type[3],
              id: master.api_id,
            });
          } else {
            KC3Strategy2.utils.gotoPage("mstgear", {
              id: master.api_id,
            });
          }
        },
      },
    }
  );
})();
