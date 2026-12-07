QUnit.module("event stats utils");

const Utils = KC3Strategy2.eventStatsUtils;

QUnit.test("buildWorldOptions lists saved event worlds in term order", function(assert) {
  const worlds = [
    { id: 62, label: "EventHistoryWorldTab62" },
    { id: 61, label: "EventHistoryWorldTab61", tooltip: "EventHistoryWorldTab61Tip" },
    { id: 60, label: "EventHistoryWorldTab60" },
  ];
  const options = Utils.buildWorldOptions({
    m621: {},
    m611: {},
    m112: {},
    m631: {},
  }, worlds);
  assert.deepEqual(options, [
    { id: 62, label: "[62] EventHistoryWorldTab62", title: null },
    { id: 61, label: "[61] EventHistoryWorldTab61", title: "EventHistoryWorldTab61Tip" },
  ]);
});

QUnit.test("buildWorldOptions is empty without saved maps", function(assert) {
  assert.deepEqual(Utils.buildWorldOptions({}, [{ id: 62, label: "World" }]), []);
  assert.deepEqual(Utils.buildWorldOptions({ m112: {} }, [{ id: 62, label: "World" }]), []);
});

QUnit.test("consumptionTotal sums eight slots", function(assert) {
  assert.deepEqual(Utils.consumptionTotal([]), [
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
  ]);
  assert.deepEqual(Utils.consumptionTotal([
    { data: [1, 2, 3, 4, 5, 6, 7, 8] },
    { data: [10, 20, 30] },
  ]), [
    11,
    22,
    33,
    4,
    5,
    6,
    7,
    8,
  ]);
});

QUnit.test("topFive sorts descending and slices", function(assert) {
  assert.deepEqual(Utils.topFive({ 1: 5, 2: 20, 3: 1 }), [
    { key: "2", value: 20 },
    { key: "1", value: 5 },
    { key: "3", value: 1 },
  ]);
  assert.deepEqual(Utils.topFive({}), []);
});
