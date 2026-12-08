(() => {
  "use strict";
  /* global KC3Strategy2, KC3Meta, ConfigManager */

  const Constants = KC3Strategy2.sortieLogConstants;
  const Utils = KC3Strategy2.sortieLogUtils;

  const DIFF_LABELS = [
    "EventRankCasualAbbr",
    "EventRankEasyAbbr",
    "EventRankNormalAbbr",
    "EventRankHardAbbr",
  ];

  KC3Strategy2.components.SortieLogMaps = KC3Strategy2.loadComponent(
    "components/sortie-log-maps/sortie-log-maps.html",
    {
      props: {
        maps: { type: Object, required: true },
        world: { type: Number, required: true },
        selectedMap: { type: Number, required: true },
        mode: { type: String, required: true },
      },
      emits: [
        "select",
      ],
      data: () => ({
        offset: 0,
      }),
      computed: {
        isEvent() {
          return this.mode === "events";
        },
        entries() {
          return this.buildEntries();
        },
        mapCount() {
          return Math.max(0, this.entries.length - 1);
        },
        maxOffset() {
          return Math.max(0, this.mapCount - 7);
        },
        listStyle() {
          return {
            width: `${Math.max(7, this.mapCount) * 100}px`,
            marginLeft: `${-this.offset * 97}px`,
          };
        },
      },
      watch: {
        world() {
          this.resetOffset();
        },
        mapCount() {
          this.resetOffset();
        },
      },
      mounted() {
        this.resetOffset();
        this.setupPreviews();
      },
      updated() {
        this.setupPreviews();
      },
      methods: {
        buildEntries() {
          if (this.world <= 0) {
            return [];
          }
          const entries = [
            {
              num: 0,
              title: this.isEvent
                ? KC3Meta.term("StrategyEventGo")
                : KC3Meta.term("StrategyNormalMapGo").format(this.world),
              hpText: "",
              hpTitle: "",
              barWidth: "",
              boxTitle: "",
              preview: false,
              classes: {
                empty: true,
                active: this.selectedMap === 0,
              },
            },
          ];
          // By map id: the saved order follows when each map was first seen
          Object.values(this.maps)
            .sort((map1, map2) => map1.id - map2.id)
            .forEach((element) => {
              const world = String(element.id).slice(0, -1);
              const map = String(element.id).slice(-1);
              if (Number(world) !== this.world) {
                return;
              }
              const entry = {
                num: Number(map),
                title: "",
                hpText: "",
                hpTitle: "",
                barWidth: "",
                boxTitle: "",
                preview: false,
                classes: {
                  active: this.selectedMap === Number(map),
                },
              };
              this.applyGauge(entry, element, world, map);
              entries.push(entry);
            });
          return entries;
        },
        applyGauge(entry, element, world, map) {
          const worldNumber = Number(world);
          const isEvent = this.isEvent;
          const difficultyLabel = DIFF_LABELS[element.difficulty
            - (worldNumber >= Constants.CASUAL_IMPL_WORLD ? 1 : 0)];
          entry.title = (isEvent ? "E" : world) + "-" + map + " "
            + (difficultyLabel ? KC3Meta.term(difficultyLabel) : "");
          // Add mini map preview tooltip to normal world maps
          if (!isEvent && map) {
            entry.preview = true;
          }
          // Check unselected difficulty
          if (isEvent && !element.difficulty) {
            entry.classes.noclearnogauge = true;
            entry.hpText = KC3Meta.term("BattleHistoryMapDiffUnselect");
            return;
          }
          // EASY MODO STRIKES BACK
          if (ConfigManager.info_troll && element.difficulty === 1) {
            entry.classes.easymodokimoi = true;
          }
          // If this map is already cleared
          if (element.clear === 1 && !element.killsRequired) {
            entry.hpText = KC3Meta.term("BattleHistoryMapCleared");
            entry.classes.cleared = true;
            if (isEvent) {
              // New difficulty 'Casual' added since Winter 2018, and ID shifted +1
              const difficultyNames = worldNumber >= Constants.CASUAL_IMPL_WORLD
                ? [
                  "",
                  "casual",
                  "easy",
                  "normal",
                  "hard",
                ]
                : [
                  "",
                  "easy",
                  "normal",
                  "hard",
                ];
              const difficultyClass = difficultyNames[element.difficulty] || "";
              if (difficultyClass) {
                entry.classes[difficultyClass] = true;
              }
            }
            if (typeof element.maxhp !== "undefined") {
              entry.hpTitle = `${element.curhp} / ${element.maxhp}`;
            } else if (KC3Meta.gauge(element.id)) {
              const kills = KC3Meta.gauge(element.id);
              entry.hpTitle = KC3Meta.term("BattleHistoryKillsReqTip").format(
                kills.length > 1
                  ? kills.sumValues()
                  : element.killsRequired || KC3Meta.gauge(element.id, element.gaugeNum)
              );
            }
            return;
          }
          entry.classes.notcleared = true;
          // If HP-based gauge
          if (typeof element.maxhp !== "undefined") {
            // want to approach last kill as JUST DO IT instead leaving 1HP only.
            // but recent boss changes form for possible last dance and HP becomes lesser,
            // so only show it on 1HP, leave exact left HP shown even < element.baseHp.
            if (element.curhp > 1 || element.kind === "gauge-tp") {
              if (element.maxhp === 9999 || element.curhp === 9999) {
                entry.hpText = "???? / ????";
              } else {
                entry.hpText = `${element.curhp} / ${element.maxhp}`;
                entry.barWidth = `${(element.curhp / element.maxhp) * 80}px`;
              }
            } else {
              entry.classes.noclearnogauge = true;
              if (ConfigManager.info_troll) {
                entry.classes.justdoit = true;
                entry.boxTitle = "Just kill her already, yesterday you said tommorow! JUST DO IT!!!";
              }
              entry.hpText = KC3Meta.term("StrategyEvents1HP");
              entry.hpTitle = `${element.curhp} < ${element.baseHp} / ${element.maxhp}`;
            }
            return;
          }
          // If kill-based gauge
          const totalKills = element.killsRequired
            || KC3Meta.gauge(element.id, element.gaugeNum);
          const totalGauges = KC3Meta.gauge(element.id).length || 1;
          const killsLeft = totalKills - element.kills;
          if (totalKills) {
            if (killsLeft > 1) {
              entry.hpText = totalGauges > 1
                ? KC3Meta.term("BattleHistoryMultiKillsProgress").format(
                  element.gaugeNum,
                  killsLeft,
                  totalKills
                )
                : KC3Meta.term("BattleHistoryKillsProgress").format(killsLeft, totalKills);
              entry.hpTitle = totalGauges > 1
                ? `${element.gaugeNum} / ${totalGauges}`
                : "";
            } else {
              entry.hpText = KC3Meta.term("StrategyEvents1HP");
              entry.hpTitle = totalGauges > 1
                ? `${element.gaugeNum} / ${totalGauges}: ${killsLeft} / ${totalKills}`
                : `${killsLeft} / ${totalKills}`;
            }
            entry.barWidth = `${(killsLeft / totalKills) * 80}px`;
          } else {
            entry.classes.noclearnogauge = true;
            entry.hpText = "Not cleared";
          }
        },
        resetOffset() {
          // Classic starts scrolled by one column when the world has 8+ maps.
          this.offset = Math.max(0, Math.min(
            this.maxOffset,
            this.mapCount >= 8 ? 1 : 0
          ));
        },
        shift(direction) {
          this.offset = Math.max(0, Math.min(this.maxOffset, this.offset + direction));
        },
        setupPreviews() {
          const component = this;
          // The preview is built on hover, from the map box under the mouse
          const content = function (response) {
            if (!this.hasAttribute("titlealt")) {
              return;
            }
            KC3Strategy2.utils.renderHtml(KC3Strategy2.components.MapPreview, {
              world: component.world,
              map: Number(this.closest(".map_box").dataset.map_num),
              maps: component.maps,
            }).then(response);
          };
          $(this.$el).find(".map_title[titlealt]").each(function () {
            $(this).lazyInitTooltip({ content });
          });
        },
      },
    }
  );
})();
