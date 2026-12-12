(() => {
  "use strict";
  /* global KC3Strategy2 */

  const rangeText = (rangeArr) => (rangeArr[0] === rangeArr[1] ? String(rangeArr[0]) : rangeArr.join(" ~ "));
  const itemNameTip = (id, name) => `[${id}] ${name}`;

  /** Test item view: ship, equipment and current fleet status. */
  const buildTestItem = (test) => {
    const item = {
      key: [test.shipId, test.equipment.join("_"), test.moraleRange.join("_"), test.accuracy].join("-"),
      impossible: false,
      wrongMorale: false,
      active: false,
    };
    // Generate ship info
    const shipId = test.shipId;
    const shipName = KC3Meta.shipName(shipId);
    const ownedShips = KC3ShipManager.find((a) => a.masterId == shipId);
    item.ship = {
      id: shipId,
      icon: KC3Meta.shipIcon(shipId),
      name: shipName,
      tip: itemNameTip(shipId, shipName),
    };
    item.requestedLevel = rangeText(test.lvlRange);
    if (ownedShips.length > 0) {
      item.ownedLevel = ownedShips.map((a) => a.level).join(", ");
      // check if owned are within requested level range
      if (ownedShips.some((ship) => ship.level >= test.lvlRange[0] && ship.level <= test.lvlRange[1])) {
        item.shipStatus = "Good to go!";
      } else {
        item.shipStatus = "You own this remodel, but not correct level";
        item.impossible = true;
      }
    } else {
      item.ownedLevel = "/";
      if (KC3ShipManager.find((ship) => RemodelDb.originOf(ship.masterId) == RemodelDb.originOf(shipId)).length > 0) {
        item.shipStatus = "You own this ship, but not this remodel";
      } else {
        item.shipStatus = "You don't own this ship";
      }
      item.impossible = true;
    }
    // Generate equipment info
    const requiredCount = {};
    item.gearStatus = "Good to go!";
    item.gears = test.equipment.map((gearId) => {
      // Tests can name gear newer than the cached master data
      const masterGear = KC3Master.slotitem(gearId) || { api_name: "", api_type: [] };
      const gearName = KC3Meta.gearName(masterGear.api_name) || KC3Meta.term("Unknown");
      const ownedGear = KC3GearManager.find((a) => a.masterId == gearId);
      requiredCount[gearId] = (requiredCount[gearId] || 0) + 1;
      if (ownedGear.length < requiredCount[gearId]) {
        item.gearStatus = "Missing some equipment";
        item.impossible = true;
      }
      return {
        id: gearId,
        icon: masterGear.api_type[3] ? KC3Meta.itemIcon(masterGear.api_type[3]) : "/assets/img/ui/empty.png",
        name: gearName,
        tip: itemNameTip(gearId, gearName),
        owned: `Owned: x${ownedGear.length}`,
      };
    });
    // Generate morale info
    item.morale = `Morale: ${rangeText(test.moraleRange)}`;
    if (test.accuracy) {
      item.accuracy = `${test.accuracy > 0 ? "Total Radar Accuracy Required:" : "203mm Total Accuracy Penalty Required:"} ${test.accuracy}`;
    }
    // Current fleet status, assuming 1st fleet will be sortied to test
    const fleetStatus = Math.max(...PlayerManager.fleets[0].ship().map(
      (ship) => TsunDBSubmission.checkGunFitTestRequirements(ship, test)
    ));
    if (fleetStatus === -1) {
      item.fleetStatus = "In fleet but wrong morale";
      item.wrongMorale = true;
    } else if (fleetStatus === 0) {
      item.fleetStatus = "First fleet ready!";
      item.active = true;
    }
    return item;
  };

  KC3Strategy2.components.Gunfits = KC3Strategy2.loadComponent(
    "components/gunfits/gunfits.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
      },
      data: () => ({
        settingDisabled: !(ConfigManager.TsunDBSubmissionExtra_enabled && ConfigManager.TsunDBSubmission_enabled),
        items: [],
      }),
      mounted() {
        this.tests = localStorage.tsundb_gunfits !== undefined
          ? JSON.parse(localStorage.tsundb_gunfits).tests
          : [];
        this.cancelLoad = KC3Strategy2.utils.afterPaint(() => {
          KC3ShipManager.load();
          KC3GearManager.load();
          PlayerManager.loadFleets();
          this.showTests();
          TsunDBSubmission.updateGunfitsIfNeeded((data) => {
            if (this.unmounted) return;
            this.tests = data;
            console.debug("Latest gunfits tests updated", data);
            this.showTests();
          });
        });
      },
      beforeUnmount() {
        this.cancelLoad();
        this.unmounted = true;
        $(this.$el).hideChildrenTooltips();
      },
      methods: {
        showTests() {
          this.items = (this.tests || []).filter((test) => test.active).map(buildTestItem);
          this.$nextTick(() => $(this.$el).find(".box_tests").createChildrenTooltips());
        },
        openShip(shipId) {
          KC3Strategy2.utils.gotoPage("mstship", { id: shipId });
        },
        openGear(gearId) {
          KC3Strategy2.utils.gotoPage("mstgear", { id: gearId });
        },
      },
    }
  );
})();
