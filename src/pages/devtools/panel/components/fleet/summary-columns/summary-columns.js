/* global KC3PanelApp */

/**
 * All values of the fleet in two lines: also the transport points and each line of sight.
 * Not for the land bases: they get its space.
 */
KC3PanelApp.define("fleet-summary-columns", {
  computed: {
    tips: () => KC3PanelApp.fleetSummary.tips,

    sights() {
      const { lineOfSight, lineOfSightFormula, lineOfSightFactors = [] } = this.store.summary;
      return lineOfSightFactors.map((value, index) => {
        const factor = index + 1;
        // The simple sum is not one of the factors: it takes the first place
        if (lineOfSightFormula === 0 && index === 0) {
          return { factor, label: "", value: lineOfSight, isActive: true };
        }
        return { factor, label: `x${factor}`, value, isActive: lineOfSightFormula === factor };
      });
    },
  },
  methods: {
    /** The class is for the size: the text has small fixed sizes, also for the Strategy Room */
    speedTip: () => `<div class="speed_tip">${KC3PanelApp.fleetSummary.tips.speed()}</div>`,
  },
});
