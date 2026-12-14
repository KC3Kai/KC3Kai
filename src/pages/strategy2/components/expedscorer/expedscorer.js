(() => {
  "use strict";
  /* global KC3Strategy2 */

  const RESOURCES = [
    "fuel",
    "ammo",
    "steel",
    "bauxite",
  ];
  // note that resources are handled in f/s/a/b order
  // to match the in-game resource panel layout
  const SLIDER_ORDER = [
    "fuel",
    "steel",
    "ammo",
    "bauxite",
  ];
  // - a preset overwrites user choices
  // - recommended: exclude some non-beneficial expeditions
  // - buckets: all expeditions that might yield buckets. (item2 included, without considering GS)
  const RECOMMENDED_BLACKLIST = [
    22,
    29,
    30,
    31,
    33,
    34,
  ];
  // monthly expeditions can not be run repeatedly, so they are not scored by income per hour
  const scoredExpedIds = () => Expedition.allExpedIds.filter((eId) => !Expedition.getExpedInfo(eId).monthly);
  // presets of expeditions that might yield these items. (item2 included, without considering GS)
  const scoredExpedIdsWithItems = (itemIds) => scoredExpedIds().filter((eId) => Expedition.getExpedInfo(eId).winItems
    .some((winItem) => itemIds.includes(winItem[0])));
  // the same order with in-game expedition screen: World 7 is between World 3 and 4
  const worldOrder = (world) => (world === 7 ? 3.5 : world);
  const PRESETS = [
    {
      name: "all",
      label: "All",
      ids: () => scoredExpedIds(),
    },
    {
      name: "recommended",
      label: "Recommended",
      ids: () => scoredExpedIds().filter((x) => !RECOMMENDED_BLACKLIST.includes(x)),
    },
    {
      name: "buckets",
      label: "Buckets",
      ids: () => scoredExpedIdsWithItems([1]),
    },
    {
      name: "devmats",
      label: "Dev Mats",
      ids: () => scoredExpedIdsWithItems([3]),
    },
    {
      name: "torches",
      label: "Torches",
      ids: () => scoredExpedIdsWithItems([2]),
    },
    {
      name: "boxes",
      label: "Coin Boxes",
      ids: () => scoredExpedIdsWithItems([10, 11, 12]),
    },
    {
      name: "none",
      label: "None",
      ids: () => [],
    },
  ];

  /*
    data format for localStorage.srExpedscorer:

    { candidates: [list of expedition ids, sorted]
    , priority: [4 elements for fuel, ammo, steel, bauxite, in this order]
    , afkTime: integer, in minutes
    , fleetCount: 1/2/3
    }
   */
  const loadUserSelections = () => KC3Strategy2.utils.loadSettings("srExpedscorer", {
    candidates: scoredExpedIds(),
    priority: [5, 5, 5, 5],
    afkTime: 0,
    fleetCount: 3,
  });

  KC3Strategy2.components.Expedscorer = KC3Strategy2.loadComponent(
    "components/expedscorer/expedscorer.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
        "bs-slider": KC3Strategy2.components.BsSlider,
      },
      data() {
        const userSelections = loadUserSelections();
        const afkHH = Math.floor(userSelections.afkTime / 60);
        return {
          candidates: userSelections.candidates.slice(),
          priority: {
            fuel: userSelections.priority[0],
            ammo: userSelections.priority[1],
            steel: userSelections.priority[2],
            bauxite: userSelections.priority[3],
          },
          afkHH,
          afkMM: userSelections.afkTime - afkHH * 60,
          fleetCount: userSelections.fleetCount,
          results: null,
          outOfSync: false,
          presets: PRESETS,
          sliderOrder: SLIDER_ORDER,
        };
      },
      computed: {
        worlds() {
          const infos = scoredExpedIds().map((eId) => Expedition.getExpedInfo(eId));
          return [...new Set(infos.map((info) => info.world))].sort((a, b) => worldOrder(a) - worldOrder(b)).map((world) => ({
            world,
            expeds: infos.filter((info) => info.world === world).map((info) => ({
              id: info.id,
              name: info.name,
              time: (info.timeInMin * 60).toString().toHHMMSS().substring(0, 5),
            })),
          }));
        },
      },
      watch: {
        candidates: {
          deep: true,
          handler() {
            this.invalidateResult();
          },
        },
        priority: {
          deep: true,
          handler() {
            this.invalidateResult();
          },
        },
        fleetCount() {
          this.invalidateResult();
        },
      },
      methods: {

        // #region CONTROLS

        applyPreset(preset) {
          this.candidates = preset.ids().slice();
        },
        resetResourcePriority(newPriority) {
          Object.assign(this.priority, newPriority);
        },
        balancePriority() {
          let currentResources;
          try {
            if (PlayerManager.hq.lastMaterial === null) {
              throw "hq.lastMaterial is empty";
            }
            currentResources = PlayerManager.hq.lastMaterial;
          } catch (error) {
            console.warn("Error while getting hq resources", error);
            currentResources = [0, 0, 0, 0];
          }
          // * +10 for making every value non-zero
          // * use (300000 + 10) so that there are fewer significant digits
          //   in floating parts
          const currentResourcesWeighted = currentResources
            .map((x) => (PlayerManager.maxResource + 10) / (x + 10));
          const maxVal = Math.max.apply(undefined, currentResourcesWeighted);
          const scaledRate = currentResourcesWeighted.map((x) => Expedition.saturate(Math.round(x * 20 / maxVal), 0, 20));
          this.resetResourcePriority({
            fuel: scaledRate[0],
            ammo: scaledRate[1],
            steel: scaledRate[2],
            bauxite: scaledRate[3],
          });
        },
        /** Adds a out-of-sync mark if the result table is visible. */
        invalidateResult() {
          if (this.results) this.outOfSync = true;
        },

        // #endregion

        // #region SCORING

        computeResults() {
          this.outOfSync = false;
          const scoredIds = scoredExpedIds();
          const candidateIds = this.candidates.filter((eId) => scoredIds.includes(eId)).sort((a, b) => a - b);
          const resourceWeight = Object.assign({}, this.priority);
          // get afk time, and write back normalized values
          const afkHH = parseInt(this.afkHH, 10);
          const afkMM = parseInt(this.afkMM, 10);
          this.afkHH = afkHH;
          this.afkMM = afkMM;
          const afkTimeInMin = afkHH * 60 + afkMM;
          const fleetCount = parseInt(this.fleetCount, 10);
          console.assert(typeof fleetCount === "number" && fleetCount > 0 && fleetCount <= 3);
          // make sure we reload config every time
          // so user can also have expedtable opened and whatever changes made there
          // gets used immediately here.
          const config = Expedition.loadExpedConfig(true);
          // only compute income table for selected elements
          const infoTable = {};
          candidateIds.forEach((eId) => {
            const info = Expedition.getExpedInfo(eId);
            infoTable[eId] = Expedition.computeNetIncome(config[eId], eId);
            infoTable[eId].name = info.name;
            infoTable[eId].timeInMin = Math.max(afkTimeInMin, info.timeInMin);
          });
          // mark score on income
          const markScore = (income) => {
            income.score = RESOURCES
              .map((resourceName) => income[resourceName] * resourceWeight[resourceName])
              .reduce((a, b) => (a + b), 0);
          };
          this.results = Expedition
            .chooseN(candidateIds, fleetCount)
            .map((expedSet) => {
              const retVal = {
                set: expedSet,
                names: expedSet.map((eId) => infoTable[eId].name).join(","),
                fuel: 0,
                ammo: 0,
                steel: 0,
                bauxite: 0,
              };
              expedSet.forEach((eId) => {
                const info = infoTable[eId];
                RESOURCES.forEach((resourceName) => {
                  retVal[resourceName] += info[resourceName] * 60 / info.timeInMin;
                });
              });
              markScore(retVal);
              return retVal;
            })
            .sort((a, b) => b.score - a.score)
            // take only top 50
            .slice(0, 50);
          // now save user selections
          localStorage.setObject("srExpedscorer", {
            candidates: candidateIds,
            priority: RESOURCES.map((resourceName) => resourceWeight[resourceName]),
            afkTime: afkTimeInMin,
            fleetCount,
          });
        },

        // #endregion
      },
    }
  );
})();
