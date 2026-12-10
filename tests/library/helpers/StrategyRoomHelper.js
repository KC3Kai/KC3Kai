QUnit.module("StrategyRoomHelper");

(function() {
	var r = function(tabPath, version) {
		return StrategyRoomHelper.resolvePath(tabPath, version);
	};
	var SR2 = "pages/strategy2/strategy2.html";

	QUnit.test("Helpers > StrategyRoomHelper > no version opens SR1", function(assert) {
		assert.strictEqual(r("mstship-5", undefined), "pages/strategy/strategy.html#mstship-5");
		assert.strictEqual(r("mstship-5", "1"), "pages/strategy/strategy.html#mstship-5");
	});

	QUnit.test("Helpers > StrategyRoomHelper > plain page", function(assert) {
		assert.strictEqual(r("akashi", "2"), SR2 + "#akashi");
	});

	QUnit.test("Helpers > StrategyRoomHelper > ship and gear id", function(assert) {
		assert.strictEqual(r("mstship-5", "2"), SR2 + "#mstship?id=5");
		assert.strictEqual(r("mstgear-7", "2"), SR2 + "#mstgear?id=7");
	});

	QUnit.test("Helpers > StrategyRoomHelper > encounters", function(assert) {
		assert.strictEqual(r("encounters-7-2-0-3", "2"), SR2 + "#encounters?world=7&map=2&clear=0&diff=3");
	});

	QUnit.test("Helpers > StrategyRoomHelper > unknown values dropped", function(assert) {
		assert.strictEqual(r("profile-x", "2"), SR2 + "#profile");
	});
})();
