(() => {
  "use strict";
  /* global KC3Strategy2, KC3Meta, KC3Calc, ConfigManager */

  const Utils = KC3Strategy2.sortieLogUtils;

  KC3Strategy2.components.SortieLogNode = KC3Strategy2.loadComponent(
    "components/sortie-log-node/sortie-log-node.html",
    {
      props: {
        view: { type: Object, required: true },
        sortie: { type: Object, required: true },
        inner: { type: Object, required: true },
      },
      emits: [
        "open-ship",
      ],
      computed: {
        battle() {
          return this.view.battle;
        },
        battleData() {
          const data = this.battle.data || {};
          if (typeof data.api_dock_id !== "undefined"
            || typeof data.api_deck_id !== "undefined") {
            return data;
          }
          return this.battle.yasen || {};
        },
        node() {
          return this.view.kc3Node;
        },
        airRaid() {
          return this.view.airRaid || { airRaidLostKind: 0 };
        },
        airRaidTitle() {
          return this.airRaid.airRaidLostKind > 0 ? Utils.airRaidTitle(this.airRaid) : null;
        },
        letter() {
          return KC3Meta.nodeLetter(
            this.sortie.world,
            this.sortie.mapnum,
            this.battle.node,
            this.sortie.time * 1000
          );
        },
        nodeIdClasses() {
          const classes = {};
          if (this.airRaid.airRaidLostKind > 0) {
            classes[this.airRaid.airRaidLostKind === 4 ? "nodamage" : "damaged"] = true;
          }
          if (this.node && this.node.sortieSpecialCutins
            && this.node.sortieSpecialCutins.hasTruthy()) {
            classes.special_cutin = true;
          }
          if (this.view.dayToNight) {
            classes.day_to_night = true;
          }
          return classes;
        },
        formationId() {
          return (this.battleData.api_formation || [])[0];
        },
        formationIcon() {
          return KC3Meta.formationIcon(this.formationId);
        },
        formationText() {
          return KC3Meta.formationText(this.formationId);
        },
        ratingIcon() {
          return `/assets/img/client/ratings/${this.battle.rating}.png`;
        },
        drop() {
          const battle = this.battle;
          let drop = {
            icon: ConfigManager.info_troll
              ? "/assets/img/ui/jervaited.png"
              : "/assets/img/ui/shipdrop-x.png",
            title: "",
            alt: "",
            shipId: 0,
          };
          if (battle.drop > 0) {
            drop = {
              icon: KC3Meta.shipIcon(battle.drop),
              title: KC3Meta.shipName(battle.drop),
              alt: battle.drop,
              shipId: battle.drop,
            };
          }
          if (battle.useitem > 0) {
            drop = {
              icon: KC3Meta.useitemIcon(battle.useitem),
              title: [
                drop.title,
                KC3Meta.useItemName(battle.useitem),
              ].filter((part) => part).join(" + "),
              alt: battle.useitem,
              shipId: 0,
            };
          }
          return drop;
        },
        support() {
          const node = this.node;
          if (!node || (!node.supportFlag && !node.lbasFlag && !node.nightSupportFlag)) {
            return null;
          }
          const info = this.battleData.api_support_info
            || this.battleData.api_n_support_info;
          const fleetId = info
            ? (((info.api_support_airatack || {}).api_deck_id)
              || ((info.api_support_hourai || {}).api_deck_id)
              || "?")
            : "";
          return {
            icon: "/assets/img/ui/support.png",
            fleetId,
            lbas: !!node.lbasFlag,
            build: () => node.buildSupportAttackMessage(node, true),
          };
        },
        friendly() {
          const data = this.battle.data || {};
          const yasen = this.battle.yasen || {};
          if (!data.api_friendly_info && !yasen.api_friendly_info) {
            return null;
          }
          return {
            build: () => {
              const messages = [];
              if (data.api_friendly_kouku && this.node) {
                messages.push(this.node.buildFriendlyBattleMessage(
                  data,
                  this.sortie.time * 1000,
                  "kouku"
                ));
              }
              if (yasen.api_friendly_battle && this.node) {
                messages.push(this.node.buildFriendlyBattleMessage(
                  yasen,
                  this.sortie.time * 1000,
                  "battle"
                ));
              }
              return messages.join("\n");
            },
          };
        },
        smoke() {
          const node = this.node;
          const smokeType = node ? Number(node.smokeType) : 0;
          if (!smokeType || smokeType <= 0) {
            return null;
          }
          return {
            type: smokeType,
            title: KC3Meta.term("BattleSmokeScreen").format(smokeType),
          };
        },
        balloon() {
          const data = this.battle.data || {};
          if (!data.api_balloon_cell) {
            return null;
          }
          const fleetStates = this.battle.fleetStates || [];
          // count equipped gears from node battle data, even sunk or retreated
          const friend = KC3Calc.countEnemyFleetBalloonShips(
            (fleetStates[0] || {}).equip,
            (fleetStates[1] || {}).equip
          );
          const enemy = KC3Calc.countEnemyFleetBalloonShips(
            data.api_eSlot,
            data.api_eSlot_combined
          );
          const deployed = friend + enemy > 0;
          return {
            deployed,
            title: [
              KC3Meta.term("BattleBalloonNode"),
              deployed ? `${friend} vs ${enemy}` : "",
            ].join("\n"),
          };
        },
        enemyFormationIcon() {
          return this.node ? KC3Meta.formationIcon(this.node.eformation) : "";
        },
        enemyFormationText() {
          return this.node ? KC3Meta.formationText(this.node.eformation) : "";
        },
        eships() {
          if (!this.node) {
            return [];
          }
          return (this.node.eships || [])
            .slice(0, 12)
            .map((id, index) => ({
              id,
              index,
              main: index < 6,
              icon: id > 0 ? KC3Meta.abyssIcon(id) : "",
              border: id > 0 ? KC3Meta.abyssShipBorderClass(id) : "",
              debuffed: !!this.node.debuffed && id > 0 && index === 0,
            }))
            .filter((eship) => eship.id > 0);
        },
        detection() {
          const node = this.node;
          if (!node || !node.detection || !node.detection[0]) {
            return {
              text: "-",
              class: "",
              title: null,
            };
          }
          return {
            text: node.detection[0],
            class: node.detection[1],
            title: node.isLongRangeRaid
              ? KC3Meta.term("BattleKindLongRangeRaid")
              : `${node.detection[0]} vs ${node.edetection[0]}`,
          };
        },
        engage() {
          if (!this.node || !this.node.engagement) {
            return {
              text: "-",
              class: "",
            };
          }
          return {
            text: this.node.engagement[2],
            class: this.node.engagement[1],
          };
        },
        contact() {
          if (!this.node || this.node.fcontact === undefined) {
            return "-";
          }
          return `${this.node.fcontact} vs ${this.node.econtact}`;
        },
        airbattle() {
          if (!this.node || !this.node.airbattle) {
            return {
              text: "-",
              class: "",
            };
          }
          return {
            text: this.node.airbattle[0],
            class: this.node.airbattle[1],
          };
        },
        planes() {
          if (!this.node) {
            return {
              FFT: "",
              FFL: "",
              FAT: "",
              FAL: "",
              BFT: "",
              BFL: "",
              BAT: "",
              BAL: "",
              aaci: false,
            };
          }
          const total = (pair) => (pair && pair[0] !== undefined ? pair[0] : "");
          const loss = (pair) => (pair && pair[1] > 0 ? `-${pair[1]}` : "");
          const fighters = this.node.planeFighters || {};
          const bombers = this.node.planeBombers || {};
          return {
            FFT: total(fighters.player),
            FFL: loss(fighters.player),
            FAT: total(fighters.abyssal),
            FAL: loss(fighters.abyssal),
            BFT: total(bombers.player),
            BFL: loss(bombers.player),
            BAT: total(bombers.abyssal),
            BAL: loss(bombers.abyssal),
            aaci: !!(this.node.antiAirFire && this.node.antiAirFire.length),
          };
        },
        hqExp() {
          return this.battle.hqEXP || null;
        },
        nodalExp() {
          return this.battle.baseEXP || null;
        },
      },
      mounted() {
        this.bindTooltips();
      },
      updated() {
        this.bindTooltips();
      },
      beforeUnmount() {
        $(this.$el).find("[titlealt]").each(function () {
          if ($(this).tooltip("instance") !== undefined) {
            $(this).tooltip("destroy");
          }
        });
      },
      methods: {
        bindTooltips() {
          const node = this.node;
          if (!node) {
            return;
          }
          const bind = (selector, build) => {
            const element = this.$el.querySelector(selector);
            if (!element) {
              return;
            }
            const $element = $(element);
            if ($element.tooltip("instance") !== undefined) {
              return;
            }
            $element
              .attr("titlealt", "")
              .data("tooltipBuild", build)
              .lazyInitTooltip({ content: $.lazyTooltipContent });
          };
          bind(".node_airbattle", () => node.buildAirPowerMessage());
          bind(".node_planes", () => node.buildAirBattleLossMessage());
          if (this.support) {
            bind(".node_support", () => this.support.build());
          }
          if (this.friendly) {
            bind(".node_friend", () => this.friendly.build());
          }
          this.$el.querySelectorAll(".node_eship").forEach((element) => {
            if ($(element).tooltip("instance") !== undefined) {
              return;
            }
            const match = element.className.match(/node_eship_(\d+)/);
            const index = match ? Number(match[1]) - 1 : 0;
            $(element)
              .attr("titlealt", "")
              .data("tooltipBuild", () => node.buildEnemyStatsMessage(index))
              .lazyInitTooltip({ content: $.lazyTooltipContent });
          });
        },
      },
    }
  );
})();
