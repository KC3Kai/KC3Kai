QUnit.module("Sortie logs > equipSlots");

QUnit.test("gaps are compacted, ex fills the next slot", function(assert) {
  assert.deepEqual(KC3SortieLogs.equipSlots([10, 0, 20, 0, 0, 30]), [
    { slot: 1, gearId: 10 },
    { slot: 2, gearId: 20 },
    { slot: 3, gearId: 30 },
  ]);
});

QUnit.test("five normal slots plus ex", function(assert) {
  assert.deepEqual(KC3SortieLogs.equipSlots([1, 2, 3, 4, 5, 6]), [
    { slot: 1, gearId: 1 },
    { slot: 2, gearId: 2 },
    { slot: 3, gearId: 3 },
    { slot: 4, gearId: 4 },
    { slot: 5, gearId: 5 },
    { slot: 6, gearId: 6 },
  ]);
});

QUnit.test("empty ex slot is skipped", function(assert) {
  assert.deepEqual(KC3SortieLogs.equipSlots([1, 2, 3, 4, 0]), [
    { slot: 1, gearId: 1 },
    { slot: 2, gearId: 2 },
    { slot: 3, gearId: 3 },
    { slot: 4, gearId: 4 },
  ]);
});

QUnit.test("four old normal slots have no ex slot", function(assert) {
  assert.deepEqual(KC3SortieLogs.equipSlots([1, 2, 3, 4]), [
    { slot: 1, gearId: 1 },
    { slot: 2, gearId: 2 },
    { slot: 3, gearId: 3 },
    { slot: 4, gearId: 4 },
  ]);
});
