(() => {
  "use strict";
  /* global KC3Strategy2, Slider */

  /**
   * Wraps the bootstrap-slider plugin (the classic Strategy Room look) for v-model.
   * Emits `update:modelValue` only on a user change: `setValue` from a new prop value fires no event.
   * The plugin cannot reset its ticks, so a change of bounds or ticks builds a new slider.
   * The template is only the input: the plugin puts its `div.slider` next to it, in the parent element,
   * so classic theme selectors such as `.resource_box > .slider` still match.
   */
  KC3Strategy2.components.BsSlider = KC3Strategy2.loadComponent(
    "components/bs-slider/bs-slider.html",
    {
      props: {
        modelValue: Number,
        min: Number,
        max: Number,
        step: {
          type: Number,
          default: 1,
        },
        ticks: Array,
      },
      emits: ["update:modelValue"],
      watch: {
        modelValue(value) {
          if (value !== this.slider.getValue()) {
            this.slider.setValue(value);
          }
        },
        bounds: {
          deep: true,
          handler() {
            this.slider.destroy();
            this.build();
          },
        },
      },
      computed: {
        /** Everything that needs a new plugin slider when it changes. */
        bounds() {
          return [
            this.min,
            this.max,
            this.step,
            this.ticks,
          ];
        },
      },
      mounted() {
        this.build();
      },
      beforeUnmount() {
        this.slider.destroy();
      },
      methods: {
        /** Creates the plugin slider on the input and forwards user changes to v-model. */
        build() {
          const options = {
            min: this.min,
            max: this.max,
            step: this.step,
            value: this.modelValue,
            tooltip: "hide",
          };
          if (this.ticks && this.ticks.length) {
            options.ticks = this.ticks;
          }
          // ponytail: not in data, the plugin object must stay non-reactive
          this.slider = new Slider(this.$refs.input, options);
          this.slider.on("change", (event) => this.$emit("update:modelValue", event.newValue));
        },
      },
    }
  );
})();
