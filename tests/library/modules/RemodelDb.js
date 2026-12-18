QUnit.module("RemodelDb Module");

(function() {
	var master = { api_mst_ship: [1, 2], api_mst_shipupgrade: [1] };
	var same = { shipCount: 2, upgradeCount: 1, rulesVersion: RemodelDb.rulesVersion };
	var needsUpdate = function(db) {
		var x = $.extend(true, {}, RemodelDb, { _db: db });
		return x.requireUpdate(master, false);
	};

	QUnit.test("Module > RemodelDb > same version keeps table", function(assert) {
		assert.strictEqual(needsUpdate($.extend({ kc3Version: RemodelDb.currentVersion() }, same)), false);
	});

	QUnit.test("Module > RemodelDb > new version rebuilds", function(assert) {
		assert.strictEqual(needsUpdate($.extend({ kc3Version: "0.0.1" }, same)), true);
	});

	QUnit.test("Module > RemodelDb > old table rebuilds", function(assert) {
		assert.strictEqual(needsUpdate($.extend({}, same)), true);
	});

	QUnit.test("Module > RemodelDb > count change rebuilds", function(assert) {
		assert.strictEqual(needsUpdate($.extend({ kc3Version: RemodelDb.currentVersion() }, same, { shipCount: 3 })), true);
	});

	QUnit.test("Module > RemodelDb > rules change rebuilds", function(assert) {
		assert.strictEqual(needsUpdate($.extend({ kc3Version: RemodelDb.currentVersion() }, same, { rulesVersion: 1 })), true);
		// $.extend skips undefined values, so delete the key for a table from before rulesVersion
		var noRules = $.extend({ kc3Version: RemodelDb.currentVersion() }, same);
		delete noRules.rulesVersion;
		assert.strictEqual(needsUpdate(noRules), true);
	});
})();
