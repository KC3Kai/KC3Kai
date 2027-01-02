/* global KC3PanelApp */

/** Improvement of gears by Akashi. */
(() => {
  "use strict";

  const { handlers, activity, services } = KC3PanelApp;

  // #region CONSTANTS

  /** Material names with the end of their API keys */
  const REQUIREMENTS = [
    { name: "fuel", key: "fuel" },
    { name: "ammo", key: "bull" },
    { name: "steel", key: "steel" },
    { name: "bauxite", key: "bauxite" },
  ];

  const KIT_REQUIREMENTS = [
    { name: "devmats", icon: "devmat", key: "buildkit" },
    { name: "screws", icon: "screws", key: "remodelkit" },
  ];

  // #endregion CONSTANTS

  // #region VIEWS

  /** Assistant ship and the materials of the player, the same in all remodel boxes. */
  const commonView = (shipId) => {
    const assistantId = shipId || PlayerManager.fleets[0].ship(0).masterId;
    const { screws, devmats, arsenalMaterial } = PlayerManager.consumables;
    return {
      shipId: assistantId,
      shipIcon: KC3Meta.shipIcon(assistantId, undefined, false),
      shipName: KC3Meta.shipName(assistantId),
      screws,
      devmats,
      arsenalMaterial: arsenalMaterial || 0,
    };
  };

  /**
   * One gear.
   * @param {number} masterId
   * @param {Object} [options]
   * @param {Object} [options.recipe] - recipe of the API; without it no needs show
   * @param {number} [options.stars] - without it no star box shows
   * @param {number} [options.akashiId] - assistant for the success rate
   * @returns {Object}
   */
  const itemView = (masterId, { recipe, stars, akashiId } = {}) => {
    const master = KC3Master.slotitem(masterId);
    const kitCount = (type, key) => recipe[`api_${type}_${key}`] || 0;
    return {
      masterId,
      name: KC3Meta.gearName(master.api_name),
      icon: KC3Meta.itemIcon(master.api_type[3]),
      iconTitle: recipe && recipe.api_id ? String(recipe.api_id) : `[${masterId}]`,
      images: [
        services.gameUrl("/kcs2/resources" + KC3Master.png_file(masterId, "item_on", "slot")),
      ],
      info: master.api_info || "",
      stars,
      successRate: (akashiId && KC3Meta.akashiRemodelSuccessRate(akashiId, stars)) || null,
      typeClass: recipe && recipe.api_sp_type ? "sptype" + recipe.api_sp_type : "",
      needs: recipe && {
        materials: REQUIREMENTS.map(({ name, key }) => ({
          name,
          icon: `/assets/img/client/${name}.png`,
          count: kitCount("req", key),
        })),
        kits: KIT_REQUIREMENTS.map(({ name, icon, key }) => ({
          name,
          icon: `/assets/img/client/${icon}.png`,
          count: kitCount("req", key),
          countCertain: kitCount("certain", key),
        })),
      },
    };
  };

  const starsView = (stars) => (stars > 0 ? stars : undefined);

  // #endregion VIEWS

  // #region CONSUMPTION

  const consumedGearView = (masterId, count) => {
    const master = KC3Master.slotitem(masterId);
    return {
      key: `gear-${masterId}`,
      masterId,
      icon: KC3Meta.itemIcon(master.api_type[3]),
      name: KC3Meta.gearName(master.api_name),
      count,
    };
  };

  const consumedUseItemView = (itemId, count) => ({
    key: `item-${itemId}`,
    isUseItem: true,
    icon: KC3Meta.useitemIcon(itemId, 1),
    name: KC3Meta.useItemName(itemId),
    count,
    countOwned: PlayerManager.getConsumableById(itemId) || 0,
  });

  /**
   * How many of the needed gears the player has.
   * @param {number} masterId
   * @param {number} count - needed number
   * @param {number} rosterId - the gear to improve cannot be used as a material
   */
  const ownedGearView = (masterId, count, rosterId) => {
    const gear = KC3GearManager.get(rosterId);
    const isSame = gear.masterId === masterId && !gear.lock && !gear.stars ? 1 : 0;
    const unimproved = KC3GearManager.countByMasterId(masterId, false, true) - isSame;
    const free = KC3GearManager.countFree(masterId, true, true) - isSame;
    return {
      unimproved,
      hasUnimproved: unimproved >= count,
      free,
      hasFree: free >= count,
    };
  };

  /** The gears and items that the improvement consumes, or null. */
  const consumptionView = (recipe, rosterId) => {
    if (!recipe.api_req_slot_id && !recipe.api_req_useitem_id) {
      return null;
    }
    const pairs = (idKey, countKey) => ["", "2"]
      .map((suffix) => [recipe[idKey + suffix], recipe[countKey + suffix]])
      .filter(([id, count]) => id && count);
    const gears = pairs("api_req_slot_id", "api_req_slot_num");
    return {
      items: gears.map((pair) => consumedGearView(...pair)).concat(
        pairs("api_req_useitem_id", "api_req_useitem_num").map((pair) => consumedUseItemView(...pair))
      ),
      owned: recipe.api_req_slot_id && gears.length ? ownedGearView(...gears[0], rosterId) : null,
    };
  };

  /**
   * The gear after an upgrade. The API does not tell it, so it comes from the improvement data.
   * @returns {{hasUpgrade: boolean, upgrade: ?Object}} upgrade is null if it is not known
   */
  const upgradeView = (recipe, { today, shipId }) => {
    if (!recipe.api_change_flag) {
      return { hasUpgrade: false, upgrade: null };
    }
    const improvement = (WhoCallsTheFleetDb.getItemImprovement(recipe.api_slot_id) || [])
      .find(({ req }) => req.some(([days, ships]) => days[today.getDay()] && (!ships || ships.includes(shipId))));
    const [masterId, stars] = (improvement && improvement.upgrade) || [];
    return {
      hasUpgrade: true,
      upgrade: masterId ? itemView(masterId, { stars: starsView(stars) }) : null,
    };
  };

  // #endregion CONSUMPTION

  // #region EVENTS

  /** All these events get `remodelRecipes` of Kcsapi.js. */

  handlers.GearRemodelList = (data) => {
    const weekday = () => data.today.toLocaleDateString(KC3Translation.getLocale(), { weekday: "long" });
    activity.showResult("remodel-list", () => Object.assign(commonView(data.shipId), {
      // This term has HTML
      title: KC3Meta.term("RemodelItemListTitle").format(weekday()),
      items: data.currentList.filter((recipe) => recipe.api_slot_id).map((recipe) => itemView(recipe.api_slot_id, {
        recipe,
        stars: recipe.api_max_level > -1 ? recipe.api_max_level : undefined,
      })),
    }));
  };

  handlers.GearRemodelDetail = (data) => {
    const recipe = data.cachedRecipes[data.recipeId];
    activity.showResult("remodel-detail", () => Object.assign(commonView(data.shipId), {
      item: itemView(recipe.api_slot_id, {
        recipe,
        stars: data.rosterId > 0 ? KC3GearManager.get(data.rosterId).stars : undefined,
        akashiId: PlayerManager.fleets[0].ship(0).masterId,
      }),
      consumption: consumptionView(recipe, data.rosterId),
    }, upgradeView(recipe, data)));
  };

  handlers.GearRemodel = (data) => {
    const recipe = data.cachedRecipes[data.recipeId];
    const { api_remodel_flag: isSuccess, api_remodel_id: ids, api_after_slot: after } = data.currentResult;
    activity.showResult("remodel-result", () => Object.assign(commonView(data.shipId), {
      title: KC3Meta.term(isSuccess ? "RemodelItemResultSuccess" : "RemodelItemResultFailure"),
      isFailure: !isSuccess,
      // The stars before the improvement
      before: itemView(recipe.api_slot_id, { recipe, stars: starsView(data.lastStars) }),
      hasAfterTitle: true,
      after: isSuccess && after ? itemView(ids[1], { stars: starsView(after.api_level) }) : null,
    }));
  };

  /** The improvement of a gear is removed. */
  handlers.GearRemodelReset = (data) => {
    const { api_recover_flag: isSuccess, api_after_slot: after } = data.currentResult;
    let makeItem = () => null;
    if (!isSuccess) {
      const { masterId } = KC3GearManager.get(data.rosterId);
      makeItem = () => itemView(masterId, { stars: data.lastStars });
    } else if (after) {
      makeItem = () => itemView(after.api_slotitem_id);
    }
    activity.showResult("remodel-result", () => Object.assign(commonView(data.shipId), {
      title: KC3Meta.term(isSuccess ? "RemodelItemResetSuccess" : "RemodelItemResetFailure"),
      isFailure: !isSuccess,
      before: null,
      hasAfterTitle: false,
      after: makeItem(),
    }));
  };

  // #endregion EVENTS
})();
