(() => {
  "use strict";
  /* global KC3Strategy2 */

  const ITEMS_PER_PAGE = 20;
  const VISIBLE_PAGES = 9;
  const ENTRY_BACKGROUNDS = {
    error: "bg-danger",
    warn: "bg-warning",
    info: "bg-info",
    log: "bg-success",
  };

  /** Filters are kept for the session, like the classic tab definition. */
  const filterState = {
    logTypes: {
      log: true,
      info: true,
      warn: true,
      error: true,
    },
    contexts: {
      "Background": true,
      "Strategy Room": true,
      "Devtools": true,
      "Content Script": true,
    },
    logSearch: "",
  };

  // #region STRING FORMATTING

  /** Remove the chrome-extension prefix from the stack trace to save space. */
  const formatStack = (stack) => (stack || "").replace(/chrome-extension:\/\/[^/]+\//g, "src/");

  const getCallsite = (stack) => {
    const top = formatStack(stack).split(/\r?\n/)[1];
    if (!top) {
      return { full: "?", short: "?" };
    }
    const full = top.indexOf(" (") > -1
      // named func
      ? top.split(" (")[1].trimRight().slice(0, -1)
      // anonymous func
      : top.split("at ")[1] || "";
    return {
      full,
      short: full.substring(full.lastIndexOf("/") + 1, ((full.lastIndexOf(":") + 1) || (full.length + 1)) - 1),
    };
  };

  // #endregion

  // #region DATABASE

  const filterFuncs = {
    logTypes: ({ type }) => filterState.logTypes[type],
    contexts: ({ context }) => filterState.contexts[context],
    logSearch: ({ message, data, stack }) => {
      const searchString = filterState.logSearch.toLowerCase();
      const targets = message ? [message.concat(data)] : data;
      if (stack) {
        targets.push(getCallsite(stack).full);
      }
      return targets.some((target) => target.toLowerCase().includes(searchString));
    },
  };

  const composeFilters = () => Object.values(filterFuncs);

  // #endregion

  // #region ENTRIES

  const isDateSplit = ({ timestamp: t1 }, { timestamp: t2 }) => new Date(t1).getDate() !== new Date(t2).getDate();

  const createDateSeparator = ({ timestamp }) => ({
    type: "dateSeparator",
    date: new Date(timestamp).format("isoDate"),
  });

  /** Log entries with a date separator before each new day. */
  const splitByDate = (logEntries) => {
    if (!logEntries || logEntries.length === 0) {
      return [];
    }
    return logEntries.reduce((result, entry, index) => {
      if (index > 0 && isDateSplit(logEntries[index - 1], entry)) {
        result.push(createDateSeparator(entry));
      }
      result.push(entry);
      return result;
    }, [createDateSeparator(logEntries[0])]);
  };

  const buildEntry = (entry, index) => {
    if (entry.type === "dateSeparator") {
      return Object.assign({ key: "date-" + index }, entry);
    }
    if (!ENTRY_BACKGROUNDS[entry.type]) {
      throw new Error(`Bad log entry: ${JSON.stringify(entry)}`);
    }
    const callsite = getCallsite(entry.stack);
    const hasStack = entry.type === "error" || entry.type === "warn";
    return {
      key: index,
      type: entry.type,
      background: ENTRY_BACKGROUNDS[entry.type],
      timestamp: new Date(entry.timestamp).format("isoTime"),
      message: entry.message,
      dataline: entry.data.join(" ").substr(0, 72),
      data: entry.data,
      context: entry.context,
      source: callsite.short || "n/a",
      sourceFull: callsite.full,
      stack: hasStack ? formatStack(entry.stack) : null,
      expandable: entry.data.length > 0 || hasStack,
      expanded: false,
    };
  };

  // #endregion

  KC3Strategy2.components.Logger = KC3Strategy2.loadComponent(
    "components/logger/logger.html",
    {
      data: () => ({
        filterState,
        searchInput: filterState.logSearch,
        total: 0,
        page: 1,
        entries: [],
      }),
      computed: {
        totalPages() {
          return Math.max(Math.ceil(this.total / ITEMS_PER_PAGE), 1);
        },
        visiblePages() {
          if (this.totalPages <= VISIBLE_PAGES) {
            return Array.from({ length: this.totalPages }, (unused, index) => index + 1);
          }
          const start = Math.max(
            1,
            Math.min(this.page - Math.floor(VISIBLE_PAGES / 2), this.totalPages - VISIBLE_PAGES + 1)
          );
          return Array.from({ length: VISIBLE_PAGES }, (unused, index) => start + index);
        },
      },
      mounted() {
        this.cancelLoad = KC3Strategy2.utils.afterPaint(() => this.initPagination());
      },
      beforeUnmount() {
        this.cancelLoad();
        this.unmounted = true;
      },
      methods: {
        /** Counts the filtered entries, then shows the first page. */
        initPagination() {
          return KC3Database.count_log_entries(composeFilters())
            .then((entryCount) => {
              if (this.unmounted) return;
              this.total = entryCount;
              return this.renderPage(1);
            })
            .catch(this.logError);
        },
        go(page) {
          if (page < 1 || page > this.totalPages || page === this.page) {
            return;
          }
          this.renderPage(page);
        },
        renderPage(pageNumber) {
          this.page = pageNumber;
          return KC3Database.get_log_entries({
            pageNumber,
            itemsPerPage: ITEMS_PER_PAGE,
            filters: composeFilters(),
          })
            .then((logEntries) => {
              if (this.unmounted || this.page !== pageNumber) return;
              this.entries = splitByDate(logEntries).map(buildEntry);
            })
            .catch(this.logError);
        },
        toggleFilter(filterType, key, event) {
          filterState[filterType][key] = event.target.checked;
          this.initPagination();
        },
        search() {
          filterState.logSearch = this.searchInput;
          this.initPagination();
        },
        clearLogs() {
          KC3Database.delete_log_entries().then(() => this.initPagination());
        },
        toggleEntry(entry) {
          if (entry.expandable) entry.expanded = !entry.expanded;
        },
        logError(error) {
          KC3Log.console.error(error, error.stack);
        },
      },
    }
  );
})();
