(() => {
  "use strict";
  /* global KC3Strategy2 */

  /** Flowchart root quests. */
  const ROOT_QUEST_IDS = [
    201, // Bd1
    303, // Cd1
    342, // C44/Cq1
    345, // C49/Cy1
    346, // C50/Cy2
    348, // C53/Cy3
    350, // C55/Cy4
    353, // C58/Cy5
    354, // C60/Cy6
    355, // C62/Cy7
    357, // C66/Cy9
    362, // C72/Cy10
    368, // Cy11
    373, // Cy14
    375, // Cy15
    377, // Cy16
    402, // Dd2
    404, // Dw4
    410, // Dw9
    434, // D32/Dy1
    437, // D34/Dy3
    439, // D36/Dy5
    442, // D38/Dy7
    444, // D40/Dy8
    503, // Ed1
    605, // Fd1
    655, // F94/Fy3
    681, // F95/Fy4
    1103, // F98/Fy5
    1105, // F100/Fy7
    1107, // F102/Fy8
    1120, // F113/Fy9
    1123, // F114/Fy10
    702, // Gd1
    716, // G8/Gy3
    249, // Bm1
    256, // Bm2
    259, // Bm4
    861, // Bq3
    873, // Bq5
    888, // Bq7
    894, // Bq9
    904, // By1
    912, // By3
    928, // By5
    973, // By11
    1005, // By13
    1012, // By14
    1045, // By16
  ];
  const STATUS_CLASSES = ["disabled", "open", "active", "complete"];
  const REWARD_FILTER_CLASSES = ["Torches", "Buckets", "DevMats", "Screws"].map((str) => `contains${str}`);
  const PERIODS = ["daily", "weekly", "monthly", "quarterly", "yearly"];
  const PERIOD_TERMS = ["QuestFlowchartResetDailies", "QuestFlowchartResetWeeklies", "QuestFlowchartResetMonthlies", "QuestFlowchartResetQuarterlies", "QuestFlowchartResetYearlies"];
  // Reward filter buttons: consumable index and label
  const REWARD_FILTERS = [
    [1, "QuestFlowchartBucketFilter"],
    [2, "QuestFlowchartDevMatFilter"],
    [3, "QuestFlowchartScrewFilter"],
    [0, "QuestFlowchartTorchFilter"],
  ];

  /** One flowchart node and its unlocked children, recursive. */
  const QuestBranch = {
    name: "QuestBranch",
    props: ["node", "hideCompleted"],
    emits: ["track", "toggle", "remove"],
    template: `
      <li class="questFlowItem" :class="node.itemClass">
        <div class="questInfo" :class="node.statusClass" v-show="!(hideCompleted && node.allComplete)">
          <div class="questTrunk"></div>
          <div class="questIcon" :class="node.iconClass" @mouseover="openTip" @mouseleave="closeTip">{{ node.code }}</div>
          <div class="questDesc" :data-qid="node.id">{{ node.desc }}</div>
          <div class="questTrack" v-if="node.tracking">
            <div class="questOverride questMinus hover" @click="$emit('track', node.id, -1)">-</div>
            <div class="questCount" :title="node.tracking.title || null">{{ node.tracking.text }}</div>
            <div class="questOverride questAdd hover" @click="$emit('track', node.id, 1)">+</div>
            <div class="questToggle hover" @click="$emit('toggle', node.id)"><img src="../../assets/img/ui/arrow.png" alt="Quest arrow"></div>
            <div class="questRemove hover" @click="$emit('remove', node.id)"><img src="../../assets/img/ui/sunk.png" alt="Quest removal"></div>
          </div>
        </div>
        <ul class="questChildren" v-if="node.children.length">
          <quest-branch v-for="child in node.children" :key="child.id" :node="child" :hide-completed="hideCompleted"
            @track="(id, step) => $emit('track', id, step)" @toggle="(id) => $emit('toggle', id)" @remove="(id) => $emit('remove', id)"></quest-branch>
        </ul>
      </li>`,
    methods: {
      openTip(event) {
        $(event.target).next().tooltip("open");
      },
      closeTip(event) {
        $(event.target).next().tooltip("close");
      },
    },
  };

  KC3Strategy2.components.Flowchart = KC3Strategy2.loadComponent(
    "components/flowchart/flowchart.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
        QuestBranch,
      },
      data: () => ({
        showingAll: false,
        showQuestName: false,
        hideCompleted: false,
        filter: null,
        periods: PERIODS.map((period, index) => [period, PERIOD_TERMS[index]]),
        rewardFilters: REWARD_FILTERS,
        loaded: false,
        version: 0,
      }),
      computed: {
        tree() {
          if (!this.loaded) {
            return { roots: [], extras: [] };
          }
          this.version; // eslint-disable-line no-unused-expressions
          const flowchartIds = [];
          const roots = ROOT_QUEST_IDS.map((questId) => this.seedBranch(questId, flowchartIds));
          // Other non-flowchart quests, sort by ID like in-game
          const extras = Object.values(KC3QuestManager.list)
            .filter((quest) => quest.id > 0 && !flowchartIds.includes(quest.id))
            .sort((a, b) => a.id - b.id)
            .map((quest) => this.otherQuest(quest));
          this.applyFilter(roots, extras);
          return { roots, extras };
        },
      },
      watch: {
        tree() {
          this.$nextTick(() => this.setupTooltips());
        },
      },
      mounted() {
        this.cancelLoad = KC3Strategy2.utils.afterPaint(() => this.reload());
      },
      beforeUnmount() {
        this.cancelLoad();
        $(this.$el).hideChildrenTooltips();
      },
      methods: {
        /** Prepares latest quests data. */
        reload() {
          KC3QuestManager.load();
          this.loaded = true;
          this.version += 1;
        },

        // #region NODES

        /** Add a branch item to the flowchart. */
        seedBranch(questId, flowchartIds) {
          // Add this quest to flowchartIds used as exceptions from extra quests at bottom
          flowchartIds.push(questId);
          const thisQuest = KC3Meta.quest(questId);
          const node = {
            id: questId,
            code: thisQuest.code,
            iconClass: [KC3Quest.getIconClass(questId)],
            desc: this.showQuestName ? thisQuest.name : KC3Quest.removeHtmlLinebreak(thisQuest.desc),
            rewards: thisQuest.rewardConsumables,
            statusClass: "disabled",
            tracking: null,
            children: [],
            itemClass: [],
          };
          // If we have player data about the quest, not just metadata from json
          if (KC3QuestManager.exists(questId)) {
            const questRecord = KC3QuestManager.get(questId);
            node.labelClass = questRecord.getLabelClass();
            node.iconClass.push(node.labelClass);
            if (questRecord.tracking) {
              node.tracking = {
                text: questRecord.outputShort(),
                title: questRecord.tracking.length > 1 ? questRecord.outputShort(true) : "",
              };
            }
            node.statusClass = STATUS_CLASSES[questRecord.status] || "disabled";
            if (questRecord.status === 2) node.iconClass.push("progress");
            if (questRecord.status === 3) node.iconClass.push("ticked");
          }
          // If the quest has children, show them under me
          (thisQuest.unlock || []).forEach((childId) => {
            if (KC3QuestManager.isPeriod(childId)) {
              node.children.push(this.seedBranch(childId, flowchartIds));
            }
          });
          // Complete with no incomplete quest below: hidden by "hide completed"
          node.allComplete = node.statusClass === "complete" && node.children.every((child) => child.allComplete);
          return node;
        },
        /** Add quest row to normal list. */
        otherQuest(quest) {
          const questMeta = KC3Meta.quest(quest.id);
          const statusClass = STATUS_CLASSES[quest.status] || "disabled";
          return {
            id: quest.id,
            code: questMeta.code || quest.id,
            labelClass: quest.getLabelClass(),
            iconClass: [quest.getIconClass(), quest.getLabelClass(), { ticked: quest.status === 3 }],
            desc: (this.showQuestName ? questMeta.name : KC3Quest.removeHtmlLinebreak(questMeta.desc))
              || KC3Meta.term("UntranslatedQuest"),
            rewards: questMeta.rewardConsumables,
            statusClass,
            children: [],
            itemClass: [statusClass],
          };
        },

        // #endregion

        // #region FILTERS

        /**
         * Hide items not matching the filter; the parents of a matching item stay shown.
         * Reward matches get a class that shows the reward icon.
         */
        applyFilter(roots, extras) {
          const filter = this.filter;
          const matches = (node) => {
            if (!filter) return true;
            if (filter.period) return node.labelClass === "label_" + filter.period;
            return !!node.rewards && node.rewards[filter.reward] > 0;
          };
          const visit = (node) => {
            const self = matches(node);
            const childVisible = node.children.map(visit).some((visible) => visible);
            node.itemClass = node.itemClass.filter((name) => !REWARD_FILTER_CLASSES.includes(name) && name !== "questFilterHidden");
            if (filter && !filter.period && self) node.itemClass.push(REWARD_FILTER_CLASSES[filter.reward]);
            if (!self && !childVisible) node.itemClass.push("questFilterHidden");
            return self || childVisible;
          };
          roots.forEach(visit);
          extras.forEach(visit);
        },
        setFilter(filter) {
          this.filter = filter;
        },

        // #endregion

        // #region ACTIONS

        resetQuests(method, ...args) {
          if (confirm(KC3Meta.term("QuestFlowchartConfirm"))) {
            KC3QuestManager[method](...args);
            this.reload();
          }
        },
        resetYearlies() {
          if (confirm(KC3Meta.term("QuestFlowchartYearlyPrompt"))) {
            this.resetQuests("resetYearlies", "all");
          } else {
            this.resetQuests("resetYearlies");
          }
        },
        resetAll() {
          if (confirm(KC3Meta.term("QuestFlowchartAllPrompt"))) {
            KC3QuestManager.clear();
            this.reload();
          }
        },
        /** Manual quest count overrides. */
        trackQuest(questId, step) {
          const editingQuest = KC3QuestManager.get(questId);
          if (typeof editingQuest.tracking != "undefined") {
            const count = editingQuest.tracking[0];
            if (step > 0 && count[0] < count[1]) count[0]++;
            if (step < 0 && count[0] > 0) count[0]--;
            KC3QuestManager.save();
            this.version += 1;
          }
        },
        /** Manual override quest status. */
        toggleQuest(questId) {
          const editingQuest = KC3QuestManager.get(questId);
          console.log("Quest status before", editingQuest.status);
          editingQuest.status++;
          if (editingQuest.status >= 4) editingQuest.status = 0;
          KC3QuestManager.save();
          this.reload();
        },
        /** Manual remove quest. */
        removeQuest(questId) {
          const removingQuest = KC3QuestManager.get(questId);
          console.log("Quest to be removed", removingQuest);
          if (KC3QuestManager.remove(removingQuest)) {
            KC3QuestManager.save();
            this.reload();
          }
        },
        openTip(event) {
          $(event.target).next().tooltip("open");
        },
        closeTip(event) {
          $(event.target).next().tooltip("close");
        },
        setupTooltips() {
          $(this.$el).find(".questDesc[data-qid]").each(function () {
            const questId = Number(this.dataset.qid);
            const isFlow = !!$(this).closest(".flowchart").length;
            $(this).lazyTooltip(() => (isFlow
              ? KC3QuestManager.buildHtmlTooltip(questId, KC3Meta.quest(questId), true, false)
              : KC3QuestManager.buildHtmlTooltip(questId, KC3Meta.quest(questId))));
          });
          $(this.$el).find(".questCount[title]").lazyInitTooltip();
        },

        // #endregion
      },
    }
  );
})();
