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
    {
      key: "onlyDebuff",
      id: "debuff_toggle",
      label: "BattleHistoryToggleButtonDlabel",
      tip: "BattleHistoryToggleButtonDtip",
      eventOnly: true,
    },
  ];

  KC3Strategy2.components.SortieLogSettings = KC3Strategy2.loadComponent(
    "components/sortie-log-settings/sortie-log-settings.html",
    {
      props: {
        settings: { type: Object, required: true },
        mode: { type: String, required: true },
        world: { type: Number, default: 0 },
        gaugeCount: { type: Number, default: 0 },
        gaugeNum: { type: Number, default: 0 },
      },
      emits: [
        "toggle",
        "gauge",
      ],
      computed: {
        /** Items shown in this mode */
        items() {
          return ITEMS.filter((item) => !item.eventOnly || this.mode === "events");
        },
        /** Gauge numbers 1..gaugeCount for the phase select (maps mode; events has it in the world row) */
        gauges() {
          return Array.from({ length: this.gaugeCount }, (_, index) => index + 1);
        },
      },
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
