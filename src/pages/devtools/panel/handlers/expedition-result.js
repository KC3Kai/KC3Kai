/* global KC3PanelApp */

/** Result of a returned expedition. */
KC3PanelApp.expedition = (() => {
  "use strict";

  // #region CONSTANTS

  /** Image by the result of the API plus 1: not finished, failed, success, great success */
  const RESULT_IMAGES = [
    "fail",
    "fail",
    "success",
    "gs",
  ];

  const RESULT_LOST = -1;

  const RESOURCES = [
    "fuel",
    "ammo",
    "steel",
    "bauxite",
  ];

  /** Item flag of the API: the item id is in the item data */
  const ITEM_FLAG_OTHER = 4;

  /** Small icons by item id; the other items use their normal icon */
  const ITEM_ICONS = {
    1: "bucket",
    2: "ibuild",
    3: "devmat",
    4: "screws",
    5: "coin",
    10: "box1",
    11: "box2",
    12: "box3",
    59: "irako",
  };

  // #endregion CONSTANTS

  let isFocusKept = false;

  // #region VIEWS

  const itemView = (flag, item) => {
    if (!flag || !item) {
      return null;
    }
    const itemId = flag === ITEM_FLAG_OTHER ? item.api_useitem_id : flag;
    return {
      icon: ITEM_ICONS[itemId]
        ? `/assets/img/client/${ITEM_ICONS[itemId]}.png`
        : KC3Meta.useitemIcon(itemId),
      count: item.api_useitem_count,
    };
  };

  const resultView = (response, expeditionId) => {
    const isLost = !response.api_clear_result && !response.api_get_exp;
    const result = (isLost ? RESULT_LOST : response.api_clear_result) + 1;
    const materials = Array.isArray(response.api_get_material) ? response.api_get_material : [];
    return {
      image: `/assets/img/client/exped_${RESULT_IMAGES[result]}.png`,
      status: KC3Meta.term(`MissionActivity${result}`),
      statusClass: `exp_status${result}`,
      name: `${KC3Meta.term("Expedition")} ${KC3Master.missionDispNo(expeditionId)}`,
      resources: RESOURCES.map((name, index) => ({
        icon: `/assets/img/client/${name}.png`,
        count: materials[index] || 0,
      })),
      items: [
        itemView(response.api_useitem_flag[0], response.api_get_item1),
        itemView(response.api_useitem_flag[1], response.api_get_item2),
      ].filter((item) => !!item),
      hqExp: response.api_get_exp,
      // The first ship id is not used
      ships: response.api_ship_id.slice(1)
        .map((rosterId, index) => ({ rosterId, exp: response.api_get_ship_exp[index] }))
        .filter(({ rosterId }) => rosterId > 0)
        .map(({ rosterId, exp }) => {
          const { masterId } = KC3ShipManager.get(rosterId);
          return { rosterId, masterId, exp, icon: KC3Meta.shipIcon(masterId) };
        }),
    };
  };

  // #endregion VIEWS

  // #region EVENTS

  /**
   * @param {Object} data
   * @param {number} data.expedNum - expedition id
   * @param {Object} data.params - request; `api_deck_id` is the fleet
   * @param {Object} data.response - result of the API
   */
  KC3PanelApp.handlers.ExpedResult = ({ expedNum, params, response }) => {
    isFocusKept = true;
    KC3PanelApp.activity.showResult("expedition", () => resultView(response, expedNum));
    // Players usually send the fleet to the same expedition again
    if (expedNum) {
      KC3PanelApp.planner.saveFleetExpedition(params.api_deck_id, expedNum);
    }
  };

  /**
   * The home screen comes right after the result: it must not hide it.
   * @returns {boolean} true one time after a result
   */
  const takeFocusKeep = () => {
    const wasKept = isFocusKept;
    isFocusKept = false;
    return wasKept;
  };

  // #endregion EVENTS

  return {
    takeFocusKeep,
  };
})();
