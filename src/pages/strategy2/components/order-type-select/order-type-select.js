(() => {
  "use strict";
  /* global KC3Strategy2 */

  /**
   * Select between the default order and the in-game order.
   * Emits `update:modelValue` with "default" or "ingame".
   */
  KC3Strategy2.components.OrderTypeSelect = KC3Strategy2.loadComponent(
    "components/order-type-select/order-type-select.html",
    {
      props: {
        /** "default" or "ingame"; empty = `defaultValue`. */
        modelValue: {
          type: String,
          default: "",
        },
        /** Value shown when `modelValue` is empty. */
        defaultValue: {
          type: String,
          default: "default",
        },
      },
      emits: [
        "update:modelValue",
      ],
    }
  );
})();
