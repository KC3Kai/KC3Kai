/* global KC3PanelApp */
(() => {
  "use strict";

  /** The HP view of a ship with these HP values and a maximum of 40. */
  const hpView = (hp, hpAfter) => {
    window.KC3ShipManager = {
      get: () => ({
        rosterId: 1,
        hp: [hp, 40],
        afterHp: [hpAfter, 40],
        level: 1,
        morale: 49,
        exp: [0, 100, 0],
        slotnum: 0,
        ex_item: 0,
        master: () => ({ api_fuel_max: 10, api_bull_max: 10 }),
        name: () => "",
        stype: () => "",
        stypeTitle: () => "",
        shipIcon: () => "",
        ribbonType: () => "",
        isMarried: () => false,
        onFleet: () => 1,
        overkillTaihaRate: () => 0,
        repairTime: () => ({ docking: 0, akashi: 0 }),
        calcResupplyCost: () => ({ fuel: 0, ammo: 0, bauxite: 0 }),
        exItem: () => ({ exists: () => false }),
      }),
    };
    return KC3PanelApp.shipView(1).hp;
  };

  QUnit.module("panel > ship view");

  QUnit.test("the HP bar of a sunk ship is empty, its text keeps the negative HP", (assert) => {
    const hp = hpView(-541, -541);
    assert.strictEqual(hp.ratio, 0, "CSS ignores a negative width");
    assert.strictEqual(hp.state, "hp_taiha");
    assert.strictEqual(hp.text, "-541");
  });

  QUnit.test("the HP bar of a ship that sank before the night battle is empty", (assert) => {
    const hp = hpView(-5, -30);
    assert.strictEqual(hp.ratio, 0);
    assert.strictEqual(hp.afterRatio, 0);
    assert.strictEqual(hp.text, "-5");
    assert.strictEqual(hp.differenceText, "");
  });

  QUnit.test("a ship that the battle sinks keeps the bar of its HP before the battle", (assert) => {
    const hp = hpView(20, -10);
    assert.strictEqual(hp.ratio, 0.5);
    assert.strictEqual(hp.afterRatio, 0);
    assert.strictEqual(hp.differenceText, "-30");
  });
})();
