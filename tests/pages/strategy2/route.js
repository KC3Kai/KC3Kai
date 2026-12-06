QUnit.module("strategy2 route");

QUnit.test("hash carries page params", function(assert) {
  window.location.hash = "#events?world=62&map=1&p=10";
  const route = KC3Strategy2.utils.parseRoute();
  assert.strictEqual(route.tabId, "events");
  assert.strictEqual(route.params.get("world"), "62");
  assert.strictEqual(route.params.get("map"), "1");
  assert.strictEqual(route.params.get("p"), "10");
});

QUnit.test("hash without params", function(assert) {
  window.location.hash = "#maps";
  const route = KC3Strategy2.utils.parseRoute();
  assert.strictEqual(route.tabId, "maps");
  assert.strictEqual(route.params.toString(), "");
});

QUnit.test("empty hash uses the default tab", function(assert) {
  window.location.hash = "";
  assert.strictEqual(KC3Strategy2.utils.parseRoute().tabId, "profile");
});

QUnit.test("search params are still read, hash wins", function(assert) {
  window.history.replaceState(null, "", "?view=saved&name=x#fleet?view=history&id=7");
  const route = KC3Strategy2.utils.parseRoute();
  assert.strictEqual(route.tabId, "fleet");
  assert.strictEqual(route.params.get("view"), "history");
  assert.strictEqual(route.params.get("id"), "7");
  assert.strictEqual(route.params.get("name"), "x");
});

QUnit.test("hashRoute builds the hash form", function(assert) {
  assert.strictEqual(KC3Strategy2.utils.hashRoute("maps"), "#maps");
  assert.strictEqual(
    KC3Strategy2.utils.hashRoute("fleet", { view: "history", id: 7 }),
    "#fleet?view=history&id=7"
  );
});
