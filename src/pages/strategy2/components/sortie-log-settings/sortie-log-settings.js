(() => {
  "use strict";
  /* global KC3Strategy2 */

  const ITEMS = [
    {
      key: "loadLedger",
      id: "load_ledger_tips_toggle",
      label: "BattleHistoryToggleButtonLlabel",
      tip: "BattleHistoryToggleButtonLtip",
    },
    {
      key: "evalShipState",
      id: "show_new_shipstate_toggle",
      label: "BattleHistoryToggleButtonTlabel",
      tip: "BattleHistoryToggleButtonTtip",
    },
    {
      key: "evalYasen",
      id: "show_yasen_shipstate_toggle",
      label: "BattleHistoryToggleButtonYlabel",
      tip: "BattleHistoryToggleButtonYtip",
    },
    {
      key: "onlyBattle",
      id: "non_battle_toggle",
      label: "BattleHistoryToggleButtonBlabel",
      tip: "BattleHistoryToggleButtonBtip",
    },
    {
      key: "bossArrival",
      id: "boss_node_toggle",
      label: "BattleHistoryToggleButtonOlabel",
      tip: "BattleHistoryToggleButtonOtip",
    },
  ];

  KC3Strategy2.components.SortieLogSettings = KC3Strategy2.loadComponent(
    "components/sortie-log-settings/sortie-log-settings.html",
    {
      props: {
        settings: { type: Object, required: true },
        mode: { type: String, required: true },
        world: { type: Number, default: 0 },
      },
      emits: [
        "toggle",
      ],
      data: () => ({
        items: ITEMS,
      }),
      methods: {
        isDisabled(item) {
          return item.id === "boss_node_toggle" && this.mode === "maps" && this.world === 0;
        },
        onToggle(item, event) {
          this.$emit("toggle", {
            key: item.key,
            value: event.target.checked,
          });
        },
      },
    }
  );
})();
