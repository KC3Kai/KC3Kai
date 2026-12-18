QUnit.module("strategy2 search");

const Options = [
  { id: 394, name: "Yuubari Kai Ni", raw: "夕張改二", icon: "" },
  { id: 39, name: "Something", raw: "X", icon: "" },
  { id: 139, name: "Other", raw: "Y", icon: "" },
  { id: 5, name: "Type 39 Gun", raw: "Z", icon: "" },
  { id: 2, name: "yuubari", raw: "夕張", icon: "" },
].map((option) => KC3Strategy2.utils.searchOption(option));

const ids = (list) => list.map((option) => option.id);

QUnit.test("exact id, then id contains, then name", function(assert) {
  assert.deepEqual(ids(KC3Strategy2.utils.searchIdName("39", Options)), [39, 139, 394, 5]);
});

QUnit.test("name and raw name, case-insensitive", function(assert) {
  assert.deepEqual(ids(KC3Strategy2.utils.searchIdName(" YUUBARI ", Options)), [2, 394]);
  assert.deepEqual(ids(KC3Strategy2.utils.searchIdName("夕張改", Options)), [394]);
});

QUnit.test("empty query returns all by id", function(assert) {
  assert.deepEqual(ids(KC3Strategy2.utils.searchIdName("", Options)), [2, 5, 39, 139, 394]);
});

QUnit.test("no match", function(assert) {
  assert.deepEqual(KC3Strategy2.utils.searchIdName("zzz", Options), []);
});

QUnit.test("empty query puts recent ids first, skips unknown ones", function(assert) {
  assert.deepEqual(ids(KC3Strategy2.utils.searchIdName("", Options, [139, 42, 5])), [139, 5, 2, 39, 394]);
});

QUnit.test("typed text ignores recent ids", function(assert) {
  assert.deepEqual(ids(KC3Strategy2.utils.searchIdName("39", Options, [5])), [39, 139, 394, 5]);
});

QUnit.test("pushRecent: newest first, no repeats, cut at max", function(assert) {
  const pushRecent = KC3Strategy2.utils.pushRecent;
  assert.deepEqual(pushRecent([3, 1, 2], 2, 3), [2, 3, 1]);
  assert.deepEqual(pushRecent([1, 2, 3], 4, 3), [4, 1, 2]);
  assert.deepEqual(pushRecent(null, 4, 3), [4]);
  assert.deepEqual(pushRecent([1], 0, 3), [1]);
});

QUnit.test("compareWorld order", (assert) => {
  const worlds = [62, 5, "7", 1, 4, 3, 61, 6, 2];
  assert.deepEqual(worlds.sort(KC3Strategy2.utils.compareWorld), [1, 2, 3, "7", 4, 5, 6, 62, 61]);
});

QUnit.test("loadSettings merges saved over defaults", (assert) => {
  // A property set on localStorage itself is stored as a string item, so stub the prototype
  const getObject = Storage.prototype.getObject;
  const saved = { k: { b: 3 } };
  Storage.prototype.getObject = (key) => saved[key] || null;
  const defaults = { a: 1, b: 2 };
  assert.deepEqual(KC3Strategy2.utils.loadSettings("k", defaults), { a: 1, b: 3 });
  assert.deepEqual(KC3Strategy2.utils.loadSettings("none", defaults), { a: 1, b: 2 });
  assert.deepEqual(defaults, { a: 1, b: 2 });
  Storage.prototype.getObject = getObject;
});

QUnit.test("toggleSorter reverses the same column", (assert) => {
  const toggleSorter = KC3Strategy2.utils.toggleSorter;
  assert.deepEqual(toggleSorter({ name: "a", reverse: false }, "a"), { name: "a", reverse: true });
  assert.deepEqual(toggleSorter({ name: "a", reverse: true }, "a"), { name: "a", reverse: false });
  assert.deepEqual(toggleSorter({ name: "a", reverse: true }, "b"), { name: "b", reverse: false });
});
