/* global KC3PanelApp */

/** Also used by the reminders of Moonlight, see moon-status. */
KC3PanelApp.statusOptions = {
  computed: {
    status() {
      return this.store.status;
    },
    morale() {
      const { morale } = this.status;
      return morale.hasTimer ? this.store.moraleText : morale.text;
    },
    sparkle() {
      return this.store.sparkleTimer;
    },
  },
  methods: {
    akashiTip() {
      return this.store.repairTimers.akashi.title || KC3PanelApp.timers.akashiElapsedText();
    },
    /** Repair time as duration or end time. */
    nextTimerType() {
      if (this.store.selectedFleet === KC3PanelApp.fleetSelect.LBAS) {
        return;
      }
      ConfigManager.scrollTimerType();
      KC3PanelApp.timers.update();
    },
  },
};

KC3PanelApp.define("fleet-status", KC3PanelApp.statusOptions);
