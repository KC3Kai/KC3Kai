/* global KC3PanelApp */

(() => {
  "use strict";

  const store = KC3PanelApp.store;

  // #region CONSTANTS

  /** Milliseconds to wait for the next page change before the page is saved */
  const PAGE_SAVE_DELAY = 500;

  /** Use items that are gears in the game data: gear master id by use item id */
  const GEAR_ITEMS = {
    50: 42,
    51: 43,
    66: 145,
    67: 146,
    69: 150,
    76: 241,
  };

  /** The player can own these also as normal use items */
  const GEAR_ITEMS_DOUBLE = [
    50,
    51,
  ];

  /** Items of events, the first owned one shows; presents if there is none */
  const EVENT_ITEMS = [
    68,
    93,
    90,
    62,
    96,
    97,
    56,
  ];

  /** Count names of the items that are the sum of other items */
  const SUMS = {
    repair: [
      50,
      51,
    ],
    supply: [
      67,
      66,
      76,
      69,
    ],
    morale: [
      54,
      59,
      102,
    ],
    newTechMats: [
      71,
      100,
    ],
    allBlueprints: [
      58,
      74,
    ],
    reinforceExpansion: [
      64,
      105,
    ],
  };

  /** Resource name to the index in `hq.lastMaterial` */
  const RESOURCES = {
    fuel: 0,
    ammo: 1,
    steel: 2,
    bauxite: 3,
  };

  // #endregion CONSTANTS

  let saveTimer = 0;

  // #region VALUES

  const formatAll = (term, numbers) =>
    KC3Meta.term(term).format(numbers.map((number) => KC3Meta.formatNumber(number)));

  /** The amount from which the count gets the warning color. */
  const warnLimit = (max) => Math.floor(max * (ConfigManager.alert_rsc_cap / 100)) || Infinity;

  /**
   * Amount of a use item, also for the ones that are gears.
   * @param {number} id - use item id
   * @returns {number}
   */
  const itemCount = (id) => {
    const gearMasterId = GEAR_ITEMS[id];
    const owned = PlayerManager.getConsumableById(id) || 0;
    if (!gearMasterId) {
      return owned;
    }
    return KC3GearManager.count((gear) => gear.masterId === gearMasterId)
      + (GEAR_ITEMS_DOUBLE.includes(Number(id)) ? owned : 0);
  };

  // #endregion VALUES

  // #region VIEWS

  /** Counts with a limit: buckets, torches, materials and coins. */
  const limitedViews = () => {
    const items = PlayerManager.consumables;
    const count = (name) => items[name] || 0;
    const boxes = [
      count("furniture200"),
      count("furniture200") * 200,
      count("furniture400"),
      count("furniture400") * 400,
      count("furniture700"),
      count("furniture700") * 700,
    ];
    const coinsInBoxes = boxes[1] + boxes[3] + boxes[5];
    const hardMedals = count("firstClassMedals");
    const medals = count("medals");
    const presents = count("presents");
    const screwsMore = presents + medals * 4 + hardMedals * 10;
    const devmatsMore = presents * 3 + hardMedals * 10;
    const view = (name, max, title) => ({
      text: String(KC3Meta.formatNumber(count(name))),
      isHardCap: items[name] >= warnLimit(max),
      title,
    });
    const screwsTitle = formatAll("ConsumablesScrewExchanges", [
      hardMedals,
      hardMedals * 10,
      medals,
      medals * 4,
      presents,
      presents,
      screwsMore,
      screwsMore + count("screws"),
    ]);
    return {
      buckets: view("buckets", PlayerManager.maxConsumable),
      torch: view("torch", PlayerManager.maxConsumable),
      devmats: view("devmats", PlayerManager.maxConsumable, formatAll("ConsumablesDevmatExchanges", [
        hardMedals,
        hardMedals * 10,
        presents,
        presents * 3,
        devmatsMore,
        devmatsMore + count("devmats"),
      ])),
      screws: view("screws", PlayerManager.maxConsumable,
        `${screwsTitle}\n(${KC3Meta.useItemName(104)} x${count("arsenalMaterial")})`),
      fcoin: view("fcoin", PlayerManager.maxCoin, formatAll("ConsumablesFCoinBoxes", [
        ...boxes,
        coinsInBoxes,
        coinsInBoxes + count("fcoin"),
      ])),
      sumFCoin: Object.assign(view("fcoin", PlayerManager.maxCoin, KC3Meta.useItemName(44)), {
        text: String(KC3Meta.formatNumber(count("fcoin") + coinsInBoxes)),
      }),
    };
  };

  /**
   * Fuel, ammo, steel and bauxite, with the time until the natural regeneration stops.
   * @returns {Object} views by resource name
   */
  const resourceViews = () => {
    const materials = PlayerManager.hq.lastMaterial;
    if (!Array.isArray(materials)) {
      return {};
    }
    const regenCap = PlayerManager.hq.getRegenCap();
    const capText = `➤${KC3Meta.formatNumber(regenCap)}`;
    return Object.fromEntries(Object.entries(RESOURCES).map(([name, index]) => {
      const amount = materials[index];
      const isRegenCap = amount >= regenCap;
      // Every 3 minutes: +3, bauxite +1
      const ticks = name === "bauxite" ? regenCap - amount : Math.ceil((regenCap - amount) / 3);
      return [name, {
        text: String(KC3Meta.formatNumber(amount)),
        isRegenCap,
        isHardCap: amount >= warnLimit(PlayerManager.maxResource),
        title: isRegenCap ? capText : `${String(ticks * 180).toHHMMSS()} ${capText}`,
      }];
    }));
  };

  const sumTitle = (ids) => ids
    .map((id) => `x${itemCount(id)} ${KC3Meta.useItemName(id)}`)
    .join(" +\n");

  /** The items that can be exchanged or used, by use item id: `item58`, and the sums by name. */
  const itemViews = () => {
    const items = PlayerManager.consumables;
    const eventItem = EVENT_ITEMS.find((id) => PlayerManager.getConsumableById(id) > 0) || 56;
    const shogoMedals = items.shogoMedalHard
      || items.shogoMedalNormal
      || items.shogoMedalEasy
      || items.shogoMedalCasual
      || 0;
    const sums = Object.entries(SUMS).map(([name, ids]) => [name, {
      text: String(ids.map(itemCount).sumValues()),
      title: sumTitle(ids),
    }]);
    return Object.assign(Object.fromEntries(sums), {
      eventItemOrPresent: {
        text: String(itemCount(eventItem)),
        title: KC3Meta.useItemName(eventItem),
        icon: KC3Meta.useitemIcon(eventItem, 1),
      },
      eventMedals: {
        text: String(items.firstClassMedals || 0),
        title: [
          `x${items.firstClassMedals || 0} ${KC3Meta.useItemName(61)}`,
          `x${items.straitMedal || 0} ${KC3Meta.useItemName(79)}`,
          `x${shogoMedals} ${KC3Meta.useItemName(81)}`,
        ].join("\n"),
      },
      sumScrews: {
        text: String(itemCount(4) + itemCount(60) + itemCount(57) * 4),
        title: KC3Meta.useItemName(4),
      },
    });
  };

  // #endregion VIEWS

  // #region EVENTS

  KC3PanelApp.handlers.Consumables = () => {
    KC3PanelApp.tooltips.close(".consumables");
    if (!KC3Meta.isDuringFoodEvent() && ConfigManager.hqInfoPage > ConfigManager.getMaxHqInfoPage()) {
      ConfigManager.scrollHqInfoPage();
    }
    store.consumables = Object.assign({ page: ConfigManager.hqInfoPage || 1 },
      limitedViews(), resourceViews(), itemViews());
  };

  /**
   * View of one use item, for the items without a special rule.
   * @param {number} id - use item id
   * @returns {{text: string, title: string}}
   */
  KC3PanelApp.useItemView = (id) => ({
    text: String(itemCount(id)),
    title: KC3Meta.useItemName(id),
  });

  /** Save the shown page. Other pages can change the config, so load it first. */
  const savePage = () => {
    ConfigManager.loadIfNecessary();
    ConfigManager.hqInfoPage = store.consumables.page;
    ConfigManager.save();
  };

  /**
   * Go to the next or the previous page of the consumables box. Only the page changes, not the counts.
   * @param {number} direction - 1 or -1
   */
  KC3PanelApp.stepConsumablesPage = (direction) => {
    const pageCount = ConfigManager.getMaxHqInfoPage() + (KC3Meta.isDuringFoodEvent() ? 1 : 0);
    const page = ((store.consumables.page || 1) + direction).wrap(1, pageCount);
    KC3PanelApp.tooltips.close(".consumables");
    ConfigManager.hqInfoPage = page;
    store.consumables = Object.assign({}, store.consumables, { page });
    clearTimeout(saveTimer);
    saveTimer = setTimeout(savePage, PAGE_SAVE_DELAY);
  };

  KC3PanelApp.handlers.ShipSlots = () => {
    const count = KC3ShipManager.count();
    const left = KC3ShipManager.max - count;
    store.slots = Object.assign({}, store.slots, {
      ships: {
        count,
        max: KC3ShipManager.max,
        isDanger: left < 5,
        isFull: left <= 0,
        title: `❤ ${KC3ShipManager.count((ship) => !!ship.lock)}`,
      },
    });
  };

  KC3PanelApp.handlers.GearSlots = () => {
    const count = KC3GearManager.countNonUseitem();
    const left = KC3GearManager.max - count;
    store.slots = Object.assign({}, store.slots, {
      gears: {
        count,
        max: KC3GearManager.max,
        isDanger: left < 20,
        isFull: left <= 3,
        title: `Σ ${KC3GearManager.count()}\n❤ ${KC3GearManager.count((gear) => !!gear.lock)}`,
      },
    });
  };

  // #endregion EVENTS
})();
