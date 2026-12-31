/* global KC3PanelApp */

/**
 * Vue mixin for a row with less room than its items: the arrows move it by one item,
 * and the wheel moves it freely.
 * The component needs `ref="strip"` on the row, and these options:
 * - stripItems: the selector of the items
 * - stripTime: milliseconds of one move, 120 if not set
 */
KC3PanelApp.strip = (() => {
  "use strict";

  return {
    // The same as the slide of the consumables; the value of the component has priority
    stripTime: 120,
    data: () => ({
      isAtStart: true,
      isAtEnd: false,
    }),
    created() {
      // Where the strip moves to, or null if it does not move
      this.target = null;
    },
    mounted() {
      this.observer = new ResizeObserver(() => this.updateEnds());
      [this.$refs.strip, ...this.items()].forEach((element) => this.observer.observe(element));
    },
    unmounted() {
      this.observer.disconnect();
      cancelAnimationFrame(this.frame);
    },
    methods: {
      items() {
        return [...this.$refs.strip.querySelectorAll(this.$options.stripItems)];
      },

      /** The last scroll position. */
      end() {
        const { strip } = this.$refs;
        return strip.scrollWidth - strip.clientWidth;
      },

      /** Read the ends from the real position: custom CSS can hide items or change their size. */
      updateEnds() {
        const { strip } = this.$refs;
        this.isAtStart = strip.scrollLeft < 1;
        this.isAtEnd = strip.scrollLeft > this.end() - 1;
      },

      /**
       * Move the strip by one item.
       * @param {number} direction - 1 or -1
       */
      move(direction) {
        const [first, second] = this.items().filter((item) => item.offsetWidth);
        if (!second) {
          return;
        }
        // From item to item, with the space between them
        const size = second.offsetLeft - first.offsetLeft;
        // A step during a move continues from its target, so no step is lost
        const index = Math.round((this.target ?? this.$refs.strip.scrollLeft) / size) + direction;
        this.slide(index * size);
      },

      /**
       * Fast at the start and slow at the end. The smooth scroll of the browser is slower.
       * @param {number} position - scroll position, limited to the ends
       */
      slide(position) {
        const { strip } = this.$refs;
        const { stripTime } = this.$options;
        const target = Math.min(Math.max(position, 0), this.end());
        const from = strip.scrollLeft;
        const startTime = performance.now();
        const draw = (time) => {
          const rest = 1 - Math.min(Math.max((time - startTime) / stripTime, 0), 1);
          strip.scrollLeft = target - (target - from) * rest * rest;
          if (rest > 0) {
            this.frame = requestAnimationFrame(draw);
            return;
          }
          this.target = null;
        };
        cancelAnimationFrame(this.frame);
        this.target = target;
        this.frame = requestAnimationFrame(draw);
      },

      /**
       * Move by the distance of the wheel; fast steps add up.
       * @param {WheelEvent} event
       */
      onWheel(event) {
        if (!event.deltaY) {
          return;
        }
        this.slide((this.target ?? this.$refs.strip.scrollLeft) + event.deltaY);
      },
    },
  };
})();
