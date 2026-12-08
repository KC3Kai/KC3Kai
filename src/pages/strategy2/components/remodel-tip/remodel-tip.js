(() => {
  "use strict";
  /* global KC3Strategy2, KC3Meta */

  /**
   * Remodel material tooltip of blueprints and mstship.
   * Not a page child: `utils.componentTooltip` mounts it on hover for the tooltip HTML.
   */
  KC3Strategy2.components.RemodelTip = {
    templateUrl: "components/remodel-tip/remodel-tip.html",
    props: {
      /** Ship line, `from` ➡ `to`, shown when `from` is set */
      from: { type: Number, default: 0 },
      to: { type: Number, default: 0 },
      /** Level, ammo and steel line, shown with the ship line */
      level: { type: Number, default: 0 },
      ammo: { type: Number, default: 0 },
      steel: { type: Number, default: 0 },
      /** Term key of a label above the items */
      label: { type: String, default: "" },
      /** Materials, `{ icon, value }` */
      items: { type: Array, default: () => [] },
    },
    methods: {
      term: (key) => KC3Meta.term(key),
      shipIcon: (id) => KC3Meta.shipIcon(id),
      shipName: (id) => KC3Meta.shipName(id),
    },
  };
})();
