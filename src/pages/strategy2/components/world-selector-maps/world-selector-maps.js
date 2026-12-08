(() => {
  "use strict";
  /* global KC3Strategy2 */

  const WORLDS = [
    {
      id: 0,
      label: "MapHistoryWorldTabAll",
    },
    {
      id: 1,
      label: "MapHistoryWorldTab1",
    },
    {
      id: 2,
      label: "MapHistoryWorldTab2",
    },
    {
      id: 3,
      label: "MapHistoryWorldTab3",
    },
    {
      id: 7,
      label: "MapHistoryWorldTab7",
    },
    {
      id: 4,
      label: "MapHistoryWorldTab4",
    },
    {
      id: 5,
      label: "MapHistoryWorldTab5",
    },
    {
      id: 6,
      label: "MapHistoryWorldTab6",
    },
  ];
  const ITEM_WIDTH = 87;
  const MAX_VISIBLE = 8;

  KC3Strategy2.components.WorldSelectorMaps = KC3Strategy2.loadComponent(
    "components/world-selector-maps/world-selector-maps.html",
    {
      props: {
        world: { type: Number, required: true },
      },
      emits: [
        "update:world",
      ],
      data: () => ({
        worlds: WORLDS,
        offset: 0,
      }),
      computed: {
        maxOffset() {
          return Math.max(0, this.worlds.length - MAX_VISIBLE);
        },
        listStyle() {
          return {
            marginLeft: `${-this.offset * ITEM_WIDTH}px`,
          };
        },
      },
      watch: {
        world() {
          this.scrollToWorld();
        },
      },
      mounted() {
        this.scrollToWorld();
      },
      methods: {
        scrollToWorld() {
          const index = this.worlds.findIndex((item) => item.id === this.world);
          if (index < 0) {
            return;
          }
          if (index < this.offset) {
            this.offset = index;
          } else if (index >= this.offset + MAX_VISIBLE) {
            this.offset = index - MAX_VISIBLE + 1;
          }
          this.offset = Math.max(0, Math.min(this.maxOffset, this.offset));
        },
        shift(direction) {
          this.offset = Math.max(0, Math.min(this.maxOffset, this.offset + direction));
        },
      },
    }
  );
})();
