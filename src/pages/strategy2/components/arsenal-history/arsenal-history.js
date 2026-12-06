(() => {
  "use strict";
  /* global KC3Strategy2, KC3Database, KC3Master, KC3Meta, KC3Translation */

  const Constants = KC3Strategy2.arsenalHistoryConstants;

  const compareNum = (lhs, rhs, op = "=") => {
    switch (op) {
      case ">": case ">=": return Number(lhs) >= Number(rhs);
      case "<": case "<=": return Number(lhs) <= Number(rhs);
      case "#": case "!=": return Number(lhs) !== Number(rhs);
      default: return Number(lhs) === Number(rhs);
    }
  };

  /**
   * Build the record filter. A falsy value is an unfiltered property.
   * @param {Object} filters - Current filter values.
   * @param {boolean} recipeOnly - Ignore the result filter.
   * @returns {Function} Record predicate.
   */
  const makeFilter = (filters, recipeOnly) => {
    const values = Object.assign({}, filters);
    return (r) => (!values.flagship || r.flag === values.flagship)
      // note: data type of `rsc?` and `devmat` in DB is string
      && Constants.RESOURCES.every((rsc) => !values[rsc.key]
        || compareNum(r[rsc.field], values[rsc.key], values[`${rsc.key}Op`]))
      && (!values.devmat || Number(r.devmat) === values.devmat)
      && (!!recipeOnly || !values.result || r.result === values.result);
  };

  const emptyInputs = () => Object.fromEntries(
    Constants.RESOURCES.map((rsc) => [rsc.key, ""])
  );

  KC3Strategy2.components.ArsenalHistory = KC3Strategy2.loadComponent(
    "components/arsenal-history/arsenal-history.html",
    {
      props: {
        mode: { type: String, required: true },
      },
      data() {
        const config = Constants.MODES[this.mode];
        return {
          helpVisible: false,
          filters: {},
          inputs: emptyInputs(),
          itemsPerPage: config.itemsPerPage,
          page: 1,
          totalItems: 0,
          filteredItems: 0,
          rows: [],
          failed: false,
          secretaryOptions: [],
          resultOptions: [],
        };
      },
      computed: {
        config() {
          return Constants.MODES[this.mode];
        },
        resources() {
          return Constants.RESOURCES.map((rsc, index) => Object.assign({
            title: this.config.rscTitles[index],
            pattern: `^[=#<>]?\\d{0,${this.config.rscDigits}}$`,
            maxlength: this.config.rscDigits + 1,
          }, rsc));
        },
        totalPages() {
          return Math.ceil(this.filteredItems / this.itemsPerPage);
        },
        visiblePages() {
          const count = Constants.VISIBLE_PAGES;
          if (this.totalPages <= count) {
            return Array.from({ length: this.totalPages }, (unused, index) => index + 1);
          }
          const start = Math.max(
            1,
            Math.min(this.page - Math.floor(count / 2), this.totalPages - count + 1)
          );
          return Array.from({ length: count }, (unused, index) => start + index);
        },
        /** The paging term has spans named after the values they show. */
        pagingInfoHtml() {
          const values = {
            total_page: this.totalPages,
            filtered_items: this.filteredItems,
            total_items: this.totalItems,
            percent: this.totalItems
              ? Math.qckInt("round", this.filteredItems / this.totalItems * 100, 1)
              : 0,
          };
          return KC3Meta.term("ArsenalHistoryPagingInfoLineLabel").replace(
            /(<span class="(\w+)">)0(<\/span>)/g,
            (match, open, name, close) => open + values[name] + close
          );
        },
      },
      created() {
        this.pageSizes = Constants.PAGE_SIZES;
        this.devmatOptions = Constants.DEVMAT_OPTIONS;
        this.locale = KC3Translation.getLocale();
        this.request = 0;
        this.alive = true;
        this.cancelLoad = null;
      },
      mounted() {
        this.cancelLoad = KC3Strategy2.utils.afterPaint(() => {
          this.loadOptions();
          this.showList();
        });
      },
      beforeUnmount() {
        this.alive = false;
        if (this.cancelLoad) {
          this.cancelLoad();
        }
      },
      methods: {
        /* DATA
        ------------------------------*/

        /**
         * Call a database method of this mode's table.
         * @param {string} action - `count`, `get` or `uniquekeys`.
         * @param {...*} args - Method arguments.
         * @returns {Promise}
         */
        database(action, ...args) {
          return KC3Database[`${action}_${this.config.database}`](...args);
        },

        /** Fill the secretary and result selects with the keys in the DB. */
        loadOptions() {
          const toOptions = (keys, nameOf) => keys
            .filter((key) => key > 0)
            .map((id) => ({ id, name: nameOf(id) || "" }))
            .sort((a, b) => a.name.localeCompare(b.name, this.locale) || a.id - b.id);
          this.database("uniquekeys", "flag").then((keys) => {
            if (this.alive) {
              this.secretaryOptions = toOptions(keys, (id) => KC3Meta.shipName(id));
            }
          });
          this.database("uniquekeys", "result").then((keys) => {
            if (this.alive) {
              this.resultOptions = toOptions(keys, (id) => this.resultName(id));
            }
          });
        },

        /** Count the records of this recipe, then show the first page. */
        showList() {
          const request = ++this.request;
          const isStale = () => !this.alive || request !== this.request;
          this.failed = false;
          this.database("count", makeFilter(this.filters, true)).then((total) => {
            if (isStale()) {
              return null;
            }
            this.totalItems = total;
            // Do not need to count again if only filtering by recipe
            return total > 0 && this.filters.result
              ? this.database("count", makeFilter(this.filters, false))
              : total;
          }).then((filtered) => {
            if (isStale() || filtered === null) {
              return;
            }
            this.filteredItems = filtered;
            this.page = 1;
            this.rows = [];
            if (filtered > 0) {
              this.showPage(1);
            }
          }).catch((error) => {
            console.error(this.config.error, error);
            this.filteredItems = 0;
            this.rows = [];
            this.failed = true;
          });
        },

        /**
         * Load and show one page of records.
         * @param {number} pageNumber - 1-based page.
         */
        showPage(pageNumber) {
          const request = ++this.request;
          this.page = pageNumber;
          this.database("get", makeFilter(this.filters, false), pageNumber, this.itemsPerPage)
            .then((records) => {
              if (!this.alive || request !== this.request) {
                return;
              }
              this.rows = records.map((record) => this.buildRow(record));
            }).catch((error) => {
              console.error(this.config.error, error);
              this.rows = [];
              this.failed = true;
            });
        },

        /** Build the view data of one record. */
        buildRow(record) {
          const secretaryName = KC3Meta.shipName(record.flag);
          return {
            id: record.id,
            secretaryId: record.flag,
            secretaryIcon: KC3Meta.shipIcon(record.flag, undefined, false),
            secretaryName,
            resources: Constants.RESOURCES.map((rsc) => record[rsc.field]),
            devmat: record.devmat,
            resultId: record.result,
            resultIcon: this.resultIcon(record.result),
            resultName: this.resultName(record.result),
            // A failed crafting has no equipment
            resultFailed: record.result <= 0,
            time: KC3Strategy2.utils.formatDate(
              new Date(record.time * 1000),
              "yyyy-mm-dd HH:MM:ss",
              this.locale,
              Constants.DATE_TIME_OPTIONS
            ),
          };
        },

        isGearResult() {
          return this.config.result === "gear";
        },

        resultIcon(id) {
          if (!this.isGearResult()) {
            return KC3Meta.shipIcon(id, undefined, false);
          }
          return id > 0
            ? KC3Meta.itemIcon(KC3Master.slotitem(id).api_type[3])
            : "/assets/img/client/penguin.png";
        },

        resultName(id) {
          if (!this.isGearResult()) {
            return KC3Meta.shipName(id);
          }
          return id > 0 ? KC3Meta.gearName(KC3Master.slotitem(id).api_name) : "";
        },

        /* FILTERS
        ------------------------------*/

        /**
         * Apply a select filter.
         * @param {string} key - `flagship`, `result` or `devmat`.
         * @param {Event} event - Change event.
         */
        selectFilter(key, event) {
          this.filters[key] = Number(event.target.value);
          this.showList();
        },

        /** Apply a resource input when it loses focus and is valid. */
        applyResource(key, event) {
          if (!event.target.checkValidity()) {
            return;
          }
          const text = this.inputs[key];
          const oldValue = this.filters[key] || 0;
          const oldOp = this.filters[`${key}Op`];
          this.filters[key] = Number((text.match(/\d+$/) || [""])[0]) || 0;
          this.filters[`${key}Op`] = (text.match(/^[<=#>]/) || [])[0];
          if (oldValue !== this.filters[key] || oldOp !== this.filters[`${key}Op`]) {
            this.showList();
          }
        },

        resetFilters() {
          this.filters = {};
          this.inputs = emptyInputs();
          this.showList();
        },

        changePageSize(event) {
          this.itemsPerPage = Number(event.target.value) || this.config.itemsPerPage;
          this.showList();
        },

        /* PAGES
        ------------------------------*/

        go(pageNumber) {
          if (pageNumber < 1 || pageNumber > this.totalPages || pageNumber === this.page) {
            return;
          }
          this.showPage(pageNumber);
        },

        /* OPEN
        ------------------------------*/

        openShip(id) {
          KC3Strategy2.utils.gotoPage("mstship", { id });
        },

        openGear(id) {
          KC3Strategy2.utils.gotoPage("mstgear", { id });
        },

        openResult(row) {
          if (this.isGearResult()) {
            this.openGear(row.resultId);
          } else {
            this.openShip(row.resultId);
          }
        },
      },
    }
  );
})();
