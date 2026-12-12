(() => {
  "use strict";
  /* global KC3Strategy2, PIXI */

  const PIXI_JS_URL = "https://cdnjs.cloudflare.com/ajax/libs/pixi.js/4.8.8/pixi.min.js";
  const JSON_MAX_LENGTH = 60;
  const MAP_WIDTH = 1200;
  const MAP_HEIGHT = 720;

  /**
   * Parameters kept for the session, like the classic tab definition.
   * Set `digEventSpots` to true in the console to show hidden nodes and routes.
   */
  const memory = {
    world: 0,
    map: 1,
    zoom: 55,
    isShowEdges: true,
    isShowEnemies: false,
    isShowArrows: true,
    isShowEdgeIds: true,
    isShowRedBg: true,
    isShowMarkers: true,
    digEventSpots: false,
    mapInfoMetaUrl: "",
  };
  KC3Strategy2.mapmarkersState = memory;

  /**
   * api_color_no to common image texture, see `SpotPointImage.prototype._getTexture`
   * @param {number} colorNo
   * @returns {string} texture name
   */
  const getTextureByColorNo = (colorNo) => {
    switch (colorNo) {
      // -99 undefined in `_getTexture`, used by land base at `AirBaseLayer.prototype.create`
      case -99: return "map_main_19";
      // -100 undefined either, used by landing flag at `LandingFlag.prototype._getTexture_no`
      case -100: return "map_main_45";
      // -1 indicates uncommon icon nodes like night battle, air raid, rsc finish line, etc
      case -1:
      // 0 undefined in `_getTexture`, just treat it as -1 default white dot
      case 0: return "map_main_67";
      case 1: return "map_main_60";
      case 2:
      case 6: return "map_main_63";
      case 3: return "map_main_65";
      case 4: return "map_main_66";
      case 5: return "map_main_53";
      case 7: return "map_main_50";
      case 8: return "map_main_52";
      case 9: return "map_main_64";
      case 10: return "map_main_46";
      case 11: return "map_main_68";
      case 12: return "map_main_69";
      case 13: return "map_main_17";
      // -2 indicates boss node red dot before actually entering map
      case -2: return "map_main_62";
      // -3 indicates extra start point before actually entering map
      case -3: return "map_main_58";
      // -4 indicates extra start point too, slightly smaller
      case -4: return "map_main_59";
      case 14: return "map_main_60";
      case 15: return "map_main_18";
    }
  };

  /**
   * JSON stringify that keeps short arrays and objects on one line.
   * @param {Object} obj
   * @param {Object} [options] - `indent`, `margins`, `maxLength`
   * @returns {string}
   */
  const compactStringify = (obj, options = {}) => {
    const get = (options, name, defaultValue) => (
      name in options ? options[name] : defaultValue
    );
    const indent = JSON.stringify([1], null, get(options, "indent", "\t")).slice(2, -3);
    const addMargin = get(options, "margins", false);
    const maxLength = (indent === "" ? Infinity : get(options, "maxLength", 80));
    const stringOrChar = /("(?:[^\\"]|\\.)*")|[:,\][}{]/g;
    const prettify = (string, addMargin) => {
      const m = addMargin ? " " : "";
      const tokens = {
        "{": "{" + m,
        "[": "[" + m,
        "}": m + "}",
        "]": m + "]",
        ",": ", ",
        ":": ": ",
      };
      return string.replace(stringOrChar, (match, string) => (string ? match : tokens[match]));
    };
    const stringify = (obj, currentIndent, reserved) => {
      const string = JSON.stringify(obj);
      if (string === undefined) { return string; }
      const length = maxLength - currentIndent.length - reserved;
      if (string.length <= length) {
        const prettified = prettify(string, addMargin);
        if (prettified.length <= length) {
          return prettified;
        }
      }
      if (typeof obj === "object" && obj !== null) {
        const nextIndent = currentIndent + indent;
        const items = [];
        let delimiters;
        const comma = (array, index) => (index === array.length - 1 ? 0 : 1);
        if (Array.isArray(obj)) {
          for (let index = 0; index < obj.length; index++) {
            items.push(stringify(obj[index], nextIndent, comma(obj, index)) || "null");
          }
          delimiters = "[]";
        } else {
          Object.keys(obj).forEach((key, index, array) => {
            const keyPart = JSON.stringify(key) + ": ";
            const value = stringify(obj[key], nextIndent, keyPart.length + comma(array, index));
            if (value !== undefined) {
              items.push(keyPart + value);
            }
          });
          delimiters = "{}";
        }
        if (items.length > 0) {
          return [
            delimiters[0],
            indent + items.join(",\n" + nextIndent),
            delimiters[1],
          ].join("\n" + currentIndent);
        }
      }
      return string;
    };
    return stringify(obj, "", 0);
  };

  KC3Strategy2.components.Mapmarkers = KC3Strategy2.loadComponent(
    "components/mapmarkers/mapmarkers.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
      },
      data: () => ({
        worldInput: memory.world,
        mapInput: memory.map,
        zoomInput: memory.zoom,
        showMarkers: memory.isShowMarkers,
        showEdges: memory.isShowEdges,
        showEdgeIds: memory.isShowEdgeIds,
        showArrows: memory.isShowArrows,
        showRedBg: memory.isShowRedBg,
        showEnemies: memory.isShowEnemies,
        mapUrl: memory.mapInfoMetaUrl,
        mapUrlError: false,
        isLoading: false,
        overlaysVisible: true,
        markersJson: "",
        markersError: false,
        letters: [],
        icons: [],
        dragging: null,
      }),
      computed: {
        scale() {
          return this.zoomInput / 100;
        },
      },
      mounted() {
        this.gameServer = PlayerManager.hq.getServer();
        if (window.PIXI) {
          // Do not reload pixi.js again
          this.initPixiApp();
          // Render map at once if already specified
          if (memory.mapInfoMetaUrl) this.loadMapAssets();
        } else {
          $.ajax({ url: PIXI_JS_URL, dataType: "script", cache: true }).done(() => {
            if (this.destroyed) return;
            PIXI.utils.skipHello();
            this.initPixiApp();
          });
        }
      },
      beforeUnmount() {
        this.destroyed = true;
        if (this.pixiApp) this.pixiApp.destroy(true, { children: true });
      },
      methods: {
        initPixiApp() {
          this.pixiApp = new PIXI.Application({
            width: MAP_WIDTH, height: MAP_HEIGHT,
            transparent: true,
            forceCanvas: true,
          });
          this.pixiApp.view.style.width = "100%";
          this.$refs.mapContainer.appendChild(this.pixiApp.view);
        },

        // #region PARAMS

        /** Puts the remembered parameters back into the inputs. */
        updateParams() {
          this.worldInput = memory.world;
          this.mapInput = memory.map;
          this.zoomInput = memory.zoom;
          this.showEdges = memory.isShowEdges;
          this.showEdgeIds = memory.isShowEdgeIds;
          this.showArrows = memory.isShowArrows;
          this.showEnemies = memory.isShowEnemies;
          this.showRedBg = memory.isShowRedBg;
          this.showMarkers = memory.isShowMarkers;
          this.mapUrl = memory.mapInfoMetaUrl;
        },
        changeWorld() {
          memory.world = Math.max(1, Number(this.worldInput));
          this.loadMapAssets();
        },
        changeMap() {
          memory.map = Math.max(1, Number(this.mapInput));
          this.loadMapAssets();
        },
        changeZoom() {
          memory.zoom = Number(this.zoomInput);
        },
        changeShowMarkers() {
          memory.isShowMarkers = this.showMarkers;
        },

        // #endregion

        // #region MAP RENDERING

        /**
         * see `TaskCreateMap.prototype._getPath`
         * @returns {string} URL of a map resource file
         */
        getMapRscUrl(world, map, file) {
          const worldStr = String(world).pad(3, "0");
          const mapStr = String(map).pad(2, "0");
          return `${this.gameServer.urlPrefix}/kcs2/resources/map/${worldStr}/${mapStr}_${file}`;
        },
        loadMapAssets() {
          if (this.isLoading || !this.pixiApp) {
            this.updateParams();
            return;
          }
          const world = memory.world, map = memory.map;
          this.isLoading = true;
          memory.isShowEdges = this.showEdges;
          memory.isShowEdgeIds = this.showEdgeIds;
          memory.isShowArrows = this.showArrows;
          memory.isShowEnemies = this.showEnemies;
          memory.isShowRedBg = this.showRedBg;
          const mapImgMetaUrl = this.getMapRscUrl(world, map, "image.json");
          memory.mapInfoMetaUrl = this.getMapRscUrl(world, map, "info.json");
          this.updateParams();
          const textStyle = (stroke) => new PIXI.TextStyle({
            fontFamily: "Arial",
            fontSize: 13,
            fill: "white",
            stroke: stroke,
            strokeThickness: 2,
            dropShadow: true,
            dropShadowColor: "#111111",
            dropShadowDistance: 2,
          });
          this.pixiTextStyleOdd = this.pixiTextStyleOdd || textStyle("#ff3300");
          this.pixiTextStyleEven = this.pixiTextStyleEven || textStyle("#aaaa00");
          const mapKey = `${String(world).pad(3, "0")}${String(map).pad(2, "0")}`;
          const texturePrefix = `map${mapKey}_`;
          const stage = this.pixiApp.stage;
          const fromFrame = (name) => PIXI.Texture.fromFrame(name);
          const addSprite = (textureName, x, y, container = stage, centered = false) => {
            const sprite = new PIXI.Sprite(fromFrame(textureName));
            if (centered) sprite.anchor.set(0.5, 0.5);
            sprite.position.set(x, y);
            container.addChild(sprite);
            return sprite;
          };
          // Clean up rendered old containers
          const clearStage = (destroyChildren = true) => {
            for (let i = stage.children.length - 1; i >= 0; i--) {
              const child = stage.children[i];
              if (destroyChildren && typeof child.destroy === "function") child.destroy();
              stage.removeChild(child);
            }
          };
          const stopLoading = () => {
            this.isLoading = false;
          };
          // Render map based on `this.mapInfoMeta`
          const renderMapStage = () => {
            if (this.destroyed) return;
            const info = this.mapInfoMeta;
            clearStage();
            const bgContainer = new PIXI.Container();
            for (const bg of info.bg) {
              const textureName = typeof bg === "string" ? bg : bg.img ? bg.img : false;
              if (textureName === false) {
                console.debug("Unknown BG texture:", bg);
                continue;
              }
              if (!memory.isShowRedBg && bg.name === "red") {
                continue;
              }
              addSprite(`${texturePrefix}${textureName}`, 0, 0, bgContainer);
            }
            stage.addChild(bgContainer);
            if (memory.isShowEdges && info.spots) {
              this.renderEdges(info, texturePrefix, addSprite);
            }
            // Show Land base 'AB' icon if exists
            if (info.airbase) {
              addSprite(getTextureByColorNo(-99), info.airbase.x, info.airbase.y, stage, true);
            }
            // Show possibly multiple 'AB' icons for event maps
            if (Array.isArray(info.airbases)) {
              info.airbases.forEach((elm) => {
                addSprite(getTextureByColorNo(-99), elm.point.x, elm.point.y, stage, true);
              });
            }
            if (memory.isShowEnemies && info.enemies) {
              for (const enemy of info.enemies) {
                addSprite(`${texturePrefix}${enemy.img}`, enemy.x, enemy.y);
              }
            }
            this.addMarkers();
            this.overlaysVisible = true;
            stopLoading();
          };
          const loader = new PIXI.loaders.Loader();
          // Register error handler
          loader.onError.add((error) => {
            this.mapUrlError = true;
            console.debug(error);
            stopLoading();
          });
          loader.add(mapImgMetaUrl)
            .add(`${this.gameServer.urlPrefix}/kcs2/img/map/map_main.json`)
            .load(() => {
              if (this.destroyed) return;
              if (!this.isLoading) {
                clearStage();
                this.overlaysVisible = false;
                return;
              }
              this.mapUrlError = false;
              $.getJSON(memory.mapInfoMetaUrl, (info) => {
                if (this.destroyed) return;
                this.mapInfoMeta = info;
                const initSpotCnt = info.spots.length;
                let currentSpotCnt = initSpotCnt, addedSpotCnt = 0;
                const knownTotalSpotCnt = Object.size(KC3Master.mapCell(world, map));
                info.initSpotCnt = initSpotCnt;
                info.knownTotalSpotCnt = knownTotalSpotCnt;
                info.totalSpotCnt = currentSpotCnt;
                // Confirmed condition if nodes amount at first not reach expected one
                if ((memory.digEventSpots || knownTotalSpotCnt > currentSpotCnt) && memory.isShowEdges) {
                  // Additional info (hidden nodes), see `TaskCreateMap.prototype._loadAddingInfo`
                  const loadAdditonalInfo = () => {
                    const additionalUrl = this.getMapRscUrl(world, map, `info${currentSpotCnt}.json`);
                    $.getJSON(additionalUrl, (addingInfo) => {
                      if (addingInfo.bg) info.bg.push(...addingInfo.bg);
                      if (addingInfo.spots) info.spots.push(...addingInfo.spots);
                      [
                        "enemies",
                        "airraids",
                        "labels",
                        "airbases",
                      ].forEach((key) => {
                        if (addingInfo[key]) {
                          info[key] = info[key] || [];
                          info[key].push(...addingInfo[key]);
                        }
                      });
                      const foundSpotCnt = (addingInfo.spots || []).length;
                      addedSpotCnt += foundSpotCnt;
                      console.debug("Found additional spots", foundSpotCnt,
                        "merged to previous", currentSpotCnt,
                        info);
                      loader.add(this.getMapRscUrl(world, map, `image${currentSpotCnt}.json`));
                      currentSpotCnt += foundSpotCnt;
                      info.totalSpotCnt = currentSpotCnt;
                      if (memory.digEventSpots || !knownTotalSpotCnt || currentSpotCnt < knownTotalSpotCnt) {
                        loadAdditonalInfo();
                      } else if (currentSpotCnt >= knownTotalSpotCnt) {
                        console.debug(`Found ${currentSpotCnt} /${knownTotalSpotCnt} spots totally`);
                        loader.load(() => { renderMapStage(); });
                      }
                    }).fail(() => {
                      console.debug("No more additional spot found");
                      if (knownTotalSpotCnt > currentSpotCnt + addedSpotCnt) {
                        console.debug(`Expected spots amount ${knownTotalSpotCnt} not met by ${initSpotCnt} + additional ${addedSpotCnt}, more hidden nodes existed?`);
                      }
                      if (currentSpotCnt > initSpotCnt) {
                        console.debug(`Found ${currentSpotCnt} /${knownTotalSpotCnt} spots totally`);
                        loader.load(() => { renderMapStage(); });
                      } else {
                        renderMapStage();
                      }
                    });
                  };
                  loadAdditonalInfo();
                } else {
                  renderMapStage();
                }
              }).fail(stopLoading);
            });
        },
        /**
         * Draws edge lines, arrows, edge numbers, labels and node spots.
         * @param {Object} info - the map info meta
         * @param {string} texturePrefix
         * @param {Function} addSprite
         */
        renderEdges(info, texturePrefix, addSprite) {
          const world = memory.world, map = memory.map;
          const stage = this.pixiApp.stage;
          const edges = {};
          const edgesContainer = new PIXI.Container();
          const labelsContainer = new PIXI.Container();
          let isAddingRouteStart = false;
          // Fill edge numbers of lines, colored nodes, etc
          for (const spot of info.spots) {
            const spotCoord = [spot.x, spot.y].join(",");
            edges[spotCoord] = edges[spotCoord] || [];
            edges[spotCoord].push(spot);
            const edge = spot.no;
            // Check if there is unknown spot element
            if (edge && !spot.route && !spot.line) {
              if (isAddingRouteStart || [-3, 8].includes(spot.color)) {
                // Will draw additional start point later by node color -3
                /*
                const frame = this.pixi.Texture.fromFrame(getTextureByColorNo(-3));
                const sprite = new this.pixi.Sprite(frame);
                sprite.position.set(spot.x - sprite.width / 2, spot.y - sprite.height / 2);
                stage.addChild(sprite);
                */
              } else if (KC3Meta.isEventWorld(world)) {
                // Except adding a hidden start point, no line no route spot found (nothing to be drawn) since Fall 2020 E-3
                // btw an orphan boss node (not linked with any other node) has existed since Rainy 2020 E-3
                // an orphan finish line node (color 8) visible from phase 1, linked in later phases, since Summer 2021 E-3
                console.debug("Unknown invisible spot:", spot, info.spots);
                spot.unknown = true;
              }
            }
            if (!spot.line) continue;
            const isAddingRoute = !!spot.route || spot.no >= info.initSpotCnt;
            isAddingRouteStart = isAddingRouteStart || isAddingRoute;
            const textureName = spot.line.img || (spot.route && spot.route.img) || "route_" + edge;
            const sprite = new PIXI.Sprite(PIXI.Texture.fromFrame(`${texturePrefix}${textureName}`));
            sprite.position.set(spot.x + spot.line.x, spot.y + spot.line.y);
            // Fill lines of additional routes
            if (isAddingRoute) stage.addChild(sprite);
            const bounds = sprite.getBounds();
            const fromSpot = { x: bounds.x + bounds.width, y: bounds.y + bounds.height };
            if (spot.line.x < 0) fromSpot.x += spot.line.x;
            if (spot.line.y < 0) fromSpot.y += spot.line.y;
            const angle = Math.atan2(spot.y - fromSpot.y, spot.x - fromSpot.x);
            // Show Landing flag icon beside transport point if any
            if (spot.landing) {
              const flagInfo = spot.landing;
              const flagFrame = PIXI.Texture.fromFrame(getTextureByColorNo(-100));
              addSprite(getTextureByColorNo(-100), spot.x + flagInfo.x, spot.y + flagInfo.y - flagFrame.height);
            }
            // Draw an arrow to indicate the edge direction
            if (memory.isShowArrows) {
              const grp = new PIXI.Graphics();
              grp.setTransform(
                spot.x + (fromSpot.x - spot.x) / 5,
                spot.y + (fromSpot.y - spot.y) / 5,
                1, 1, angle);
              const arrowHeight = 18, arrowColor = 0xcdcde9;
              grp.lineStyle(2, arrowColor, 1);
              grp.moveTo(0, 0);
              grp.beginFill(arrowColor);
              grp.lineTo(-arrowHeight, -arrowHeight / 1.5);
              grp.lineTo(-arrowHeight / 1.4, 0);
              grp.lineTo(-arrowHeight, +arrowHeight / 1.5);
              grp.lineTo(0, 0);
              grp.endFill();
              stage.addChild(grp);
            }
            // Show edge numbers
            if (memory.isShowEdgeIds) {
              const edgeText = new PIXI.Text(edge,
                edge % 2 ? this.pixiTextStyleEven : this.pixiTextStyleOdd);
              edgeText.anchor.set(0.5, 0.5);
              const ratew = bounds.width >= bounds.height ? 2.5 : 2;
              const rateh = bounds.width >= bounds.height ? 2 : 2.5;
              edgeText.position.set(bounds.x + bounds.width / ratew, bounds.y + bounds.height / rateh);
              edgesContainer.addChild(edgeText);
            }
          }
          // Fill labels of additional nodes
          if (Array.isArray(info.labels)) {
            for (const label of info.labels) {
              addSprite(`${texturePrefix}${label.img}`, label.x, label.y, labelsContainer);
            }
          }
          // Fill node spot colors/icons if master mapcell data ready or additional route
          for (const edgeKey of Object.keys(edges)) {
            const node = edges[edgeKey][0];
            node.color = KC3Master.mapCell(world, map, node.no).api_color_no || node.color;
            // Replace -1 with air raid icon 10 if indicated by airraids definition
            if (node.color === -1 && Array.isArray(info.airraids)
              && info.airraids.map((ar) => ar.no).includes(node.no)) {
              node.color = 10;
            }
            // Show blue dot for branching node by default if any
            if ((!node.color || node.color === -1) && node.branch) {
              node.color = 1;
            }
            // Show green dot for landing node by default if any
            if ((!node.color || node.color === -1) && node.landing) {
              node.color = 2;
            }
            if (node.no && (node.color || node.route || node.line)
              // To keep red dot for both initial (undefined) and added (-2) boss node
              && (node.color || node.no >= info.initSpotCnt)) {
              let offsetX = 0, offsetY = 0;
              if (node.color === 5) offsetY = -5;
              if (node.offsets && node.offsets[node.color]) {
                offsetX = node.offsets[node.color].x;
                offsetY = node.offsets[node.color].y;
              }
              addSprite(getTextureByColorNo(node.color || 0), node.x + offsetX, node.y + offsetY, stage, true);
              // Mark unknown node with yellow box
              if (node.unknown) {
                const grp = new PIXI.Graphics();
                grp.lineStyle(2, 0xffff00, 1);
                grp.drawRect(node.x, node.y, 20, 20);
                stage.addChild(grp);
              }
            }
          }
          stage.addChild(edgesContainer);
          stage.addChild(labelsContainer);
        },

        // #endregion

        // #region MARKERS

        /** @returns {Object} `values` under the key of the current map */
        buildMapNodesObj(values) {
          return { [`World ${memory.world}-${memory.map}`]: values };
        },
        /** @returns {string} the markers JSON text */
        stringifyMapNodes(mapNodes) {
          return compactStringify(this.buildMapNodesObj(mapNodes), { maxLength: JSON_MAX_LENGTH });
        },
        /** Builds the JSON text from the markers on the map. */
        collectMarkers() {
          const mapNodes = {};
          this.letters.forEach((letter) => {
            mapNodes.letters = mapNodes.letters || {};
            mapNodes.letters[letter.name] = [letter.left, letter.top];
          });
          this.icons.forEach((icon) => {
            mapNodes.markers = mapNodes.markers || [];
            mapNodes.markers.push({
              "img": icon.img,
              "pos": [icon.left, icon.top],
              "size": [icon.width, icon.height],
            });
          });
          this.markersJson = this.stringifyMapNodes(mapNodes);
        },
        /** Shows the markers of `mapNodes` on the map and as JSON text. */
        addMarkers(mapNodes = KC3Meta.nodes(memory.world, memory.map)) {
          this.markersJson = this.stringifyMapNodes(mapNodes);
          this.letters = Object.entries(mapNodes.letters || {}).map(([name, pos]) => ({
            name: name,
            left: pos[0],
            top: pos[1],
          }));
          this.icons = (mapNodes.markers || []).map((obj) => ({
            img: obj.img,
            left: obj.pos[0],
            top: obj.pos[1],
            width: obj.size[0],
            height: obj.size[1],
          }));
        },
        /**
         * Parses the JSON text, then shows its markers.
         * @param {Function} [addElementCallback] - changes the map nodes before they show
         */
        updateMarkersAreaJson(addElementCallback) {
          try {
            const obj = JSON.parse(this.markersJson);
            const mapNodes = obj[`World ${memory.world}-${memory.map}`];
            if (typeof addElementCallback === "function") {
              addElementCallback(mapNodes);
            }
            this.addMarkers(mapNodes);
          } catch (error) {
            this.markersError = true;
            console.debug("Marker JSON parsing", error);
          }
        },
        changeMarkersJson() {
          this.markersError = false;
          this.updateMarkersAreaJson();
        },
        addLetter() {
          this.updateMarkersAreaJson((mapNodes) => {
            if (!mapNodes.letters) mapNodes.letters = {};
            const existed = Object.keys(mapNodes.letters);
            const existedAmount = existed.length;
            const lastCharCode = (existed.slice(-1)[0] || "@").charCodeAt(0) || 0;
            const nextLetter = lastCharCode.inside(64, 89)
              ? String.fromCharCode(lastCharCode + 1)
              : "Z{0}".format(existedAmount + 1);
            mapNodes.letters[nextLetter] = [60, 40 + existedAmount * 24];
          });
        },
        addIcon() {
          this.updateMarkersAreaJson((mapNodes) => {
            if (!mapNodes.markers) mapNodes.markers = [];
            mapNodes.markers.push({
              "img": "client/fuel.png",
              "pos": [160, 40 + mapNodes.markers.length * 30],
              "size": [27, 27],
            });
          });
        },
        /** @returns {Object} font size style for letters longer than 1 char */
        letterStyle(letter) {
          return {
            left: `${letter.left}px`,
            top: `${letter.top}px`,
            fontSize: letter.name.length > 1 ? `${34 - 6 * letter.name.length}px` : null,
          };
        },

        // #endregion

        // #region DRAGGING

        dragStart(event, item) {
          // only LMB accepted
          if (event.button !== 0) return;
          this.dragging = {
            item: item,
            width: event.currentTarget.offsetWidth,
            height: event.currentTarget.offsetHeight,
          };
          event.preventDefault();
        },
        dragMove(event) {
          if (!this.dragging) return;
          const rect = this.$refs.overlays.getBoundingClientRect();
          const { item, width, height } = this.dragging;
          item.left = Math.floor((event.clientX - rect.left) / this.scale) - Math.floor(width / 2);
          item.top = Math.floor((event.clientY - rect.top) / this.scale) - Math.floor(height / 2);
        },
        dragEnd(event) {
          if (this.dragging) this.collectMarkers();
          this.dragging = null;
          event.preventDefault();
        },
        /** Removes the dragged marker when the pointer leaves the map. */
        dragLeave(event) {
          if (this.dragging) {
            const item = this.dragging.item;
            this.letters = this.letters.filter((letter) => letter !== item);
            this.icons = this.icons.filter((icon) => icon !== item);
            this.collectMarkers();
          }
          this.dragging = null;
          event.preventDefault();
        },

        // #endregion
      },
    }
  );
})();
