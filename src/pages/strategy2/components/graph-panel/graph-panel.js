(() => {
  "use strict";
  /* global Vue, KC3Strategy2 */

  const graphConstants = KC3Strategy2.graphConstants;

  KC3Strategy2.components.GraphPanel = KC3Strategy2.loadComponent(
    "components/graph-panel/graph-panel.html",
    {
      props: {
        tableName: { type: String, required: true },
        items: { type: Object, required: true },
        mainGraph: { type: Boolean, default: false },
        singleDataset: { type: Boolean, default: false },
      },
      data() {
        const end = new Date();
        const start = new Date();
        start.setDate(end.getDate() - graphConstants.DEFAULT_FILTERS.daysBack);
        const enabled = {};
        this.items.dbkey.forEach((dbkey) => {
          enabled[dbkey] = true;
        });
        return {
          locale: KC3Translation.getLocale(),
          start: start.format(graphConstants.DATE_MASK),
          end: end.format(graphConstants.DATE_MASK),
          interval: graphConstants.DEFAULT_FILTERS.interval,
          intervalOptions: graphConstants.INTERVAL_OPTIONS,
          startZero: graphConstants.DEFAULT_FILTERS.startZero,
          showTooltips: graphConstants.DEFAULT_FILTERS.showTooltips,
          delta: graphConstants.DEFAULT_FILTERS.delta,
          enabled,
          selected: this.singleDataset ? this.items.dbkey[0] : null,
          loading: false,
          alive: true,
          title: "Loading...",
          chart: null,
        };
      },
      mounted() {
        this.refresh();
      },
      beforeUnmount() {
        this.alive = false;
        if (this.chart) {
          this.chart.destroy();
          this.chart = null;
        }
      },
      methods: {
        isEnabled(dbkey) {
          return this.singleDataset ? dbkey === this.selected : !!this.enabled[dbkey];
        },
        selectDataset(dbkey) {
          this.selected = dbkey;
          this.refresh();
        },
        plainItems() {
          const items = this.items;
          return {
            name: items.name.slice(),
            full: items.full.map((term) => KC3Meta.term(term)),
            dbkey: items.dbkey.slice(),
            colorhex: items.colorhex.slice(),
          };
        },
        refresh() {
          if (this.loading) {
            return;
          }
          this.loading = true;
          this.title = "Loading...";
          if (this.chart) {
            this.chart.destroy();
            this.chart = null;
          }
          this.collectData();
        },
        /** Get data via worker using specified filters */
        collectData() {
          const worker = new Worker(chrome.runtime.getURL(graphConstants.WORKER_PATH));
          worker.onmessage = (response) => {
            worker.terminate();
            if (!this.alive) {
              return;
            }
            if (!response.data) {
              this.loading = false;
              this.title = "Unable to render";
              return;
            }
            this.drawChart(response.data);
            this.loading = false;
          };
          worker.onerror = () => {
            worker.terminate();
            if (this.alive) {
              this.loading = false;
              this.title = "Unable to render";
            }
          };
          worker.postMessage({
            url: chrome.runtime.getURL(""),
            playerId: PlayerManager.hq.id,
            tableName: this.tableName,
            graphableItems: this.plainItems(),
            start: this.start,
            end: this.end,
            interval: Number(this.interval),
            delta: this.delta,
            isoFormat: ConfigManager.datetime_format === "iso",
          });
        },
        /** Re-draw the graph and date title */
        drawChart(data) {
          this.title = `${this.formatDate(new Date(this.start))} ~ ${this.formatDate(new Date(`${this.end} 00:00:00`))}`;
          // Ability to hide types
          const datasets = Object.keys(data.datasets)
            .filter((dbkey) => this.isEnabled(dbkey))
            // New chart JS only accepts an array, not object
            .map((dbkey) => data.datasets[dbkey]);
          const ctx = this.$refs.chart.getContext("2d");
          if (this.chart) {
            this.chart.destroy();
          }
          this.chart = Vue.markRaw(new Chart(ctx, {
            type: "line",
            data: {
              labels: data.labels,
              datasets,
            },
            options: {
              animation: { duration: 300 },
              plugins: {
                legend: { display: false },
                tooltip: {
                  enabled: this.showTooltips,
                  mode: "index",
                  intersect: false,
                },
              },
              scales: {
                y: {
                  beginAtZero: this.startZero,
                },
              },
            },
          }));
        },
        formatDate(date) {
          return KC3Strategy2.utils.formatDate(
            date,
            graphConstants.DATE_MASK,
            this.locale,
            graphConstants.DATE_OPTIONS
          );
        },
        applyPreset(name) {
          const preset = graphConstants.PRESETS[name];
          const end = new Date();
          const start = new Date();
          start.setDate(end.getDate() - preset.days);
          this.start = start.format(graphConstants.DATE_MASK);
          this.end = end.format(graphConstants.DATE_MASK);
          this.interval = preset.interval;
          this.refresh();
        },
      },
    }
  );
})();
