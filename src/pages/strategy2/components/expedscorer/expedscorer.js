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
  const PRESETS = [
    {
      name: "all",
      label: "All",
      ids: () => Expedition.allExpedIds,
    },
    {
      name: "recommended",
      label: "Recommended",
      ids: () => Expedition.allExpedIds.filter((x) => !RECOMMENDED_BLACKLIST.includes(x)),
    },
    {
      name: "buckets",
      label: "Buckets",
      ids: () => [2, 4, 9, 10, 11, 13, 14, 18, 24, 26, 36, 39, 40],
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
  const loadUserSelections = () => {
    if (!!localStorage.srExpedscorer && localStorage.srExpedscorer !== "{}") {
      return JSON.parse(localStorage.srExpedscorer);
    }
    return {
      candidates: Expedition.enumFromTo(1, 40),
      priority: [5, 5, 5, 5],
      afkTime: 0,
      fleetCount: 3,
    };
  };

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
          const ExpedInfo = PS["KanColle.Expedition.New.Info"];
          return Expedition.enumFromTo(1, 5).map((world) => ({
            world,
            expeds: Expedition.enumFromTo(8 * world - 7, 8 * world).map((eId) => ({
              id: eId,
              time: (ExpedInfo.getInformation(eId).timeInMin * 60).toString().toHHMMSS().substring(0, 5),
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
          const ExpedInfo = PS["KanColle.Expedition.New.Info"];
          const candidateIds = this.candidates.slice().sort((a, b) => a - b);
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
            const info = ExpedInfo.getInformation(eId);
            infoTable[eId] = Expedition.computeNetIncome(config[eId], eId);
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
          localStorage.srExpedscorer = JSON.stringify({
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
