QUnit.module("ship list utils");

const Utils = KC3Strategy2.shipListUtils;

const ORDER = [
  "id",
  "img",
  "lock",
  "class",
  "name",
  "ribbon",
  "sortno",
  "type",
  "lv",
  "hp",
];

const MOVABLE = [
  "class",
  "name",
  "type",
  "lv",
  "hp",
];

QUnit.test("movableColumns leaves out the fixed columns and the rest of the name block", (assert) => {
  assert.deepEqual(Utils.movableColumns(ORDER), MOVABLE);
});

QUnit.test("mergeColumnsOrder gives the default order for damaged data", (assert) => {
  [
    undefined,
    null,
    "lv",
    {},
    [],
  ].forEach((saved) => {
    assert.deepEqual(Utils.mergeColumnsOrder(ORDER, saved), MOVABLE, JSON.stringify(saved));
  });
});

QUnit.test("mergeColumnsOrder skips unknown, fixed and double names", (assert) => {
  const saved = [
    "hp",
    "x",
    "hp",
    "id",
    "name",
    "class",
    "type",
    "lv",
  ];
  assert.deepEqual(Utils.mergeColumnsOrder(ORDER, saved), [
    "hp",
    "name",
    "class",
    "type",
    "lv",
  ]);
});

QUnit.test("mergeColumnsOrder puts a missing column after its default neighbor, or first", (assert) => {
  assert.deepEqual(
    Utils.mergeColumnsOrder(ORDER, [
      "hp",
      "name",
      "class",
      "type",
    ]),
    [
      "hp",
      "name",
      "class",
      "type",
      "lv",
    ]
  );
  assert.deepEqual(
    Utils.mergeColumnsOrder(ORDER, [
      "hp",
      "lv",
      "type",
      "name",
    ]),
    [
      "class",
      "hp",
      "lv",
      "type",
      "name",
    ]
  );
});

QUnit.test("moveColumn puts a column before or after another one", (assert) => {
  assert.deepEqual(Utils.moveColumn(MOVABLE, "hp", "class", false), [
    "hp",
    "class",
    "name",
    "type",
    "lv",
  ]);
  assert.deepEqual(Utils.moveColumn(MOVABLE, "class", "type", true), [
    "name",
    "type",
    "class",
    "lv",
    "hp",
  ]);
  assert.deepEqual(MOVABLE[0], "class", "the given array does not change");
});

QUnit.test("moveColumn keeps the order for a drop at the same place", (assert) => {
  assert.deepEqual(Utils.moveColumn(MOVABLE, "lv", "lv", true), MOVABLE);
  assert.deepEqual(Utils.moveColumn(MOVABLE, "lv", "type", true), MOVABLE);
  assert.deepEqual(Utils.moveColumn(MOVABLE, "lv", "hp", false), MOVABLE);
});

QUnit.test("fullColumnsOrder adds the fixed columns and the name block", (assert) => {
  assert.deepEqual(
    Utils.fullColumnsOrder(ORDER, [
      "hp",
      "name",
      "class",
      "type",
      "lv",
    ]),
    [
      "id",
      "img",
      "lock",
      "hp",
      "name",
      "ribbon",
      "sortno",
      "class",
      "type",
      "lv",
    ]
  );
});

QUnit.test("the class sorter uses the class name in both directions", (assert) => {
  const ships = [
    { id: 1, ctype: 1, className: "Yamato", sortno: 1, level: 1 },
    { id: 2, ctype: 2, className: "Akagi", sortno: 2, level: 1 },
    { id: 3, ctype: 3, className: "Kongou", sortno: 3, level: 1 },
  ];
  const sortedNames = (reverse, mode) => ships.slice()
    .sort(Utils.makeComparator([{ name: "ctype", reverse }], { equip: 0 }, mode))
    .map((ship) => ship.className);
  [
    "ships",
    "locking",
  ].forEach((mode) => {
    assert.deepEqual(sortedNames(false, mode), [
      "Akagi",
      "Kongou",
      "Yamato",
    ], mode);
    assert.deepEqual(sortedNames(true, mode), [
      "Yamato",
      "Kongou",
      "Akagi",
    ], mode);
  });
});
