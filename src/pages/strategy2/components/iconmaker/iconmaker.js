(() => {
  "use strict";
  /* global KC3Strategy2 */

  const ICON_SIZE = 70;
  const CROPPIE_OPTIONS = {
    boundary: { width: ICON_SIZE * 4, height: ICON_SIZE * 4 },
    viewport: { width: ICON_SIZE, height: ICON_SIZE, type: "circle" },
    showZoomer: false,
  };
  const BG_COLORS = [
    "#0070cc",
    "#8e0000",
  ];

  /** Parameters kept for the session, like the classic tab definition; the image URL is not. */
  const memory = {
    shipId: 0,
    isDamaged: false,
    seasonalIdx: 0,
    isAbyssal: false,
    isOfficial: false,
    pointX: 0,
    pointY: 0,
    scale: 0.5,
  };

  KC3Strategy2.components.Iconmaker = KC3Strategy2.loadComponent(
    "components/iconmaker/iconmaker.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
      },
      data: () => ({
        // form inputs
        shipIdInput: memory.shipId || "",
        damagedInput: memory.isDamaged,
        seasonalInput: memory.seasonalIdx || "",
        abyssalInput: memory.isAbyssal,
        officialInput: memory.isOfficial,
        urlInput: "",
        leftInput: memory.pointX,
        topInput: memory.pointY,
        zoomInput: memory.scale * 100,
        cropInfo: "{}",
        isLoading: false,
        urlError: false,
        cropped: [],
        // Stays shown after the first icon, like the classic tab
        croppedVisible: false,
        previewSrc: "",
      }),
      mounted() {
        this.state = Object.assign({}, memory, { imgUrl: "" });
        this.gameServer = PlayerManager.hq.getServer();
        this.croppie = $(this.$refs.crop).croppie(CROPPIE_OPTIONS);
        $(this.$refs.crop).on("update.croppie", (event, data) => {
          this.cropInfo = JSON.stringify(data);
          [this.state.pointX, this.state.pointY] = data.points.map((v) => Number(v));
          this.state.scale = data.zoom;
          this.leftInput = this.state.pointX;
          this.topInput = this.state.pointY;
          // 2 decimals for zoom percentage value since croppie precision 5
          this.zoomInput = Number((this.state.scale * 100).toFixed(2));
          this.remember();
        });
      },
      beforeUnmount() {
        $(this.$refs.crop).off("update.croppie").croppie("destroy");
      },
      methods: {
        remember() {
          Object.keys(memory).forEach((key) => {
            memory[key] = this.state[key];
          });
        },

        // #region IMAGE

        /** Ship parameters changed: build the image URL and load it. */
        changeShip() {
          if (this.isLoading) {
            this.shipIdInput = this.state.shipId || "";
            this.damagedInput = this.state.isDamaged;
            this.seasonalInput = this.state.seasonalIdx || "";
            return;
          }
          const state = this.state;
          const newShipId = Number(this.shipIdInput);
          const damaged = !!this.damagedInput;
          const newSeasonal = Number(this.seasonalInput) || 0;
          const officialLink = !!this.officialInput;
          const isNewImage = newShipId !== state.shipId
            || damaged !== state.isDamaged
            || newSeasonal !== state.seasonalIdx
            || officialLink !== state.isOfficial;
          if (!newShipId || !isNewImage) return;
          state.shipId = newShipId;
          state.isDamaged = damaged;
          state.seasonalIdx = newSeasonal;
          state.isOfficial = officialLink;
          let dbShip = WhoCallsTheFleetDb.db[`s${state.shipId}`] || {};
          if (dbShip.illust_same_as_prev) {
            dbShip = WhoCallsTheFleetDb.db[`s${dbShip.remodel.prev}`] || {};
          }
          const illustId = state.seasonalIdx > 0 ? (dbShip.illust_extra || [])[state.seasonalIdx - 1] : dbShip.id || state.shipId;
          const imgNo = 8 + (1 & state.isDamaged);
          const baseUrl = [
            "http://fleet.diablohu.com/!/pics-ships/",
            "http://fleet.diablohu.com/!/pics-ships-extra/",
            `${this.gameServer.urlPrefix}/kcs2/resources`,
          ][state.isOfficial ? 2 : 1 & (state.seasonalIdx > 0)];
          state.imgUrl = state.isOfficial
            ? baseUrl + KC3Master.png_file(state.shipId, "full", "ship", state.isDamaged)
            : `${baseUrl}${illustId}/${imgNo}.png`;
          this.remember();
          this.bindNewImage(isNewImage);
        },
        changeAbyssal() {
          this.state.isAbyssal = !!this.abyssalInput;
          this.remember();
        },
        changeUrl() {
          if (this.isLoading) {
            this.urlInput = this.state.imgUrl;
            return;
          }
          if (this.urlInput && this.urlInput !== this.state.imgUrl) {
            this.state.imgUrl = this.urlInput;
            this.bindNewImage(false);
          }
        },
        changePoint(axis) {
          const input = Number(axis === "pointX" ? this.leftInput : this.topInput) || 0;
          if (input !== this.state[axis]) {
            this.state[axis] = input;
            this.bindNewImage(false);
          }
        },
        changeZoom() {
          const newScale = Math.fixed((Number(this.zoomInput) || 100) / 100);
          if (newScale !== this.state.scale) {
            this.state.scale = newScale;
            this.croppie.croppie("setZoom", this.state.scale);
          }
        },
        /** Existed icon of the current ship, as a reference for cropping. */
        addExistedRef() {
          const state = this.state;
          const refId = state.isAbyssal ? state.shipId - 1000 : state.shipId;
          this.cropped.push({
            existed: true,
            src: `/assets/img/${state.isAbyssal ? "abyss" : "ships"}/${refId}${state.isDamaged ? "_d" : ""}.png`,
            title: refId,
          });
          this.croppedVisible = true;
        },
        bindNewImage(addExistedRef = true) {
          const state = this.state;
          this.isLoading = true;
          this.urlError = false;
          this.urlInput = state.imgUrl;
          this.croppie.croppie("destroy");
          this.croppie = $(this.$refs.crop).croppie(CROPPIE_OPTIONS);
          this.croppie.croppie("bind", {
            url: state.imgUrl,
            zoom: state.scale,
            points: [
              state.pointX,
              state.pointY,
              state.pointX + ICON_SIZE / state.scale,
              state.pointY + ICON_SIZE / state.scale,
            ],
          }).then(() => {
            $(this.$refs.crop).find(".cr-image").css("background", BG_COLORS[1 & state.isAbyssal]);
            this.isLoading = false;
            if (addExistedRef) this.addExistedRef();
          }).catch((error) => {
            this.isLoading = false;
            this.urlError = true;
            // for http get exception, `error` will be a event instance instead of Error instance
            console.debug("Image loading failed", error);
            if (addExistedRef && state.isAbyssal) this.addExistedRef();
          });
        },

        // #endregion

        // #region CROPPED ICONS

        getResult() {
          const state = this.state;
          this.croppie.croppie("result", {
            type: "canvas",
            format: "png",
            size: "viewport",
            circle: true,
            backgroundColor: BG_COLORS[1 & state.isAbyssal],
          }).then((resp) => {
            this.cropped.push({
              existed: false,
              src: resp,
              alt: `${state.shipId}${state.isDamaged ? "_d" : ""}.png`,
            });
            this.previewSrc = resp;
            this.croppedVisible = true;
          });
        },
        removeIcon(index) {
          this.cropped.splice(index, 1);
        },
        /** List completed seasonal icons. */
        listAll() {
          this.cropped = KC3Meta._seasonal.map((id) => ({
            existed: true,
            src: `/assets/img/shipseasonal/${id}${this.state.isDamaged ? "_d" : ""}.png`,
            title: id,
          }));
        },

        // #endregion
      },
    }
  );
})();
