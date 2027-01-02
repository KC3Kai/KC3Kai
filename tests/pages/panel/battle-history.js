/* global KC3PanelApp */
(() => {
  "use strict";

  const { store, battleHistory } = KC3PanelApp;

  let isListScrolling = false;

  // Parts of the page that the history calls
  KC3PanelApp.tooltips = { close() {} };
  KC3PanelApp.fleetSelect = { canListScroll: () => isListScrolling };

  const battleView = (name, values) => Object.assign({ name, mode: "battle", night: { canSimulate: true } }, values);

  /** Go to the next node, as `CompassResult` does. */
  const nextNode = (view) => {
    battleHistory.keepBattle();
    battleHistory.goLive();
    store.sortie = { nodes: store.sortie.nodes.concat({}) };
    store.battle = view;
  };

  const raid = (name, isShown) => {
    const view = battleView(name, { isAirRaid: true });
    battleHistory.keepRaid(store.sortie.nodes.length - 1, () => view, {});
    if (isShown) {
      store.battle = view;
    }
  };

  const shown = () => battleHistory.view().name;

  /** Names of the views from the live one back to the first one. */
  const namesBack = () => {
    const names = [
      shown(),
    ];
    for (let count = 0; count < 20; count += 1) {
      battleHistory.step(-1);
      names.push(shown());
    }
    return names.filter((name, index) => name !== names[index - 1]);
  };

  QUnit.module("panel > battle history", {
    beforeEach() {
      isListScrolling = false;
      store.sortie = { nodes: [] };
      store.battle = { mode: "", night: {} };
      battleHistory.goLive();
      // A: battle, B: raid and battle, C: only a raid, D: live battle with a raid before it
      nextNode(battleView("A"));
      nextNode(battleView("B"));
      raid("B raid");
      nextNode({ name: "C", mode: "resource", night: {} });
      raid("C raid", true);
      nextNode(battleView("D"));
      raid("D raid");
    },
  });

  QUnit.test("the live view shows at first", (assert) => {
    assert.strictEqual(shown(), "D");
    store.battle = battleView("D night");
    assert.strictEqual(shown(), "D night");
  });

  QUnit.test("click on a node with only a battle", (assert) => {
    battleHistory.select(0);
    assert.strictEqual(shown(), "A");
    battleHistory.select(0);
    assert.strictEqual(shown(), "A");
  });

  QUnit.test("click on a node with a raid and a battle", (assert) => {
    battleHistory.select(1);
    assert.strictEqual(shown(), "B");
    battleHistory.select(1);
    assert.strictEqual(shown(), "B raid");
    battleHistory.select(1);
    assert.strictEqual(shown(), "B");
  });

  QUnit.test("click on a node with only a raid", (assert) => {
    battleHistory.select(2);
    assert.strictEqual(shown(), "C raid");
  });

  QUnit.test("click on the newest node goes back to live, then shows its raid", (assert) => {
    battleHistory.select(0);
    battleHistory.select(3);
    assert.strictEqual(shown(), "D");
    assert.strictEqual(store.battleSelection, null);
    battleHistory.select(3);
    assert.strictEqual(shown(), "D raid");
    battleHistory.select(3);
    assert.strictEqual(store.battleSelection, null);
  });

  QUnit.test("click on an empty circle does nothing", (assert) => {
    battleHistory.select(0);
    battleHistory.select(7);
    assert.strictEqual(shown(), "A");
    assert.notOk(battleHistory.isViewable(7));
  });

  QUnit.test("the wheel goes through all views in time order", (assert) => {
    assert.deepEqual(namesBack(), [
      "D",
      "D raid",
      "C raid",
      "B",
      "B raid",
      "A",
    ]);
    battleHistory.onWheel({ deltaY: 100 });
    assert.strictEqual(shown(), "B raid");
    for (let count = 0; count < 20; count += 1) {
      battleHistory.onWheel({ deltaY: 100 });
    }
    assert.strictEqual(store.battleSelection, null);
  });

  QUnit.test("the wheel scrolls a list first, and ignores a sideways wheel", (assert) => {
    isListScrolling = true;
    battleHistory.onWheel({ deltaY: -100 });
    assert.strictEqual(shown(), "D");
    isListScrolling = false;
    battleHistory.onWheel({ deltaY: 0 });
    assert.strictEqual(shown(), "D");
  });

  QUnit.test("a raid that is the live view has one step", (assert) => {
    nextNode(battleView("E"));
    raid("E raid", true);
    battleHistory.step(-1);
    assert.strictEqual(shown(), "D");
  });

  QUnit.test("a node without a battle yet is not kept", (assert) => {
    nextNode({ name: "E", mode: "encounters", night: {} });
    nextNode(battleView("F"));
    assert.notOk(battleHistory.isViewable(4));
  });

  QUnit.test("the past node is the one that shows, also for its raid", (assert) => {
    const { nodes } = store.sortie;
    assert.strictEqual(battleHistory.pastNode(), null);
    battleHistory.select(1);
    assert.strictEqual(battleHistory.pastNode(), nodes[1]);
    battleHistory.select(1);
    assert.strictEqual(battleHistory.pastNode(), nodes[1]);
    // The raid of the newest node is not a past node
    battleHistory.step(1);
    battleHistory.select(3);
    battleHistory.select(3);
    assert.strictEqual(shown(), "D raid");
    assert.strictEqual(battleHistory.pastNode(), null);
  });

  QUnit.test("no simulator for a past battle", (assert) => {
    battleHistory.select(0);
    assert.strictEqual(battleHistory.view().night.canSimulate, false);
    battleHistory.goLive();
    assert.strictEqual(battleHistory.view().night.canSimulate, true);
  });

  QUnit.test("without nodes, for example in PvP", (assert) => {
    store.sortie = { nodes: [] };
    store.battle = battleView("PvP");
    battleHistory.keepBattle();
    battleHistory.step(-1);
    battleHistory.select(0);
    assert.strictEqual(shown(), "PvP");
  });

  QUnit.test("a language change makes new texts for all views, but keeps their other values", (assert) => {
    let word = "old";
    let count = 7;
    const make = (values) => () => Object.assign(
      { mode: "battle", night: {}, rating: { title: word, opacity: 0.5 }, planes: [{ title: word, before: count }] },
      values
    );
    store.sortie = { nodes: [{}] };
    battleHistory.setLive(make({ enemy: { ships: [1] } }));
    battleHistory.updateLive(({ rating }) => ({ rating: Object.assign({}, rating, { opacity: 1 }) }));
    battleHistory.keepRaid(0, make({ isAirRaid: true }), {});
    nextNode(null);
    battleHistory.setLive(make({}));

    word = "new";
    count = 99;
    battleHistory.updateTexts();
    const [node] = store.sortie.nodes;
    assert.deepEqual(node.battle.rating, { title: "new", opacity: 1 }, "kept battle, also its second step");
    assert.deepEqual(node.battle.enemy.ships, [1]);
    assert.strictEqual(node.raid.view.rating.title, "new", "air raid");
    assert.deepEqual(store.battle.planes, [{ title: "new", before: 7 }], "live view: the number stays");
  });
})();
