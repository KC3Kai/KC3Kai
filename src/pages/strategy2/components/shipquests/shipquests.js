(() => {
  "use strict";
  /* global KC3Strategy2 */

  // #region DATA

  /**
   * Quest ids for one ship, duplicated ones removed.
   * @param {Object} shipQuests - Relationship data of ships and quests (ship_quests.json).
   * @param {KC3Ship} shipObj - Ship from `KC3ShipManager`.
   * @returns {number[]}
   */
  const getQuestIds = (shipQuests, shipObj) => {
    const quests = [];
    // remove duplicated quests and join left ones together
    const pushDistinctQuests = (ids = []) => {
      quests.push(...ids.filter((id) => !quests.includes(id)));
    };
    // exactly matching current ship ID if there is the suffix `=`
    pushDistinctQuests(shipQuests[shipObj.masterId + "="]);
    // matching by base remodel ID by default, that is like a suffix `>`
    pushDistinctQuests(shipQuests[RemodelDb.originOf(shipObj.masterId)]);
    return quests;
  };

  /**
   * Player progress of a quest: completed, active, open, or only known.
   * @returns {string} The status class, empty when there is no player data.
   */
  const questStatusClass = (questId) => {
    if (!KC3QuestManager.exists(questId)) {
      return "";
    }
    if (KC3QuestManager.get(questId).status === 3) {
      return "completed";
    }
    if (KC3QuestManager.active.includes(questId)) {
      return "actived";
    }
    if (KC3QuestManager.open.includes(questId)) {
      return "opened";
    }
    return "exists";
  };

  // #endregion

  // #region SORTERS

  const simple = (getter) => (l, r) => {
    const vl = getter(l);
    const vr = getter(r);
    return typeof vl === "string"
      ? vl.localeCompare(vr)
      : vl - vr;
  };

  const COMPARATORS = {
    id: simple((ship) => ship.id),
    name: simple((ship) => ship.name),
    type: simple((ship) => ship.stype),
    sortno: simple((ship) => ship.sortId),
    lv: simple((ship) => -ship.level),
  };

  /**
   * The sorter, then sort no, level and id as tie breakers.
   * @param {{name: string, reverse: boolean}} sorter
   */
  const makeComparator = (sorter) => {
    const names = [
      sorter.name,
      "sortno",
      "lv",
      "id",
    ].filter((name, index, all) => all.indexOf(name) === index);
    const sign = sorter.reverse ? -1 : 1;
    return (l, r) => {
      for (const name of names) {
        const c = COMPARATORS[name](l, r);
        if (c) {
          return sign * c;
        }
      }
      return 0;
    };
  };

  // #endregion

  KC3Strategy2.components.ShipQuests = KC3Strategy2.loadComponent(
    "components/shipquests/shipquests.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
      },
      data: () => ({
        sorter: {
          name: "sortno",
          reverse: false,
        },
        ships: [],
      }),
      mounted() {
        this.cancelLoad = KC3Strategy2.utils.afterPaint(() => this.reload());
      },
      beforeUnmount() {
        this.isUnmounted = true;
        this.cancelLoad();
        if (this.tooltipLimiter) {
          KC3QueueManager.cancelTooltips(this.tooltipLimiter);
        }
        $(this.$el).hideChildrenTooltips();
      },
      computed: {
        rows() {
          const seen = new Set();
          return this.ships
            .slice()
            .sort(makeComparator(this.sorter))
            // Same ship (master id) owned more than once: keep the first one in this order
            .filter((ship) => !seen.has(ship.masterId) && seen.add(ship.masterId));
        },
      },
      watch: {
        rows() {
          this.$nextTick(() => this.setupTooltips());
        },
      },
      methods: {
        /** Loads ship quests data, then latest ships and quests. */
        reload() {
          fetch("/data/ship_quests.json")
            .then((response) => response.json())
            .catch((error) => {
              console.error("Loading ship quests data failed", error);
              return {};
            })
            .then((shipQuests) => {
              if (this.isUnmounted) {
                return;
              }
              KC3ShipManager.load();
              KC3QuestManager.load();
              this.ships = Object.values(KC3ShipManager.list)
                // Exclude ship(s) that not exist in master to avoid render error
                .filter((shipObj) => KC3Master.ship(shipObj.masterId))
                .map((shipObj) => this.mapShip(shipObj, shipQuests));
            });
        },
        mapShip(shipObj, shipQuests) {
          const shipMaster = shipObj.master();
          return {
            id: shipObj.rosterId,
            masterId: shipObj.masterId,
            stype: shipMaster.api_stype,
            sortId: shipMaster.api_sort_id,
            name: shipObj.name(),
            level: shipObj.level,
            icon: KC3Meta.shipIcon(shipObj.masterId),
            type: KC3Meta.stype(shipMaster.api_stype,
              ConfigManager.info_stype_cve && shipObj.isEscortLightCarrier()),
            quests: getQuestIds(shipQuests, shipObj).map((questId) => ({
              id: questId,
              code: KC3Meta.quest(questId).code,
              classes: [
                KC3Quest.getIconClass(questId),
                questStatusClass(questId),
              ],
            })),
          };
        },
        sortBy(name) {
          if (this.sorter.name === name) {
            this.sorter.reverse = !this.sorter.reverse;
          } else {
            this.sorter = {
              name,
              reverse: false,
            };
          }
        },
        /** Quest tooltips are heavy, so build them after the list shows. */
        setupTooltips() {
          const list = this.$refs.list;
          if (!list) {
            return;
          }
          if (this.tooltipLimiter) {
            KC3QueueManager.cancelTooltips(this.tooltipLimiter);
          }
          this.tooltipLimiter = KC3QueueManager.newTooltipLimiter();
          list.querySelectorAll(".questIcon:not([title])").forEach((questDiv) => {
            KC3QueueManager.deferTooltip(() => {
              if (!questDiv.isConnected) {
                return;
              }
              const questId = Number(questDiv.dataset.questId);
              $(questDiv).attr("title", KC3QuestManager.buildHtmlTooltip(questId, KC3Meta.quest(questId)))
                .lazyInitTooltip();
            }, 5, this.tooltipLimiter);
          });
        },
        openShip(masterId) {
          KC3Strategy2.utils.gotoPage("mstship", { id: masterId });
        },
      },
    }
  );
})();
