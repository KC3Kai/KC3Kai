(() => {
  "use strict";
  /* global KC3Strategy2 */

  KC3Strategy2.components.WorldSelectorEvent = KC3Strategy2.loadComponent(
    "components/world-selector-event/world-selector-event.html",
    {
      props: {
        worlds: { type: Array, required: true },
        world: { type: Number, required: true },
        clearMode: { type: String, required: true },
        gaugeCount: { type: Number, default: 0 },
        gaugeNum: { type: Number, default: 0 },
      },
      emits: [
        "update:world",
        "update:clearMode",
        "update:gaugeNum",
      ],
      computed: {
        /** Gauge numbers 1..gaugeCount for the phase select */
        gauges() {
          return Array.from({ length: this.gaugeCount }, (_, index) => index + 1);
        },
        options() {
          return this.worlds.map((world) => ({
            id: world.id,
            text: world.missing ? world.label : `[${world.id}] ${this.$t(world.label)}`,
            tooltip: world.tooltip ? this.$t(world.tooltip) : null,
          }));
        },
      },
      methods: {
        onWorldChange(event) {
          this.$emit("update:world", Number(event.target.value));
        },
        onClearModeChange(event) {
          this.$emit("update:clearMode", event.target.value);
        },
      },
    }
  );
})();
