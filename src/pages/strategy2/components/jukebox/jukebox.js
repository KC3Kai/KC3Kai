(() => {
  "use strict";
  /* global KC3Strategy2, KC3Master, KC3Meta, PlayerManager */

  const Constants = KC3Strategy2.jukeboxConstants;

  KC3Strategy2.components.Jukebox = KC3Strategy2.loadComponent(
    "components/jukebox/jukebox.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
      },
      data() {
        return {
          type: Constants.DEFAULT_TYPE,
          volume: 1,
          activeIndex: -1,
          playing: {},
          ready: false,
        };
      },
      computed: {
        listClass() {
          return {
            list: this.type !== "battle",
            map: this.type === "map",
          };
        },
        /** Tracks of the current type, with `id`, `bgmType`, `label` and `name`. */
        tracks() {
          if (!this.ready) {
            return [];
          }
          switch (this.type) {
            case "port":
              return this.toTracks(Object.values(this.portBgms), "port");
            case "map":
              return this.toTracks(this.mapBgms(), "battle");
            default:
              return this.toTracks(this.battleBgms(), "battle");
          }
        },
      },
      created() {
        this.types = Constants.TYPES;
        this.portBgms = {};
        this.mapBgmData = {};
        this.maxBattleId = Constants.MAX_BATTLE_ID;
        this.cancelLoad = null;
        this.loadConfig();
      },
      mounted() {
        this.cancelLoad = KC3Strategy2.utils.afterPaint(() => {
          this.gameServer = PlayerManager.hq.getServer();
          this.portBgms = KC3Master._raw.bgm || {};
          this.mapBgmData = KC3Master._raw.mapbgm || {};
          this.detectMaxBattleBgmId();
          this.ready = true;
        });
      },
      beforeUnmount() {
        if (this.cancelLoad) {
          this.cancelLoad();
        }
        // Music plays only on this page
        this.$refs.audio.pause();
      },
      methods: {
        // #region DATA

        detectMaxBattleBgmId() {
          const mapBgmIds = [];
          Object.values(this.mapBgmData).forEach((o) => {
            mapBgmIds.push(o.api_moving_bgm);
            mapBgmIds.push(...o.api_map_bgm);
            mapBgmIds.push(...o.api_boss_bgm);
          });
          const prev = this.maxBattleId;
          // A missing id (old master data) would make the max NaN and empty the list
          this.maxBattleId = Math.max(this.maxBattleId, ...mapBgmIds.filter(Number.isFinite));
          if (prev !== this.maxBattleId) {
            console.debug("Previous maxBattleId", prev);
          }
          console.debug("Current maxBattleId", this.maxBattleId);
          // Checks if missing ID implemented someday by the way
          Constants.MISSING_BATTLE_IDS.forEach((id) => {
            if (mapBgmIds.includes(id)) {
              console.log("Missing battle BGM ID detected", id);
            }
          });
        },

        battleBgms() {
          return Array.numbers(1, this.maxBattleId)
            .filter((id) => !Constants.MISSING_BATTLE_IDS.includes(id))
            .sort((a, b) => b - a)
            .map((id) => ({ api_id: id }));
        },

        mapBgms() {
          const bgms = [];
          Object.values(this.mapBgmData).forEach((bgm) => {
            const world = bgm.api_maparea_id;
            const map = bgm.api_no;
            const mapName = [
              KC3Meta.isEventWorld(world) ? world + "-" : "",
              KC3Meta.mapToDesc(world, map),
            ].join("");
            Constants.MAP_SCENES.forEach((scene) => {
              bgms.push({ api_id: scene.id(bgm), api_name: `${mapName} ${scene.name}` });
            });
          });
          return bgms;
        },

        /**
         * @param {Array} bgms - list of bgm, with `api_id` and `api_name`.
         * @param {string} bgmType - type name of bgm path, acceptable: `port`, `battle` and `fanfare`.
         */
        toTracks(bgms, bgmType) {
          return bgms.map((bgm) => ({
            id: bgm.api_id,
            bgmType,
            label: "#" + String(bgm.api_id).pad(3, "0"),
            name: bgm.api_name || "",
          }));
        },

        // #endregion

        // #region SETTINGS

        loadConfig() {
          const config = localStorage.getObject(Constants.SETTINGS_KEY);
          if (config) {
            this.type = config.type || Constants.DEFAULT_TYPE;
            this.volume = Number(config.volume) || 1;
          } else {
            this.saveConfig();
          }
        },

        saveConfig() {
          localStorage.setObject(Constants.SETTINGS_KEY, {
            type: this.type,
            volume: this.volume,
          });
        },

        saveVolume() {
          this.volume = this.$refs.audio.volume;
          this.saveConfig();
        },

        // #endregion

        // #region PLAYER

        selectType(type) {
          this.type = type;
          this.activeIndex = -1;
          this.saveConfig();
        },

        play(track, index) {
          const audio = this.$refs.audio;
          audio.volume = this.volume;
          audio.src = `${this.gameServer.urlPrefix}/kcs2/resources${KC3Master.bgm_file(track.id, track.bgmType)}`;
          audio.play();
          this.activeIndex = index;
          this.playing = {
            type: track.bgmType,
            label: track.label,
            name: track.name,
          };
        },

        // #endregion
      },
    }
  );
})();
