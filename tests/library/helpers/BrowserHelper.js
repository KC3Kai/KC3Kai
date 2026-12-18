QUnit.module("BrowserHelper");

QUnit.test("Helpers > BrowserHelper > Firefox agents", (assert) => {
  assert.true(BrowserHelper.isFirefoxAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:142.0) Gecko/20100101 Firefox/142.0"));
  assert.true(BrowserHelper.isFirefoxAgent("Mozilla/5.0 (Android 14; Mobile; rv:142.0) Gecko/142.0 Firefox/142.0"));
});

QUnit.test("Helpers > BrowserHelper > other agents are Chrome", (assert) => {
  assert.false(BrowserHelper.isFirefoxAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 OPR/142.0.0.0"));
  assert.false(BrowserHelper.isFirefoxAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36"));
  assert.false(BrowserHelper.isFirefoxAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36 Edg/136.0.0.0"));
});

QUnit.test("Helpers > BrowserHelper > empty agent is Chrome", (assert) => {
  assert.false(BrowserHelper.isFirefoxAgent(""));
});

QUnit.test("Helpers > BrowserHelper > isFirefox uses navigator.userAgent", (assert) => {
  assert.strictEqual(BrowserHelper.isFirefox(), BrowserHelper.isFirefoxAgent(navigator.userAgent));
});
