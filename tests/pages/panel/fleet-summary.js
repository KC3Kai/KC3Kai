/* global KC3PanelApp */
(() => {
  "use strict";

  const { store, fleetSelect, fleetSummary } = KC3PanelApp;

  const fleet = (sight) => ({
    totalLevel: () => 100,
    eLoS: () => 9,
    eLos4: (factor) => sight * factor,
    adjustedAntiAir: (formation) => formation * 10,
    speed: () => "Fast",
  });

  QUnit.module("panel > fleet summary", {
    beforeEach() {
      store.selectedFleet = 1;
      Object.assign(ConfigManager, { elosFormula: 1, aaFormation: 1 });
      fleetSelect.fleets = () => [
        fleet(1.11),
      ];
    },
  });

  QUnit.test("the values of Moonlight and Yozora are in the shared summary", (assert) => {
    const view = fleetSummary.view(fleetSelect.fleets());
    assert.deepEqual(view.lineOfSightFactors, [1.1, 2.2, 3.3, 4.4], "rounded down to one digit");
    assert.strictEqual(view.lineOfSightFormula, 1);
    assert.deepEqual(view.transport, [
      { rank: "S", points: 25 },
      { rank: "A", points: 17 },
    ]);
    assert.strictEqual(view.formationText, "formation 1");
    assert.strictEqual(view.antiAir, 10);
  });

  QUnit.test("the line of sight is the sum of both fleets before it is rounded", (assert) => {
    store.selectedFleet = fleetSelect.COMBINED;
    Object.assign(AntiAir, { fleetCombinedAdjustedAntiAir: () => 50, getFormationModifiers: () => 1 });
    KC3Meta.shipSpeed = () => "Slow";
    const view = fleetSummary.view([
      fleet(1.06),
      fleet(1.06),
    ]);
    assert.deepEqual(view.lineOfSightFactors, [2.1, 4.2, 6.3, 8.4]);
  });

  QUnit.test("the possible formations of one fleet and of the combined fleet", (assert) => {
    assert.deepEqual(fleetSummary.formations().map(({ id }) => id), [1, 2, 3, 4, 5, 6]);
    assert.deepEqual(fleetSummary.formations()[2], { id: 3, name: "formation 3", antiAir: 30 });

    store.selectedFleet = fleetSelect.COMBINED;
    Object.assign(AntiAir, {
      fleetCombinedAdjustedAntiAir: (main, escort, modifier) => modifier * 50.5,
      getFormationModifiers: (id) => (id === 13 ? 1.5 : 1),
    });
    fleetSelect.fleets = () => [
      fleet(1),
      fleet(1),
    ];
    assert.deepEqual(fleetSummary.formations().map(({ id, antiAir }) => [id, antiAir]), [
      [11, 50],
      [12, 50],
      [13, 75],
      [14, 50],
    ]);
  });

  QUnit.test("a chosen formation is saved and the fleet updates", (assert) => {
    let calls = "";
    Object.assign(ConfigManager, {
      loadIfNecessary: () => (calls += "load "),
      save: () => (calls += "save "),
    });
    KC3PanelApp.handlers.Fleet = () => (calls += "update");
    fleetSummary.setFormation(3);
    assert.strictEqual(ConfigManager.aaFormation, 3);
    assert.strictEqual(calls, "load save update");
  });
})();
