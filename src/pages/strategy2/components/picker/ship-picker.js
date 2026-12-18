(() => {
  "use strict";
  /* global Vue, KC3Strategy2 */

  /** Ship options by master id: master data does not change while the page is open. */
  const optionCache = new Map();

  /**
   * Option of a ship master id, built once.
   * @param {number} shipId - master id
   * @return {Object} result of `utils.shipOption`
   */
  const optionOf = (shipId) => optionCache.get(shipId)
    || optionCache.set(shipId, Vue.markRaw(KC3Strategy2.utils.shipOption(shipId))).get(shipId);

  /**
   * `id-picker` of ships, from master ids.
   * Other attributes (`placeholder`, `recent`, `keep-focus`, `disabled`, ...) go to `id-picker`.
   */
  KC3Strategy2.components.ShipPicker = KC3Strategy2.loadComponent(
    "components/picker/ship-picker.html",
    {
      components: {
        "id-picker": KC3Strategy2.components.IdPicker,
      },
      props: {
        /** Ship master ids to pick from. */
        ids: {
          type: Array,
          required: true,
        },
        /** Picked id, 0 = none. */
        modelValue: {
          type: Number,
          default: 0,
        },
      },
      emits: ["update:modelValue"],
      computed: {
        options() {
          return Vue.markRaw(this.ids.map(optionOf));
        },
      },
    }
  );
})();
