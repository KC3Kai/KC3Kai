(() => {
  "use strict";
  /* global Vue, KC3Strategy2 */

  /** Gear options by master id: master data does not change while the page is open. */
  const optionCache = new Map();

  /**
   * Option of a gear master id, built once.
   * @param {number} gearId - master id
   * @return {Object} result of `utils.gearOption`
   */
  const optionOf = (gearId) => optionCache.get(gearId)
    || optionCache.set(gearId, Vue.markRaw(KC3Strategy2.utils.gearOption(gearId))).get(gearId);

  /**
   * `id-picker` of gears, from master ids.
   * Other attributes (`placeholder`, `recent`, `keep-focus`, `disabled`, ...) go to `id-picker`.
   */
  KC3Strategy2.components.GearPicker = KC3Strategy2.loadComponent(
    "components/picker/gear-picker.html",
    {
      components: {
        "id-picker": KC3Strategy2.components.IdPicker,
      },
      props: {
        /** Gear master ids to pick from. */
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
