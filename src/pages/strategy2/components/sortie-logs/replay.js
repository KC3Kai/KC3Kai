var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.sortieReplay = (() => {
  "use strict";
  /* global KC3Meta, KC3Database, KC3ImageExport, KCRDBSubmission,
     PlayerManager, steg */

  let exportingReplay = false;
  let stegcover64 = "";

  const copyToClipboard = (stringData, successCallback) => {
    const copyHandler = (event) => {
      event.preventDefault();
      if (event.clipboardData) {
        event.clipboardData.setData("text/plain", stringData);
        if (typeof successCallback === "function") {
          successCallback.call(this, event);
        }
      } else {
        console.warn("Browser does not support Clipboard event");
      }
      return true;
    };
    document.addEventListener("copy", copyHandler);
    document.execCommand("copy");
    document.removeEventListener("copy", copyHandler);
  };

  const endExport = (error) => {
    if (error) {
      console.error("Generating replay data failed", error);
      alert(KC3Meta.term("BattleReplayGenReplayFailed"));
    }
    exportingReplay = false;
    $("body").css("opacity", "1");
  };

  /**
   * REP button actions: download the stego image, open the battle player or
   * text log, copy the JSON, or upload to kcrdb. Copied from the classic
   * `exportBattleImg`.
   */
  const exportBattleImg = (sortieId, event, maps) => {
    if (exportingReplay) {
      return false;
    }
    exportingReplay = true;
    $("body").css("opacity", "0.5");
    if (stegcover64 === "") {
      stegcover64 = $.ajax({
        async: false,
        url: "../../../../assets/img/stegcover.b64",
      }).responseText;
    }
    let withDataCover64 = stegcover64;
    const domImg = new Image();
    domImg.onload = function () {
      KC3Database.get_sortie_data(sortieId, (sortieData) => {
        if (sortieData.battles.length === 0) {
          endExport();
          return false;
        }
        KC3Strategy2.sortieLogUtils.updateMapHpInfo(sortieData, maps);
        // RMB clicked
        if (event.which === 3) {
          if (event.altKey) {
            window.open("https://kc3kai.github.io/kancolle-replay/battleText.html#"
              + JSON.stringify(sortieData), "_blank");
          } else {
            window.open("https://kc3kai.github.io/kancolle-replay/battleplayer.html#"
              + encodeURIComponent(JSON.stringify(sortieData)), "_blank");
          }
          endExport();
          return true;
        }
        if (event.altKey) {
          copyToClipboard(JSON.stringify(sortieData), () => {
            alert(KC3Meta.term("BattleReplayToClipboard"));
          });
          endExport();
          return true;
        }
        if (event.ctrlKey || event.metaKey) {
          KCRDBSubmission.postData("replays", { data: sortieData },
            () => {
              endExport();
            },
            (data) => {
              console.debug("KCRDB returned data", data);
              const url = "https://kc3kai.github.io/kancolle-replay/?r=" + data.id;
              copyToClipboard(url, () => {
                alert(KC3Meta.term("BattleReplayToClipboard"));
              });
            },
            (xhr, statusText, httpError) => {
              let msg = httpError || [
                statusText,
                xhr.status,
              ].compact().join(" ") || "Error";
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
        console.debug("Downloading reply", sortieId, ", data:", sortieData);
        // Clear properties duplicated or may not used by replayer for now
        delete sortieData.nodes;
        (sortieData.battles || []).forEach((battle) => {
          delete battle.hq;
          delete battle.enemyId;
          delete battle.airRaid;
          delete battle.shizunde;
        });
        const jsonData = JSON.stringify(sortieData);
        const scale = Math.ceil(Math.sqrt(jsonData.length / 30000));
        console.debug("Image scale", scale, "based on data size:", jsonData.length);
        const rcanvas = document.createElement("canvas");
        rcanvas.width = 400 * scale;
        rcanvas.height = 400 * scale;
        const rcontext = rcanvas.getContext("2d");
        rcontext.drawImage(domImg, 0, 0, 400, 400, 0, 0, 400 * scale, 400 * scale);
        rcontext.font = (26 * scale) + "pt Calibri";
        rcontext.fillStyle = "#ffffff";
        rcontext.fillText(sortieData.world + "-" + sortieData.mapnum, 20 * scale, 215 * scale);
        rcontext.font = (20 * scale) + "pt Calibri";
        rcontext.fillStyle = "#ffffff";
        rcontext.fillText(PlayerManager.hq.name, 100 * scale, 210 * scale);
        const fleetUsed = sortieData["fleet" + sortieData.fleetnum];
        if (sortieData.combined && sortieData.fleetnum === 1) {
          fleetUsed.forEach((shipData, shipIndex) => {
            const shipIconImage = $(".simg-" + shipData.mst_id + " img")[0];
            rcontext.save();
            rcontext.beginPath();
            rcontext.arc((43 + (60 * shipIndex)) * scale, (25 + 227) * scale, 25 * scale, 0, 2 * Math.PI);
            rcontext.closePath();
            rcontext.clip();
            rcontext.drawImage(shipIconImage,
              (shipIconImage.naturalWidth * 0.17), 0,
              (shipIconImage.naturalWidth * 0.67), shipIconImage.naturalHeight,
              (18 + (60 * shipIndex)) * scale, 227 * scale, 50 * scale, 50 * scale);
            rcontext.restore();
          });
          sortieData.fleet2.forEach((shipData, shipIndex) => {
            const shipIconImage = $(".simg-" + shipData.mst_id + " img")[0];
            rcontext.save();
            rcontext.beginPath();
            rcontext.arc((63 + (60 * shipIndex)) * scale, (18 + 253) * scale, 17 * scale, 0, 2 * Math.PI);
            rcontext.closePath();
            rcontext.clip();
            rcontext.drawImage(shipIconImage,
              (shipIconImage.naturalWidth * 0.17), 0,
              (shipIconImage.naturalWidth * 0.67), shipIconImage.naturalHeight,
              (45 + (60 * shipIndex)) * scale, 253 * scale, 35 * scale, 35 * scale);
            rcontext.restore();
          });
        } else {
          const shipImageSize = Math.min(55, 300 / fleetUsed.length);
          fleetUsed.forEach((shipData, shipIndex) => {
            const shipIconImage = $(".simg-" + shipData.mst_id + " img")[0];
            rcontext.save();
            rcontext.beginPath();
            rcontext.arc(
              (shipImageSize + ((shipImageSize + 10) * shipIndex)) * scale,
              (225 + (65 - shipImageSize) / 2 + (shipImageSize / 2)) * scale,
              (shipImageSize / 2) * scale, 0, 2 * Math.PI
            );
            rcontext.closePath();
            rcontext.clip();
            rcontext.drawImage(
              shipIconImage,
              (shipIconImage.naturalWidth * 0.17), 0,
              (shipIconImage.naturalWidth * 0.67), shipIconImage.naturalHeight,
              ((shipImageSize / 2) + ((shipImageSize + 10) * shipIndex)) * scale,
              (225 + (65 - shipImageSize) / 2) * scale, shipImageSize * scale, shipImageSize * scale
            );
            rcontext.restore();
          });
        }
        withDataCover64 = rcanvas.toDataURL("image/png");
        steg.encode(jsonData, withDataCover64, {
          success: (newImg) => {
            KC3ImageExport.writeToCanvas(newImg, {
              width: 400 * scale,
              height: 400 * scale,
            }, (error, canvas) => {
              if (error) {
                endExport(error);
                return;
              }
              new KC3ImageExport(canvas, {
                filename: PlayerManager.hq.name + "_" + sortieId,
                format: "png",
                subDir: "replay",
                hideDownload: false,
              }).export(endExport);
            });
          },
          error: (error) => {
            endExport(error);
            return false;
          },
        });
      }, (error) => {
        endExport(error);
        return false;
      });
    };
    domImg.src = stegcover64;
    return true;
  };

  return {
    exportBattleImg,
    copyToClipboard,
    endExport,
  };
})();
