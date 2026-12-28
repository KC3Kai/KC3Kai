(() => {
  "use strict";
  /* global KC3Strategy2 */

  /** The icon set with the largest files, for any icon set in the settings */
  const ICON_SET_LARGE = 2;

  /**
   * jQuery UI options of the tooltip with the large icon. It is on the left of the row,
   * so it does not cover the next rows.
   */
  const TIP_OPTIONS = {
    classes: { "ui-tooltip": "consumable_tip" },
    position: { my: "right-5 center", at: "left center", collision: "flipfit" },
    show: false,
    hide: { duration: 100 },
    // Only now: jQuery UI finds a wrong position while the effect changes the size
    open: (event, { tooltip }) => tooltip.addClass("consumable_tip_open"),
  };

  KC3Strategy2.components.Consumables = KC3Strategy2.loadComponent(
    "components/consumables/consumables.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
        "graph-panel": KC3Strategy2.components.GraphPanel,
      },
      props: {
        graphItems: { type: Object, required: true },
      },
      data: () => ({
        items: [],
      }),
      mounted() {
        this.loadItems();
      },
      methods: {
        /**
         * Make the tooltip of a row on its first hover: the large icon, id and name.
         * @param {Object} item - entry of `items`
         * @param {MouseEvent} event - mouseover: jQuery UI does not close the tooltip after a mouseenter
         */
        openTip(item, event) {
          const $row = $(event.currentTarget);
          if ($row.tooltip("instance")) {
            return;
          }
          $row.lazyTooltip(() => {
            const $tip = $("<div>").append($("<div>").text(`[${item.id}] ${item.name}`));
            // Some items have no icon file
            if ($("img", $row)[0].naturalWidth) {
              $tip.prepend($("<img>").attr("src", KC3Meta.useitemIcon(item.id, ICON_SET_LARGE)));
            }
            return $tip.html();
          }, TIP_OPTIONS).tooltip("open", $.event.fix(event));
        },

        loadItems() {
          PlayerManager.loadConsumables();
          const id2NameMap = PlayerManager.getConsumableById();
          const name2IdMap = Object.swapMapKeyValue(id2NameMap, true);
          const items = [];
          if (typeof PlayerManager.consumables === "object") {
            // Preserve item order untouched for now
            Object.keys(PlayerManager.consumables).forEach((attrName) => {
              const itemId = name2IdMap[attrName];
              const itemValue = PlayerManager.consumables[attrName] || 0;
              // Show frequently used item even its amount is 0
              if (itemId && (itemId < 49 || itemValue > 0)) {
                items.push({
                  id: itemId,
                  name: KC3Meta.useItemName(itemId) || KC3Meta.term("Unknown"),
                  value: itemValue,
                  icon: KC3Meta.useitemIcon(itemId),
                });
              }
            });
          }
          this.items = items;
        },
      },
    }
  );
})();
