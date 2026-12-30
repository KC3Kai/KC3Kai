(() => {
  "use strict";

  /** The open submenu: right of the items, which are from x = 0 to 100 */
  const SUBMENU_RECT = { left: 100, top: 0, right: 200, bottom: 200 };

  const { setTimeout: realSetTimeout, clearTimeout: realClearTimeout } = window;

  let pending = null;

  /** Let the delay pass. */
  const runTimer = () => {
    const action = pending;
    pending = null;
    if (action) {
      action();
    }
  };

  /**
   * A menu that writes its calls to `opened`.
   * @param {Object} [options] - other options of HoverMenu.create
   */
  const createMenu = (options) => {
    const opened = [];
    const menu = HoverMenu.create(Object.assign({
      getSubmenuRect: () => SUBMENU_RECT,
      onOpen: (item) => opened.push(item),
      onClose: () => opened.push("closed"),
    }, options));
    return { menu, opened };
  };

  /** Move the mouse, one event each 10 ms. */
  const move = (menu, item, points, timeStart = 0) => points.forEach(([clientX, clientY], index) => {
    menu.follow(item, { clientX, clientY, timeStamp: timeStart + index * 10 });
  });

  QUnit.module("helpers > HoverMenu", {
    beforeEach() {
      pending = null;
      window.setTimeout = (action) => {
        pending = action;
        return 1;
      };
      window.clearTimeout = () => {
        pending = null;
      };
    },
    afterEach() {
      window.setTimeout = realSetTimeout;
      window.clearTimeout = realClearTimeout;
    },
  });

  QUnit.test("the first item opens at once, and only one time", (assert) => {
    const { menu, opened } = createMenu();
    move(menu, "a", [[20, 15], [21, 15]]);
    assert.deepEqual(opened, ["a"]);
  });

  QUnit.test("another item does not open on the way to the submenu", (assert) => {
    const { menu, opened } = createMenu();
    move(menu, "a", [[20, 15], [30, 25]]);
    move(menu, "b", [[40, 40], [50, 55]], 20);
    menu.hold();
    runTimer();
    assert.deepEqual(opened, ["a"], "the submenu is outside of the item");

    move(menu, "a", [[20, 15], [30, 25]], 1000);
    move(menu, "b", [[40, 40], [50, 55]], 1020);
    move(menu, "a", [[110, 140]], 1040);
    runTimer();
    assert.deepEqual(opened, ["a"], "the submenu is inside the item");
  });

  QUnit.test("a vertical step in a diagonal move does not open another item", (assert) => {
    const { menu, opened } = createMenu();
    move(menu, "a", [[20, 30], [21, 31], [22, 33]]);
    move(menu, "b", [[23, 35], [23, 36], [24, 37], [24, 38]], 30);
    assert.deepEqual(opened, ["a"]);
  });

  QUnit.test("an item opens at once if the mouse does not go to the submenu", (assert) => {
    const { menu, opened } = createMenu();
    move(menu, "a", [[20, 15], [20, 25]]);
    move(menu, "b", [[20, 40]], 20);
    assert.deepEqual(opened, ["a", "b"], "down");

    move(menu, "b", [[80, 40]], 500);
    move(menu, "c", [[60, 75]], 510);
    assert.deepEqual(opened, ["a", "b", "c"], "to the left");
  });

  QUnit.test("the margin makes the target of a small submenu larger", (assert) => {
    const getSubmenuRect = () => ({ left: 100, top: 0, right: 200, bottom: 40 });
    const points = [[40, 20], [50, 30], [60, 40]];

    const small = createMenu({ getSubmenuRect });
    move(small.menu, "a", points.slice(0, 1));
    move(small.menu, "b", points.slice(1), 10);
    assert.deepEqual(small.opened, ["a", "b"], "default margin");

    const large = createMenu({ getSubmenuRect, margin: 40 });
    move(large.menu, "a", points.slice(0, 1));
    move(large.menu, "b", points.slice(1), 10);
    assert.deepEqual(large.opened, ["a"], "larger margin");
  });

  QUnit.test("another item does not open on the way to a submenu below", (assert) => {
    const getSubmenuRect = () => ({ left: 0, top: 60, right: 200, bottom: 200 });

    const down = createMenu({ getSubmenuRect });
    move(down.menu, "a", [[30, 15], [35, 25]]);
    move(down.menu, "b", [[45, 40], [50, 50]], 20);
    down.menu.hold();
    runTimer();
    assert.deepEqual(down.opened, ["a"], "down");

    const side = createMenu({ getSubmenuRect });
    move(side.menu, "a", [[30, 15], [60, 15]]);
    move(side.menu, "b", [[80, 15]], 20);
    assert.deepEqual(side.opened, ["a", "b"], "to the side");

    const up = createMenu({ getSubmenuRect });
    move(up.menu, "a", [[30, 50], [30, 40]]);
    move(up.menu, "b", [[30, 20]], 20);
    assert.deepEqual(up.opened, ["a", "b"], "up");

    const outside = createMenu({ getSubmenuRect });
    move(outside.menu, "a", [[150, 15], [180, 18]]);
    move(outside.menu, "b", [[210, 21]], 20);
    assert.deepEqual(outside.opened, ["a", "b"], "past the end of the submenu");
  });

  QUnit.test("an item opens at once if there is no submenu", (assert) => {
    const { menu, opened } = createMenu({ getSubmenuRect: () => null });
    move(menu, "a", [[20, 15], [30, 25]]);
    move(menu, "b", [[40, 40]], 20);
    assert.deepEqual(opened, ["a", "b"]);
  });

  QUnit.test("an item opens after the delay if the mouse stops on it", (assert) => {
    const { menu, opened } = createMenu();
    move(menu, "a", [[20, 15], [30, 25]]);
    move(menu, "b", [[40, 40]], 20);
    // The browser repeats the last position when the page changes
    move(menu, "b", [[40, 40]], 300);
    assert.deepEqual(opened, ["a"]);
    runTimer();
    assert.deepEqual(opened, ["a", "b"]);
  });

  QUnit.test("the space between two items keeps the wait", (assert) => {
    const { menu, opened } = createMenu();
    move(menu, "a", [[20, 15], [30, 25]]);
    move(menu, undefined, [[35, 30]], 20);
    assert.equal(pending, null, "no item waits");

    move(menu, "b", [[40, 40]], 30);
    pending = null;
    move(menu, undefined, [[50, 52]], 40);
    assert.ok(pending, "the wait starts again");
    assert.deepEqual(opened, ["a"]);
    runTimer();
    assert.deepEqual(opened, ["a", "b"]);
  });

  QUnit.test("the way back from the submenu opens an item at once", (assert) => {
    const { menu, opened } = createMenu();
    move(menu, "a", [[20, 15], [90, 15]]);
    menu.hold();
    // Right of the first positions, but it comes from the submenu
    move(menu, "b", [[95, 40]], 60);
    assert.deepEqual(opened, ["a", "b"]);
  });

  QUnit.test("the menu closes after the delay, and not if the mouse comes back", (assert) => {
    const { menu, opened } = createMenu();
    move(menu, "a", [[20, 15]]);
    menu.leave();
    menu.hold();
    runTimer();
    assert.deepEqual(opened, ["a"]);

    menu.leave();
    assert.deepEqual(opened, ["a"]);
    runTimer();
    assert.deepEqual(opened, ["a", "closed"]);

    move(menu, "a", [[20, 15]], 5000);
    assert.deepEqual(opened, ["a", "closed", "a"], "the same item opens again");
  });

  QUnit.test("reset forgets the open item and stops the wait", (assert) => {
    const { menu, opened } = createMenu();
    move(menu, "a", [[20, 15], [30, 25]]);
    move(menu, "b", [[40, 40]], 20);
    menu.reset();
    runTimer();
    assert.deepEqual(opened, ["a"]);
    move(menu, "b", [[40, 40]], 30);
    assert.deepEqual(opened, ["a", "b"]);
  });
})();
