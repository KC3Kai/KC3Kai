(() => {
  "use strict";
  /* global KC3Strategy2 */

  KC3Strategy2.components.Consumables = KC3Strategy2.loadComponent(
    "components/consumables/consumables.html",
    {
      components: {
        "graph-panel": KC3Strategy2.components.GraphPanel,
      },
      props: {
        graphItems: { type: Object, required: true },
      },
      data: () => ({
        helpVisible: false,
        items: [],
      }),
      mounted() {
        this.loadItems();
      },
      methods: {
        toggleHelp() {
          this.helpVisible = !this.helpVisible;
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
