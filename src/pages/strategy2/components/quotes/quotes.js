(() => {
  "use strict";
  /* global KC3Strategy2 */

  const REPO_LOC = "../../data/";
  const DEFAULT_SHIP_ID = 318;

  const buildShipName = (masterId, shipData) => "[{0}] {1}".format(masterId,
    shipData ? KC3Meta.shipName(shipData.api_name) : KC3Meta.shipNameById(masterId));

  const toQuoteHtmlLines = (quote, showDelayTime = true) => {
    if ($.type(quote) === "string") return quote;
    return Object.keys(quote)
      .map((k) => ((showDelayTime ? "({1}) " : "") + "{0}").format(quote[k], k))
      .join("</br>");
  };

  KC3Strategy2.components.Quotes = KC3Strategy2.loadComponent(
    "components/quotes/quotes.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
      },
      data: () => ({
        shipId: DEFAULT_SHIP_ID,
        showFriendLines: false,
        // Bumped when the non-reactive quotes are loaded again
        version: 0,
        ships: [],
        sourcesVisible: {},
        playingVoice: null,
        subtitlePlaying: null,
        voiceSrc: "",
        // Remounts the audio element when the same voice plays again
        playCount: 0,
        playTime: "",
        listHeight: null,
      }),
      computed: {
        shipName() {
          return buildShipName(this.shipId);
        },
        afterShipId() {
          return (KC3Master.ship(this.shipId) || {}).api_aftershipid || 0;
        },
        voices() {
          if (!this.version) return [];
          const masterId = this.shipId;
          const shipLines = this.clQuotes[masterId];
          const allVoiceNums = KC3Translation.getShipVoiceNums(masterId, true, true, this.showFriendLines);
          return allVoiceNums.map((voiceNum) => {
            let state;
            let src;
            if (shipLines && shipLines[voiceNum]) {
              src = shipLines[voiceNum];
              if (src && typeof src.tag === "number") {
                state = (src.tag === masterId) ? "direct" : "inherit";
              } else if (src && this.subtitleLang === "en" && src.tag === "en") {
                state = "direct";
              }
            } else {
              state = "missing";
            }
            let sourceText = "missing";
            if (src) {
              sourceText = typeof src.tag === "number"
                ? (state === "direct" ? "Available" : "From " + buildShipName(src.tag))
                : src.tag;
            }
            const voiceFile = KC3Meta.getFilenameByVoiceLine(masterId, voiceNum);
            const enQuote = ((this.enQuotes || {})[masterId] || {})[voiceNum];
            const jpQuote = ((this.jpQuotes || {})[masterId] || {})[voiceNum];
            const seasonalKeys = Object.keys(shipLines || {}).filter((k) => k.startsWith(voiceNum + "@"));
            return {
              num: voiceNum,
              state,
              label: "{0} [{1}]".format(KC3Translation.voiceNumToDesc(voiceNum), voiceNum),
              voiceFile,
              voiceLine: KC3Meta.getVoiceLineByFilename(masterId, voiceFile),
              sourceText,
              sourceShipId: sourceText.startsWith("From ") ? src.tag : 0,
              subtitle: state === "missing" ? "missing" : toQuoteHtmlLines(src.val),
              enSrc: enQuote ? toQuoteHtmlLines(enQuote, true) : "",
              jpSrc: jpQuote ? toQuoteHtmlLines(jpQuote, false) : "",
              seasonal: seasonalKeys.map((key) => "<b>[{0}]</b> {1}"
                .format(key.slice(key.indexOf("@") + 1), toQuoteHtmlLines(shipLines[key].val)) + "<br/>").join(""),
            };
          });
        },
      },
      mounted() {
        this.gameServer = PlayerManager.hq.getServer();
        this.shipId = Number(KC3Strategy2.utils.parseRoute().params.get("id")) || DEFAULT_SHIP_ID;
        // Try to auto fit the height of window
        const innerHeight = Math.max(480, window.innerHeight) - 60;
        if (innerHeight > 400) this.listHeight = innerHeight;
        this.cancelLoad = KC3Strategy2.utils.afterPaint(() => {
          ConfigManager.load();
          this.subtitleLang = ConfigManager.subtitle_lang || ConfigManager.language;
          this.enQuotes = this.subtitleLang !== "en"
            ? KC3Translation.getQuotes(REPO_LOC, false, "en", false, false) : [];
          this.jpQuotes = this.subtitleLang !== "jp"
            ? KC3Translation.getQuotes(REPO_LOC, false, "jp", false, false) : [];
          this.reloadQuotes();
          this.ships = this.buildShipList();
          // Scroll list top to selected ship
          this.$nextTick(() => this.scrollShipListTop());
        });
      },
      beforeUnmount() {
        this.cancelLoad();
        this.stopVoice();
      },
      methods: {

        // #region SHIP LIST

        /** Regular ships with their direct and inherited quote ratios. */
        buildShipList() {
          const allShips = KC3Master.all_ships();
          const quotes = KC3Translation.getQuotes(REPO_LOC, true, undefined, true);
          return Object.keys(allShips)
            .map((id) => parseInt(id, 10))
            .filter((id) => KC3Master.isRegularShip(id))
            .sort((a, b) => a - b)
            .map((masterId) => {
              const shipLines = quotes[masterId];
              const availableVoiceNums = KC3Translation.getShipVoiceNums(masterId);
              let directCount = 0;
              let inheritedCount = 0;
              if (shipLines) {
                availableVoiceNums.forEach((num) => {
                  const src = shipLines[num];
                  if (src && typeof src.tag === "number") {
                    if (src.tag === masterId) {
                      directCount += 1;
                    } else {
                      inheritedCount += 1;
                    }
                  } else if (src && this.subtitleLang === "en" && src.tag === "en") {
                    directCount += 1;
                  }
                });
              }
              const total = availableVoiceNums.length;
              return {
                id: masterId,
                icon: KC3Meta.shipIcon(masterId),
                name: buildShipName(masterId, allShips[masterId]),
                graph: KC3Master.graph(masterId).api_filename,
                directWidth: Math.floor(150 * directCount / total),
                inheritedWidth: Math.floor(150 * inheritedCount / total),
              };
            });
        },
        scrollShipListTop(shipId) {
          const shipList = this.$refs.shipList;
          const shipItem = shipList && shipList.querySelector(`.ship_entity[data-id="${shipId || this.shipId}"]`);
          shipList.scrollTop = shipItem ? shipItem.offsetTop - shipList.offsetTop : 0;
        },
        selectShip(shipId, scroll) {
          if (!shipId) return;
          if (scroll) this.scrollShipListTop(shipId);
          this.stopVoice();
          this.sourcesVisible = {};
          this.shipId = shipId;
          const url = new URL(window.location.href);
          url.search = "";
          url.hash = KC3Strategy2.utils.hashRoute("quotes", { id: shipId });
          window.history.replaceState(null, "", url.href);
        },
        openShip() {
          KC3Strategy2.utils.gotoPage("mstship", { id: this.shipId });
        },

        // #endregion

        // #region VOICES

        reloadQuotes() {
          KC3Meta.loadQuotes();
          this.clQuotes = KC3Translation.getQuotes(REPO_LOC, true, this.subtitleLang);
          this.version++;
        },
        toggleSources(voiceNum) {
          this.sourcesVisible[voiceNum] = !this.sourcesVisible[voiceNum];
        },
        playVoice(voice) {
          const currentGraph = KC3Master.graph(this.shipId).api_filename;
          console.debug("VOICE: shipId, voiceNum, voiceFile, voiceLine", this.shipId,
            voice.num, voice.voiceFile, voice.voiceLine);
          this.stopVoice();
          this.voiceSrc = `${this.gameServer.urlPrefix}/kcs/sound/kc${currentGraph}/${voice.voiceFile}.mp3`;
          this.playTime = "";
          this.playingVoice = voice.num;
          this.playCount++;
        },
        stopVoice() {
          (this.$refs.audio || []).forEach((audio) => audio.pause());
          this.playingVoice = null;
          this.subtitlePlaying = null;
        },
        onAudioEvent(event) {
          const audio = event.target;
          if (event.type === "loadedmetadata") {
            this.playTime = String(Math.round(audio.duration * 1000));
          } else if (event.type === "timeupdate") {
            this.playTime = "{0}/{1}".format(Math.round(audio.currentTime * 1000), Math.round(audio.duration * 1000));
          } else if (event.type === "play") {
            this.subtitlePlaying = this.playingVoice;
          } else if (event.type === "ended") {
            this.subtitlePlaying = null;
          }
        },

        // #endregion
      },
    }
  );
})();
