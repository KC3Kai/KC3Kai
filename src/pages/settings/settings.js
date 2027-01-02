(() => {
  "use strict";
  /* global Vue, KC3Settings, KC3SettingsData, KC3SettingsSearch, IntersectionObserver, cancelAnimationFrame, performance, getComputedStyle */

  ConfigManager.load();
  KC3Settings.initLanguage();

  /** Time a row found by the search flashes, in ms. */
  const FLASH_TIME = 1600;

  /** Time of a smooth scroll, in ms; the browser's smooth scroll is slower and has no speed setting. */
  const SCROLL_TIME = 300;

  /** Frame request of the running smooth scroll. */
  let scrollFrame = 0;

  /**
   * Scroll the window smoothly to a position, in `SCROLL_TIME`; no animation when the user reduces motion.
   * @param {number} top - scroll position, in px
   */
  const scrollWindow = (top) => {
    cancelAnimationFrame(scrollFrame);
    const end = Math.max(0, Math.min(top, document.documentElement.scrollHeight - window.innerHeight));
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      window.scrollTo({ top: end, behavior: "instant" });
      return;
    }
    const start = window.scrollY;
    const startTime = performance.now();
    const step = (now) => {
      const progress = Math.min((now - startTime) / SCROLL_TIME, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      window.scrollTo({ top: start + (end - start) * eased, behavior: "instant" });
      if (progress < 1) {
        scrollFrame = requestAnimationFrame(step);
      }
    };
    scrollFrame = requestAnimationFrame(step);
  };

  /**
   * Scroll position that shows an element at the top, below the sticky header.
   * @param {Element} element
   * @returns {number} in px
   */
  const topOf = (element) => element.getBoundingClientRect().top
    + window.scrollY
    - (parseFloat(getComputedStyle(element).scrollMarginTop) || 0);

  const term = KC3Settings.store.term;

  /**
   * Styled tooltips for the `[title]` elements under `root`, made on the first hover, like SR2:
   * nothing is made before a hover, so many rows cost nothing.
   * They open on hover only and close on a click, so a clicked button does not keep one open.
   * @param {Element} root - one listener here covers all children, also later ones
   */
  const lazyTooltips = (root) => {
    root.addEventListener("mouseover", (event) => {
      const target = event.target.closest("[title]:not([disabled])");
      if (!target || !root.contains(target) || $(target).tooltip("instance")) {
        return;
      }
      // jQuery UI also opens on focus and closes only on blur; hover only here
      $(target).lazyInitTooltip().off("focusin");
      // The new widget did not see this mouseover: open it with this event
      $(target).tooltip("open", $.event.fix(event));
    });
    root.addEventListener("mousedown", () => {
      $(root).find("[aria-describedby]").each((index, element) => {
        if ($(element).tooltip("instance")) {
          $(element).tooltip("close");
        }
      });
    });
  };

  /**
   * Shown items of a section: hidden settings and hidden headings with their settings removed.
   * @param {Object[]} contents - section contents
   * @returns {Object[]} headings get an `anchor`
   */
  const shownItems = (contents) => {
    let headingHidden = false;
    return contents
      .filter((item) => {
        if (item.heading) {
          headingHidden = !!item.hide;
          return !headingHidden;
        }
        return !item.hide && !headingHidden;
      })
      .map((item) => (item.heading
        ? Object.assign({ anchor: KC3SettingsData.anchorOf(item.heading) }, item)
        : item));
  };

  /**
   * Items of a section that are not at their default; a heading stays when a setting under it stays.
   * @param {Object[]} items - shown items of a section
   * @returns {Object[]}
   */
  const changedItems = (items) => items.filter((item, position) => {
    if (!item.heading) {
      return KC3Settings.store.isChanged(item.id);
    }
    const after = items.slice(position + 1);
    const end = after.findIndex((other) => other.heading);
    return (end < 0 ? after : after.slice(0, end)).some((other) => KC3Settings.store.isChanged(other.id));
  });

  /**
   * Page model of settings.json: hidden items removed, anchors and titles added.
   * @param {Object[]} data - settings.json
   * @returns {Object[]} groups with `anchor`, `title` and shown `sections`
   */
  const prepareGroups = (data) => data.map((group) => ({
    anchor: KC3SettingsData.anchorOf(group.group),
    title: term(group.group),
    icon: group.icon,
    sections: group.sections
      .filter((section) => !section.hide)
      .map((section) => ({
        key: section.section,
        anchor: KC3SettingsData.anchorOf(section.section),
        aliases: section.aliases || [],
        title: term(section.title || section.section),
        desc: section.desc ? term(section.desc) : "",
        help: section.help || "",
        deprecated: !!section.deprecated,
        items: shownItems(section.contents),
      }))
      .filter((section) => section.items.length),
  }));

  const app = {
    props: {
      /** settings.json */
      data: { type: Array, required: true },
    },

    data() {
      return {
        /** Setting objects by config key. */
        settingsById: Object.fromEntries(
          KC3SettingsData.allSettings(this.data).map((setting) => [setting.id, setting])
        ),
        navOpen: false,
        activeGroup: "",
        activeSection: "",
        flashId: "",
      };
    },

    computed: {
      /** @returns {Object[]} page model of settings.json, in the current language */
      groups() {
        return prepareGroups(this.data);
      },

      /** @returns {Object[]} search index, in the current language */
      index() {
        return KC3SettingsSearch.buildIndex(this.data, term);
      },

      /** @returns {boolean} true in the light mode */
      isLight() {
        return KC3Settings.store.valueOf("settings_theme") === "light";
      },

      /** @returns {Object[]} groups to show: all, or only the settings not at their default */
      shownGroups() {
        if (!KC3Settings.store.state.changedOnly) {
          return this.groups;
        }
        return this.groups
          .map((group) => Object.assign({}, group, {
            sections: group.sections
              .map((section) => Object.assign({}, section, { items: changedItems(section.items) }))
              .filter((section) => section.items.length),
          }))
          .filter((group) => group.sections.length);
      },
    },

    watch: {
      /** Also after another page saved the config; `settings-theme.js` sets the first value. */
      isLight() {
        document.documentElement.dataset.theme = ConfigManager.settings_theme;
      },

      /** Cards come and go with the filter, so the scroll spy watches the new ones. */
      shownGroups() {
        // jQuery UI puts tooltips on body; a row the filter removed leaves its tooltip open
        $("body > .ui-tooltip").remove();
        this.$nextTick(() => this.observeCards());
      },
    },

    mounted() {
      lazyTooltips(this.$el);
      this.watchScroll();
      this.openHash();
    },

    unmounted() {
      this.observer.disconnect();
      clearTimeout(this.flashTimer);
    },

    methods: {
      /** Change between the dark and the light mode. */
      toggleTheme() {
        KC3Settings.store.save({ id: "settings_theme" }, this.isLight ? "dark" : "light");
      },

      /** Scroll to a search result and flash its row. */
      pick(id) {
        this.scrollTo(`setting-${id}`);
        this.flashId = "";
        this.$nextTick(() => {
          this.flashId = id;
          clearTimeout(this.flashTimer);
          this.flashTimer = setTimeout(() => {
            this.flashId = "";
          }, FLASH_TIME);
        });
      },

      /**
       * Scroll smoothly to an element and close the drawer.
       * @param {string} id - element id
       */
      scrollTo(id) {
        const target = document.getElementById(id);
        this.navOpen = false;
        if (!target) {
          return;
        }
        scrollWindow(topOf(target));
        window.history.replaceState(null, "", `#${id}`);
      },

      /** Scroll to the anchor in the URL, like the old page. */
      openHash() {
        const id = decodeURIComponent(window.location.hash.slice(1));
        const target = id && document.getElementById(id);
        if (target) {
          target.scrollIntoView({ behavior: "instant", block: "start" });
        }
      },

      /**
       * Scroll the window smoothly to the top or the bottom.
       * @param {boolean} bottom - true for the bottom
       */
      scrollToEdge(bottom) {
        scrollWindow(bottom ? document.documentElement.scrollHeight : 0);
      },

      /** Mark the group and section on screen in the sidebar. */
      watchScroll() {
        this.observer = new IntersectionObserver((entries) => {
          entries.filter((entry) => entry.isIntersecting).forEach((entry) => {
            this.activeSection = entry.target.id;
            this.activeGroup = entry.target.dataset.group;
          });
        }, { rootMargin: "-80px 0px -70% 0px" });
        this.observeCards();
      },

      /** Let the scroll spy watch the cards on the page. */
      observeCards() {
        this.observer.disconnect();
        this.$el.querySelectorAll(".settings-card").forEach((card) => this.observer.observe(card));
      },
    },
  };

  /** Component names, in the order their templates load. */
  const componentNames = Object.keys(KC3Settings.components);

  Promise.all([
    fetch("settings.html").then((response) => response.text()),
    fetch("../../data/settings.json").then((response) => response.json()),
    ...componentNames.map((name) => KC3Settings.components[name]),
  ]).then(([template, data, ...components]) => {
    const vueApp = Vue.createApp(Object.assign({ template }, app), { data });
    vueApp.config.globalProperties.$t = term;
    componentNames.forEach((name, position) => vueApp.component(name, components[position]));
    vueApp.mount("#app");
  });
})();
