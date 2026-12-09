(() => {
  "use strict";
  /* global KC3Strategy2 */

  const LANGUAGES = [
    { id: "en", value: "en", label: "English", font: "" },
    { id: "jp", value: "ja", label: "日本語", font: "jp_fonts" },
    { id: "cn", value: "zh-CN", label: "简体中文", font: "scn_fonts" },
    { id: "tw", value: "zh-TW", label: "繁體中文", font: "tcn_fonts" },
  ];

  KC3Strategy2.components.Badge = KC3Strategy2.loadComponent(
    "components/badge/badge.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
      },
      data: () => ({
        fields: [],
        method: "shiplist",
        pictureBookStatus: [],
        languages: LANGUAGES,
        // Select language based on user preference
        lang: (LANGUAGES.find((lang) => lang.id === ({
          "en": "en",
          "jp": "jp",
          "scn": "cn",
          "tcn": "tw",
          "tcn-yue": "tw",
        })[ConfigManager.language]) || LANGUAGES[0]).value,
        postData: {},
      }),
      mounted() {
        this.cancelLoad = KC3Strategy2.utils.afterPaint(() => this.reload());
      },
      beforeUnmount() {
        this.cancelLoad();
      },
      methods: {
        reload() {
          PlayerManager.loadFleets();
          KC3ShipManager.load();
          const hq = PlayerManager.hq;
          this.fields = [
            { id: "name", label: "Admiral Name", value: hq.name },
            { id: "level", label: "Admiral Level", value: hq.level },
            { id: "server", label: "Server", value: hq.server },
            { id: "current_fleet", label: "Current Fleet", value: JSON.stringify(PlayerManager.fleets.map((f) => ({ id: f.fleetId, name: f.name, ships: f.ships }))) },
            { id: "k2", label: "Kai Ni Ships", value: "[dynamically generated]" },
            { id: "colle", label: "Ship Collection", value: JSON.stringify(Object.values(KC3ShipManager.list).map((ship) => ship.masterId)) },
            { id: "furniture", label: "Office Furniture", value: JSON.stringify(hq.furniture) },
          ].map((field) => Object.assign(field, { checked: true }));
          const pb = PictureBook.load();
          const locale = KC3Translation.getLocale();
          this.pictureBookStatus = pb.ship
            ? Object.keys(pb.ship).map((volume) => "Vol." + volume + ", " + (pb.ship[volume] && Array.isArray(pb.ship[volume].ids)
              ? "Last Update: " + new Date(pb.ship[volume].timestamp).format("fullDateTime", false, locale)
              : "missing"))
            : ["Data missing"];
        },
        checked(id) {
          return this.fields.some((field) => field.id === id && field.checked);
        },
        exportFromShipList() {
          KC3ShipManager.load();
          return { ships: Object.values(KC3ShipManager.list).map((ship) => ship.masterId) };
        },
        exportFromPictureBook() {
          const pb = PictureBook.load();
          return { ships: Object.values(pb.ship || {}).flatMap((volume) => volume.ids || []) };
        },
        exportFleetInfo() {
          PlayerManager.loadFleets();
          const allFleetInfo = [];
          for (let i = 0; i < 4; ++i) {
            const fleetInfo = [];
            const fleet = PlayerManager.fleets[i];
            for (let j = 0; j < 6; ++j) {
              if (fleet && fleet.ships[j] !== -1) {
                const ship = KC3ShipManager.get(fleet.ships[j]);
                fleetInfo.push({ lvl: ship.level, id: ship.masterId });
              } else {
                fleetInfo.push(null);
              }
            }
            allFleetInfo.push(fleetInfo);
          }
          return { fleet: allFleetInfo };
        },
        exportTtkInfo() {
          const hq = PlayerManager.hq;
          return {
            ttkLvl: hq.level,
            ttkName: hq.name,
            ttkServer: hq.server,
            furniture: hq.furniture,
          };
        },
        /** Posts the checked parts to TsunKit Fleet Roster in a new tab. */
        doExport() {
          const result = Object.assign(
            this.method === "picturebook" ? this.exportFromPictureBook() : this.exportFromShipList(),
            this.exportTtkInfo(),
            this.exportFleetInfo()
          );
          const resultPost = {};
          if (this.checked("name")) resultPost.ttkName = result.ttkName;
          if (this.checked("level")) resultPost.ttkLvl = result.ttkLvl;
          if (this.checked("server")) resultPost.ttkServer = result.ttkServer;
          if (this.checked("current_fleet")) resultPost.fleet = result.fleet;
          if (this.checked("k2") || this.checked("colle")) resultPost.ships = result.ships;
          if (this.checked("k2")) resultPost.k2Flag = "on";
          if (this.checked("colle")) resultPost.colleFlag = "on";
          if (this.checked("furniture")) resultPost.furniture = result.furniture;
          Object.keys(resultPost).forEach((key) => {
            const value = resultPost[key];
            resultPost[key] = typeof value === "object" ? JSON.stringify(value) : value;
          });
          this.postData = resultPost;
          // The hidden inputs render first, then the form is submitted
          this.$nextTick(() => this.$refs.submitForm.submit());
        },
      },
    }
  );
})();
