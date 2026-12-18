QUnit.module("sortie log utils");

const Utils = KC3Strategy2.sortieLogUtils;
const Constants = KC3Strategy2.sortieLogConstants;

const params = (query) => new URLSearchParams(query);

QUnit.test("normalizeSettings fills defaults", function(assert) {
  const settings = Utils.normalizeSettings({
    event: { world: 61 },
    evalYasen: true,
  });
  assert.strictEqual(settings.event.world, 61);
  assert.strictEqual(settings.event.map, 0);
  assert.strictEqual(settings.regular.world, 0);
  assert.strictEqual(settings.evalYasen, true);
  assert.strictEqual(settings.evalShipState, true);
  assert.strictEqual(settings.loadLedger, false);
  assert.strictEqual(settings.clearMode, "all");
  assert.deepEqual(Utils.normalizeSettings(undefined), Constants.DEFAULT_SETTINGS);
});

QUnit.test("normalizePage clamps", function(assert) {
  assert.strictEqual(Utils.normalizePage(0, 5), 1);
  assert.strictEqual(Utils.normalizePage(3, 5), 3);
  assert.strictEqual(Utils.normalizePage(9, 5), 5);
  assert.strictEqual(Utils.normalizePage(NaN, 5), 1);
  assert.strictEqual(Utils.normalizePage("2", 5), 2);
  assert.strictEqual(Utils.normalizePage(2, 0), 1);
});

QUnit.test("applyRouteParams for events", function(assert) {
  const worlds = [
    { id: 62 },
    { id: 61 },
  ];
  assert.deepEqual(
    Utils.applyRouteParams(params("world=62&map=1&p=10"), "events", Constants.DEFAULT_SETTINGS, worlds),
    { world: 62, map: 1, page: 10 }
  );
  assert.deepEqual(
    Utils.applyRouteParams(
      params("world=0"),
      "events",
      Utils.normalizeSettings({ event: { world: 61 } }),
      worlds
    ),
    { world: 61, map: 0, page: 1 }
  );
  assert.deepEqual(
    Utils.applyRouteParams(params(""), "events", Constants.DEFAULT_SETTINGS, worlds),
    { world: 62, map: 0, page: 1 }
  );
});

QUnit.test("applyRouteParams for maps", function(assert) {
  assert.deepEqual(
    Utils.applyRouteParams(params("world=5&map=1"), "maps", Constants.DEFAULT_SETTINGS, []),
    { world: 5, map: 1, page: 1 }
  );
  assert.deepEqual(
    Utils.applyRouteParams(
      params(""),
      "maps",
      Utils.normalizeSettings({ regular: { world: 5, map: 2 } }),
      []
    ),
    { world: 5, map: 2, page: 1 }
  );
  assert.deepEqual(
    Utils.applyRouteParams(params(""), "maps", Constants.DEFAULT_SETTINGS, []),
    { world: 0, map: 0, page: 1 }
  );
});

QUnit.test("eventWorlds adds stored event worlds", function(assert) {
  const worlds = Utils.eventWorlds({
    m621: {},
    m211: {},
    m511: {},
  });
  assert.deepEqual(worlds.map((world) => world.id), [
    62,
    61,
    51,
    21,
  ]);
  assert.strictEqual(worlds[0].label, "EventHistoryWorldTab62");
  assert.strictEqual(worlds[1].tooltip, "EventHistoryWorldTab61Tip");
  assert.strictEqual(worlds[2].label, "Event 51");
  assert.strictEqual(worlds[2].missing, true);
});

QUnit.test("filterSortie clear mode", function(assert) {
  const pre = Utils.normalizeSettings({ clearMode: "pre" });
  const post = Utils.normalizeSettings({ clearMode: "post" });
  const all = Utils.normalizeSettings({ clearMode: "all" });
  const unrecorded = { id: 1, world: 62 };
  const notCleared = { id: 2, world: 62, eventmap: { api_cleared: 0 } };
  const cleared = { id: 3, world: 62, eventmap: { api_cleared: 1 } };
  assert.strictEqual(Utils.filterSortie(unrecorded, pre, "events"), false);
  assert.strictEqual(Utils.filterSortie(notCleared, pre, "events"), true);
  assert.strictEqual(Utils.filterSortie(cleared, pre, "events"), false);
  assert.strictEqual(Utils.filterSortie(notCleared, post, "events"), false);
  assert.strictEqual(Utils.filterSortie(cleared, post, "events"), true);
  assert.strictEqual(Utils.filterSortie(unrecorded, all, "events"), true);
});

QUnit.test("filterSortie boss arrival", function(assert) {
  const bossOnly = Utils.normalizeSettings({ bossArrival: true });
  assert.strictEqual(Utils.filterSortie({ nodes: [] }, bossOnly, "maps"), false);
  assert.strictEqual(Utils.filterSortie({ nodes: [{ eventId: 5 }] }, bossOnly, "maps"), true);
  assert.strictEqual(Utils.filterSortie({ nodes: [{ eventId: 4 }] }, bossOnly, "maps"), false);
  assert.strictEqual(
    Utils.filterSortie({ world: 1, mapnum: 6, nodes: [{ eventId: 8 }] }, bossOnly, "maps"),
    true
  );
  assert.strictEqual(
    Utils.filterSortie({ world: 2, mapnum: 6, nodes: [{ eventId: 8 }] }, bossOnly, "maps"),
    false
  );
});

QUnit.test("filterSortie phase", function(assert) {
  const phase = (gauge) => Utils.normalizeSettings({ event: { gauge }, regular: { gauge } });
  const gauge2 = { eventmap: { api_gauge_num: 2 } };
  assert.strictEqual(Utils.filterSortie(gauge2, phase(2), "events"), true);
  assert.strictEqual(Utils.filterSortie(gauge2, phase(1), "events"), false);
  assert.strictEqual(Utils.filterSortie(gauge2, phase(0), "events"), true);
  assert.strictEqual(Utils.filterSortie({}, phase(1), "events"), false);
  assert.strictEqual(Utils.filterSortie({ mapinfo: { api_cleared: 0 } }, phase(1), "maps"), true);
  assert.strictEqual(Utils.filterSortie({ mapinfo: { api_cleared: 0 } }, phase(2), "maps"), false);
  assert.strictEqual(
    Utils.filterSortie({ mapinfo: { api_cleared: 0, api_gauge_num: 3 } }, phase(3), "maps"),
    true
  );
  assert.strictEqual(Utils.filterSortie({ mapinfo: { api_cleared: 1 } }, phase(1), "maps"), false);
  assert.strictEqual(Utils.filterSortie({}, phase(1), "maps"), false);
});

QUnit.test("filterSortie debuff", function(assert) {
  const debuff = Utils.normalizeSettings({ onlyDebuff: true });
  assert.strictEqual(Utils.filterSortie({ eventobj: { api_m_flag2: 1 } }, debuff, "events"), true);
  assert.strictEqual(Utils.filterSortie({ eventobj: {} }, debuff, "events"), false);
  assert.strictEqual(Utils.filterSortie({}, debuff, "events"), false);
  assert.strictEqual(Utils.filterSortie({}, debuff, "maps"), true);
});

QUnit.test("equipSlots compacts gaps", function(assert) {
  assert.deepEqual(Utils.equipSlots([10, 0, 20, 0, 0, 30]), [
    { slot: 1, gearId: 10 },
    { slot: 2, gearId: 20 },
    { slot: 3, gearId: 30 },
  ]);
  assert.deepEqual(Utils.equipSlots([1, 2, 3, 4, 5, 6]).length, 6);
  assert.deepEqual(Utils.equipSlots([1, 2, 3, 4, 0]).length, 4);
  assert.deepEqual(Utils.equipSlots([1, 2, 3, 4]).length, 4);
});

QUnit.test("bossStateKey returns the recorded boss state", function(assert) {
  const mapStat = {
    onBoss: {
      fresh: [],
      heavy: [12, 15],
      destr: [12],
    },
  };
  assert.strictEqual(Utils.bossStateKey(mapStat, 12), "heavy");
  assert.strictEqual(Utils.bossStateKey(mapStat, 15), "heavy");
  assert.strictEqual(Utils.bossStateKey(mapStat, 99), null);
  assert.strictEqual(Utils.bossStateKey(null, 1), null);
});

QUnit.test("buildConsumption sums rows and returns null when empty", function(assert) {
  assert.deepEqual(Utils.buildConsumption([
    { data: [1, 2, 3] },
    { data: [4, 5] },
  ]), [5, 7, 3, 0, 0, 0, 0, 0]);
  assert.strictEqual(Utils.buildConsumption([]), null);
  assert.strictEqual(Utils.buildConsumption([{ data: [0, 0, 0] }]), null);
});

QUnit.test("ledgerMessage includes icons and values", function(assert) {
  const html = Utils.ledgerMessage([5, 0, 0, 0, 0, 1, 0, 0]);
  assert.ok(html.includes("/assets/img/client/fuel.png"));
  assert.ok(html.includes("5"));
  assert.ok(html.includes("/assets/img/client/bucket.png"));
  assert.ok(!html.includes("devmat.png"));
});

QUnit.test("updateMapHpInfo reads the event map gauge", function(assert) {
  const sortie = {
    id: 3,
    world: 62,
    mapnum: 5,
    eventmap: { api_gauge_type: 1, api_now_maphp: 120, api_max_maphp: 500 },
  };
  Utils.updateMapHpInfo(sortie, {});
  assert.strictEqual(sortie.now_maphp, 120);
  assert.strictEqual(sortie.max_maphp, 500);
});

/** Runs the MapPreview computed values on plain props, without a Vue mount. */
const mapPreview = (world, map, maps) => {
  const computed = KC3Strategy2.components.MapPreview.computed;
  const preview = { world, map, maps };
  preview.mapId = computed.mapId.call(preview);
  preview.title = computed.title.call(preview);
  preview.hasAirBase = computed.hasAirBase.call(preview);
  preview.branches = computed.branches.call(preview);
  return preview;
};

QUnit.test("MapPreview reads the map title and LBAS state", function(assert) {
  const preview = mapPreview(5, 1, { m51: { airBase: 2 } });
  assert.strictEqual(preview.mapId, "51");
  assert.ok(preview.title.includes("Test Map"));
  assert.strictEqual(preview.hasAirBase, true);
  assert.strictEqual(mapPreview(5, 2, {}).hasAirBase, false);
});

QUnit.test("MapPreview lists eLoS branches", function(assert) {
  const original = KC3Meta.eLosNodeFactorBranches;
  KC3Meta.eLosNodeFactorBranches = () => ({
    A: {
      node: "A",
      factor: 2,
      lower: [10, 20],
      upper: [30, 40],
      note: "note",
    },
    B: {},
  });
  try {
    assert.deepEqual(mapPreview(5, 5, {}).branches, [
      { key: "A", node: "A", factor: 2, lower: [10, 20], upper: [30, 40], note: "note" },
      { key: "B", node: "B", factor: "?", lower: ["??", "?"], upper: ["??", "?"], note: "" },
    ]);
  } finally {
    KC3Meta.eLosNodeFactorBranches = original;
  }
});

QUnit.test("battleType classifies saved battles", function(assert) {
  assert.strictEqual(Utils.battleType({ data: { api_dock_id: 1 } }), 1);
  assert.strictEqual(Utils.battleType({ data: { api_dock_id: 1, api_name: "ld_airbattle" } }), 5);
  assert.strictEqual(Utils.battleType({ data: { api_deck_id: 1, api_day_flag: 1 } }), 9);
  assert.strictEqual(Utils.battleType({ data: {}, yasen: { api_deck_id: 1 } }), 2);
  assert.strictEqual(Utils.battleType({ data: {} }), 0);
  assert.deepEqual(Utils.airRaidInfo(null), { airRaidLostKind: 0 });
});
