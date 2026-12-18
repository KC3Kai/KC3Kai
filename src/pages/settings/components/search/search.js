(() => {
  "use strict";
  /* global KC3Settings, KC3SettingsSearch */

  const store = KC3Settings.store;

  /**
   * Escape text for v-html.
   * @param {string} text
   * @returns {string}
   */
  const escapeHtml = (text) => String(text).replace(/[&<>"]/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
  }[char]));

  KC3Settings.components["settings-search"] = KC3Settings.loadComponent("components/search/search.html", {
    props: {
      /** Search index from `KC3SettingsSearch.buildIndex`. */
      index: { type: Array, required: true },
      /** Setting objects by config key, for the value search. */
      settings: { type: Object, required: true },
    },

    emits: [
      "pick",
    ],

    data: () => ({
      query: "",
      open: false,
      wasFocused: false,
      selected: 0,
    }),

    computed: {
      /** Not-default filter of the page, shared in the store. */
      changedOnly: {
        get() {
          return store.state.changedOnly;
        },

        set(value) {
          store.state.changedOnly = value;
        },
      },

      /** @returns {boolean} true when there is something to search for */
      searching() {
        return !!this.query.trim();
      },

      /** @returns {Object[]} search results */
      results() {
        const query = `${this.changedOnly ? KC3SettingsSearch.CHANGED_WORD : ""} ${this.query}`;
        return KC3SettingsSearch.search(this.index, query, {
          valueOf: (id) => store.textOf(this.settings[id]),
          isChanged: (id) => store.isChanged(id),
          labels: {
            choice: this.$t("SettingsSearchChoice"),
            tooltip: this.$t("SettingsSearchTooltip"),
            config: this.$t("SettingsSearchConfig"),
            value: this.$t("SettingsSearchValue"),
          },
        });
      },

      /** @returns {number} shown settings that are not at their default */
      changedCount() {
        return this.index.filter((entry) => store.isChanged(entry.id)).length;
      },
    },

    watch: {
      query() {
        this.selected = 0;
        this.open = true;
      },
    },

    mounted() {
      this.pageKeydown = (event) => {
        const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
        if ((event.ctrlKey && event.key === "f") || (event.key === "/" && !typing)) {
          event.preventDefault();
          this.$refs.input.focus();
          this.$refs.input.select();
        }
      };
      this.pageClick = (event) => {
        if (!event.target.closest(".settings-search")) {
          this.open = false;
        }
      };
      document.addEventListener("keydown", this.pageKeydown);
      document.addEventListener("click", this.pageClick);
    },

    unmounted() {
      document.removeEventListener("keydown", this.pageKeydown);
      document.removeEventListener("click", this.pageClick);
    },

    methods: {
      /** @returns {boolean} true when the search box has the focus */
      isFocused() {
        return document.activeElement === this.$refs.input;
      },

      /** The first click selects all, so typing replaces the query. */
      selectOnFirstClick() {
        if (!this.wasFocused) {
          this.$refs.input.select();
        }
      },

      /** Turn the not-default filter of the page on or off. */
      toggleChangedOnly() {
        this.changedOnly = !this.changedOnly;
      },

      /** ↑/↓ move in the results, Enter opens one, Escape clears the search. */
      keydown(event) {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          const step = event.key === "ArrowDown" ? 1 : -1;
          this.selected = Math.min(Math.max(this.selected + step, 0), Math.max(this.results.length - 1, 0));
          event.preventDefault();
          this.$nextTick(() => {
            const selected = this.$el.parentElement.querySelector(".settings-result.is-selected");
            if (selected) {
              selected.scrollIntoView({ block: "nearest" });
            }
          });
          return;
        }
        if (event.key === "Enter" && this.results[this.selected]) {
          this.pick(this.results[this.selected]);
          return;
        }
        if (event.key === "Escape") {
          this.query = "";
          this.changedOnly = false;
          this.open = false;
          this.$refs.input.blur();
        }
      },

      /** Close the results and send the picked setting to the page. */
      pick(result) {
        this.open = false;
        this.$refs.input.blur();
        this.$emit("pick", result.id);
      },

      /** @returns {string} HTML with the query words marked */
      highlight(text) {
        const words = KC3SettingsSearch.parse(this.query).words
          .map((word) => escapeHtml(word).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
        const html = escapeHtml(text);
        return words.length ? html.replace(new RegExp(`(${words.join("|")})`, "ig"), "<mark>$1</mark>") : html;
      },
    },
  });
})();
