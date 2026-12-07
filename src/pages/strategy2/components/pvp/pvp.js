(() => {
  "use strict";
  /* global KC3Strategy2 */

  const ITEMS_PER_PAGE = 10;
  const VISIBLE_PAGES = 9;
  const LEDGER_ICONS = [
    "fuel.png",
    "ammo.png",
    "steel.png",
    "bauxite.png",
    "ibuild.png",
    "bucket.png",
    "devmat.png",
    "screws.png",
  ];

  // #region RECORD MODEL

  /** One ship box of either fleet. */
  const buildShip = (data) => {
    const shipName = KC3Meta.shipName(data.mst_id);
    const ribbonTypes = data.opponent ? data.effect : data.effect && data.effect.type;
    let ribbon = 0;
    if (Array.isArray(ribbonTypes)) {
      ribbon = ribbonTypes.slice(0).sort((a, b) => a - b).pop() || 0;
    }
    return {
      mstId: data.mst_id,
      icon: KC3Meta.shipIcon(data.mst_id),
      name: shipName,
      level: data.level,
      mvp: !!data.mvp,
      hp: data.hp,
      stats: data.opponent ? data.stats : [],
      ribbon,
      items: (data.equip || []).filter((itemMstId) => itemMstId > 0).map((itemMstId) => {
        const thisItem = KC3Master.slotitem(itemMstId);
        return {
          id: itemMstId,
          icon: KC3Meta.itemIcon(thisItem.api_type[3]),
          name: KC3Meta.gearName(thisItem.api_name),
        };
      }),
    };
  };

  /** Fill battle info with data: simulated node info of the day battle. */
  const buildBattle = (data) => {
    // Process battle, create simulated node info
    const thisPvP = (new KC3Node(0, 0, data.time)).defineAsBattle();
    thisPvP.isPvP = true;
    thisPvP.letter = "PvP";
    // Do not require to simulate states of PvP sortie
    //KC3SortieManager.onPvP = true;
    //KC3SortieManager.appendNode(thisPvP);
    // Day Battle
    thisPvP.engage(data.data, 1);
    if (KC3Node.debugPrediction()) {
      if (data.yasen.api_deck_id !== undefined) {
        thisPvP.night(data.yasen);
      }
      console.debug("PvP result rank", data.rating, data.id);
      console.assert(data.rating == (thisPvP.predictedRankNight || thisPvP.predictedRank), "Rank prediction mismatch", data);
      console.debug("PvP result mvp", data.mvp, data.id);
      if (thisPvP.predictedMvpCapable) {
        const predictedMvps = thisPvP.predictedMvpsNight || thisPvP.predictedMvps || [];
        console.assert(data.mvp[0] == predictedMvps[0], "MVP prediction mismatch", data);
      } else {
        console.info("MVP prediction incapable");
      }
    }
    const planeSide = (planeType, side) => {
      const counts = thisPvP["plane" + planeType][side];
      // Plane total counts and losses
      return {
        total: counts[0],
        loss: counts[1] > 0 ? "-" + counts[1] : "",
      };
    };
    return {
      fformationIcon: KC3Meta.formationIcon(thisPvP.fformation),
      eformationIcon: KC3Meta.formationIcon(thisPvP.eformation),
      fformationText: KC3Meta.formationText(thisPvP.fformation),
      eformationText: KC3Meta.formationText(thisPvP.eformation),
      engage: thisPvP.engagement[2],
      engageClass: thisPvP.engagement[1],
      contact: [
        thisPvP.fcontact,
        thisPvP.econtact,
      ].join(" vs "),
      detect: [
        thisPvP.detection[0],
        thisPvP.edetection[0],
      ].join(" vs "),
      detectClass: thisPvP.detection[1],
      airbattle: thisPvP.airbattle[0],
      airbattleClass: thisPvP.airbattle[1],
      planes: [
        {
          icon: 6,
          sides: [
            planeSide("Fighters", "player"),
            planeSide("Fighters", "abyssal"),
          ],
        },
        {
          icon: 7,
          sides: [
            planeSide("Bombers", "player"),
            planeSide("Bombers", "abyssal"),
          ],
        },
      ],
      planesTip: thisPvP.buildAirBattleLossMessage(),
    };
  };

  /** One PvP record box. */
  const buildRecord = (pvpBattle, locale) => {
    const record = {
      id: pvpBattle.id,
      date: KC3Meta.term("Unknown"),
      dateTitle: null,
      rating: pvpBattle.rating,
      resultTip: KC3Meta.term("PvpBaseExp") + ": " + pvpBattle.baseEXP,
      sortieName: pvpBattle.sortie_name,
      player: [],
      opponent: [],
      battle: buildBattle(pvpBattle),
    };
    if (pvpBattle.time) {
      const pvpTime = new Date(pvpBattle.time * 1000);
      record.date = pvpTime.format("mmm d", false, locale);
      record.dateTitle = pvpTime.format("yyyy-mm-dd HH:MM:ss");
    }
    // Player fleet
    pvpBattle.fleet.forEach((curShip, index) => {
      if (curShip == -1) return;
      if (pvpBattle.mvp[0] == index + 1) {
        curShip.mvp = true;
      }
      record.player.push(buildShip(curShip));
    });
    // Opponent Fleet
    const data = pvpBattle.data;
    data.api_ship_ke.forEach((mstId, index) => {
      if (mstId == -1) return;
      record.opponent.push(buildShip({
        opponent: true,
        equip: data.api_eSlot[index],
        kyouka: (data.api_eKyouka || [])[index] || [0, 0, 0, 0],
        hp: data.api_maxhps ? data.api_maxhps[index + 7] : data.api_e_maxhps[index],
        stats: data.api_eParam[index],
        level: data.api_ship_lv[0] == -1 ? data.api_ship_lv[index + 1] : data.api_ship_lv[index],
        effect: (data.api_e_effect_list || [])[index],
        mst_id: mstId,
      }));
    });
    return record;
  };

  // #endregion

  KC3Strategy2.components.Pvp = KC3Strategy2.loadComponent(
    "components/pvp/pvp.html",
    {
      data: () => ({
        helpVisible: false,
        total: 0,
        page: 1,
        // 1: ship data, 2: battle info
        toggleMode: 1,
        records: [],
      }),
      computed: {
        totalPages() {
          return Math.ceil(this.total / ITEMS_PER_PAGE);
        },
        visiblePages() {
          if (this.totalPages <= VISIBLE_PAGES) {
            return Array.from({ length: this.totalPages }, (unused, index) => index + 1);
          }
          const start = Math.max(
            1,
            Math.min(this.page - Math.floor(VISIBLE_PAGES / 2), this.totalPages - VISIBLE_PAGES + 1)
          );
          return Array.from({ length: VISIBLE_PAGES }, (unused, index) => start + index);
        },
        countLine() {
          return KC3Meta.term("PvpHistoryPagingInfoLine").format(this.total, this.totalPages, ITEMS_PER_PAGE);
        },
      },
      mounted() {
        this.locale = KC3Translation.getLocale();
        this.cancelLoad = KC3Strategy2.utils.afterPaint(() => this.load());
      },
      beforeUnmount() {
        this.cancelLoad();
        this.unmounted = true;
        $(this.$el).hideChildrenTooltips();
      },
      methods: {

        // #region LIST

        /** Count PvP records for pagination, then show the first page. */
        load() {
          KC3Database.count_pvps((count) => {
            if (this.unmounted) return;
            this.total = count;
            if (this.totalPages > 0) {
              this.showPage(1);
            }
          });
        },
        go(page) {
          if (page < 1 || page > this.totalPages || page === this.page) {
            return;
          }
          this.showPage(page);
        },
        /**
         * Show specific page.
         * @param {number} page - 1-based page number
         */
        showPage(page) {
          this.page = page;
          this.toggleMode = 1;
          KC3Database.get_pvps(page, (results) => {
            if (this.unmounted || this.page !== page) return;
            this.records = results.map((pvpBattle) => buildRecord(pvpBattle, this.locale));
            this.$nextTick(() => {
              $(this.$el).find(".pvp_list [title], .pvp_list [titlealt]").lazyInitTooltip();
            });
            this.records.forEach((record) => {
              if (record.sortieName) this.showPvpLedger(record);
            });
          }).catch((error) => {
            console.error("Loading PvP record failed", error);
          });
        },
        /** Adds the resources consumed by this PvP to the result tooltip. */
        showPvpLedger(record) {
          KC3Database.con.navaloverall.where("type").equals(record.sortieName).toArray((arr) => {
            const consumptions = arr.reduce((acc, o) =>
              acc.map((v, i) => acc[i] + (o.data[i] || 0)), [0, 0, 0, 0, 0, 0, 0, 0]);
            if (arr.length && !consumptions.every((v) => !v)) {
              const tooltip = consumptions.map((v, i) => (
                i < 4 || !!v
                  ? `<img src="/assets/img/client/${LEDGER_ICONS[i]}" style="width:13px;height:13px;margin:-3px 2px 0 0">${v}`
                  : ""
              )).join(" ");
              // The record in the list is the reactive proxy of this one
              const live = this.records.find((entry) => entry.id === record.id);
              if (live) live.resultTip = "{0}<br/>{1}".format(live.resultTip, tooltip);
            }
          });
        },
        openShip(mstId) {
          KC3Strategy2.utils.gotoPage("mstship", { id: mstId });
        },
        openGear(mstId) {
          KC3Strategy2.utils.gotoPage("mstgear", { id: mstId });
        },

        // #endregion

        // #region REPLAY

        /**
         * Download replay: left click makes the stego image, right click opens the
         * battle player (with Alt the battle logs), Alt copies the JSON,
         * Ctrl/Meta uploads to kcrdb.
         * @param {number} pvpId - PvP record id
         * @param {MouseEvent} event - click or contextmenu event
         */
        downloadReplay(pvpId, event) {
          const replay = KC3Strategy2.sortieReplay;
          if (this.exportingReplay) return false;
          this.exportingReplay = true;
          const done = (error) => {
            this.exportingReplay = false;
            replay.endExport(error);
          };
          $("body").css("opacity", "0.5");
          if (!this.stegcover64) {
            this.stegcover64 = $.ajax({
              async: false,
              url: "../../../../assets/img/stegcover.b64",
            }).responseText;
          }
          const rcanvas = document.createElement("canvas");
          rcanvas.width = 400;
          rcanvas.height = 400;
          const rcontext = rcanvas.getContext("2d");
          const domImg = new Image();
          domImg.onload = () => {
            rcontext.drawImage(domImg, 0, 0, 400, 400, 0, 0, 400, 400);
            KC3Database.get_pvp_data(pvpId, (pvpData) => {
              console.debug("Downloading reply", pvpId, ", data:", pvpData);
              if (pvpData.length === 0) {
                done();
                return false;
              }
              pvpData = pvpData[0];
              rcontext.font = "26pt Calibri";
              rcontext.fillStyle = "#ffffff";
              rcontext.fillText("PvP", 20, 215);
              rcontext.font = "20pt Calibri";
              rcontext.fillStyle = "#ffffff";
              rcontext.fillText(PlayerManager.hq.name, 100, 210);
              pvpData.fleet.forEach((shipData, shipIndex) => {
                const shipIconImage = $(this.$el).find(".simg-" + shipData.mst_id + " img")[0];
                rcontext.save();
                rcontext.beginPath();
                rcontext.arc((50 + 60 * shipIndex), 258, 25, 0, 2 * Math.PI);
                rcontext.closePath();
                rcontext.clip();
                rcontext.drawImage(shipIconImage,
                  (shipIconImage.naturalWidth * 0.17), 0,
                  (shipIconImage.naturalWidth * 0.67), shipIconImage.naturalHeight,
                  (25 + 60 * shipIndex), 232.5, 50, 50);
                rcontext.restore();
              });
              const withDataCover64 = rcanvas.toDataURL("image/png");
              const encodeData = {
                battles: [
                  {
                    data: pvpData.data,
                    yasen: pvpData.yasen,
                  },
                ],
                combined: 0,
                diff: 0,
                fleet1: pvpData.fleet,
                fleet2: [],
                fleet3: [],
                fleet4: [],
                fleetnum: 1,
                hq: pvpData.hq,
                id: pvpData.id,
                support1: 0,
                support2: 0,
                world: 0,
                mapnum: 0,
              };
              if (event.which === 3) {
                if (event.altKey) {
                  window.open("https://kc3kai.github.io/kancolle-replay/battleText.html#"
                    + JSON.stringify(encodeData), "_blank");
                } else {
                  window.open("https://kc3kai.github.io/kancolle-replay/battleplayer.html#"
                    + encodeURIComponent(JSON.stringify(encodeData)), "_blank");
                }
                done();
                return true;
              }
              if (event.altKey) {
                replay.copyToClipboard(JSON.stringify(encodeData), () => {
                  alert(KC3Meta.term("BattleReplayToClipboard"));
                });
                done();
                return true;
              }
              if (event.ctrlKey || event.metaKey) {
                KCRDBSubmission.postData("replays", { data: encodeData },
                  () => {
                    done();
                  },
                  (data) => {
                    console.debug("KCRDB returned data", data);
                    const url = "https://kc3kai.github.io/kancolle-replay/?r=" + data.id;
                    replay.copyToClipboard(url, () => {
                      alert(KC3Meta.term("BattleReplayToClipboard"));
                    });
                  },
                  (xhr, statusText, httpError) => {
                    let msg = httpError || [
                      statusText,
                      xhr.status,
                    ].filter((v) => !!v).join(" ") || "Error";
                    const json = xhr.responseJSON;
                    if (json) {
                      msg = [
                        [
                          json.statusCode,
                          json.error,
                        ].join(" "),
                      ];
                      if (Array.isArray(json.message)) {
                        msg = msg.concat(json.message);
                      } else {
                        msg.push(json.message);
                      }
                      msg = msg.join("\n");
                    }
                    console.debug([
                      "HTTP",
                      statusText,
                      xhr.status,
                    ].join(" "), json);
                    alert(msg);
                  }
                );
                return true;
              }
              steg.encode(JSON.stringify(encodeData), withDataCover64, {
                success: (newImg) => {
                  KC3ImageExport.writeToCanvas(newImg, { width: 400, height: 400 }, (error, canvas) => {
                    if (error) {
                      done(error);
                      return;
                    }
                    new KC3ImageExport(canvas, {
                      filename: PlayerManager.hq.name + "_pvp_" + pvpData.id,
                      format: "png",
                      subDir: "replay",
                      hideDownload: false,
                    }).export(done);
                  });
                },
                error: (error) => {
                  done(error);
                  return false;
                },
              });
            }).catch((error) => {
              done(error);
              return false;
            });
          };
          domImg.src = this.stegcover64;
        },

        // #endregion
      },
    }
  );
})();
