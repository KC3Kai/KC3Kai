(() => {
  "use strict";
  /* global KC3Strategy2, KC3Meta, KC3Master */

  /**
   * Map preview tooltip for normal maps: minimap, LBAS range map, and the eLoS
   * route branches. Copied from the classic map box preview.
   * Not a page child: `utils.renderHtml` mounts it on hover for the tooltip HTML.
   */
  KC3Strategy2.components.MapPreview = {
    templateUrl: "components/map-preview/map-preview.html",
    props: {
      world: { type: Number, required: true },
      map: { type: Number, required: true },
      maps: { type: Object, default: () => ({}) },
    },
    computed: {
      mapId() {
        return `${this.world}${this.map}`;
      },
      title() {
        const mapInfo = KC3Master.mapInfo(this.world, this.map) || {};
        return `"${mapInfo.api_name || ""}" `
          + KC3Meta.term("BattleHistoryMinimapPreview").format(this.world, this.map);
      },
      hasAirBase() {
        return (this.maps["m" + this.mapId] || {}).airBase > 0;
      },
      branches() {
        const branches = KC3Meta.eLosNodeFactorBranches(this.mapId) || {};
        return Object.keys(branches).map((key) => {
          const info = branches[key];
          const lower = info.lower || [];
          const upper = info.upper || [];
          return {
            key,
            node: info.node || key,
            factor: info.factor || "?",
            lower: [lower[0] || "??", lower[1] || "?"],
            upper: [upper[0] || "??", upper[1] || "?"],
            note: info.note || "",
          };
        });
      },
    },
    methods: {
      term: (key) => KC3Meta.term(key),
    },
  };
})();
