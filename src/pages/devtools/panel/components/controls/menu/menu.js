/* global KC3PanelApp */

(() => {
  "use strict";

  /** In the row while there is room, then in the menu */
  const BUTTONS_ROW = [
    "ss1",
    "mute",
    "export",
    "reload_iframe",
    "ss_panel",
  ];

  /** Always in the menu */
  const BUTTONS_MENU = [
    "resize",
    "reload_quests",
    "reload_quotes",
  ];

  /** Every theme has room for this number of buttons, with the menu button */
  const SLOTS_MIN = 4;

  /** Custom CSS can set the names of the buttons that come first, for example `ss_panel export` */
  const FIRST_VARIABLE = "--first-buttons";

  const findButton = (name) => KC3PanelApp.controls.BUTTONS.find((button) => button.name === name);

  /** As many buttons as the row has room for, and a menu with the other ones. */
  KC3PanelApp.define("controls-menu", {
    data: () => ({
      /** Open menu: `mute`, `more` or null */
      openGroup: null,
      slots: SLOTS_MIN,
      /** Names from custom CSS: hidden buttons in the row, and buttons that come first */
      hiddenNames: [],
      firstNames: [],
    }),
    computed: {
      sortedNames() {
        const first = this.firstNames.filter((name) => BUTTONS_ROW.includes(name));
        return [...new Set([...first, ...BUTTONS_ROW])];
      },

      rowNames() {
        // The menu button uses one place, and a hidden button uses none
        let places = this.slots - 1;
        return this.sortedNames.filter((name) => {
          if (places <= 0) {
            return false;
          }
          places -= this.hiddenNames.includes(name) ? 0 : 1;
          return true;
        });
      },

      rowButtons() {
        return this.rowNames.map(findButton);
      },

      menuButtons() {
        const rest = this.sortedNames.filter((name) => !this.rowNames.includes(name));
        // The alert button is below the sound button, if custom CSS keeps that one in the row
        const hasAlert = this.store.options.hasTaihaSound
          && (rest.includes("mute") || this.hiddenNames.includes("mute"));
        return [...rest, ...(hasAlert ? ["alert_toggle"] : []), ...BUTTONS_MENU].map(findButton);
      },
    },
    created() {
      this.alertButton = findButton("alert_toggle");
      // Without submenus: only the delay before it closes
      this.hoverMenu = HoverMenu.create({
        onClose: () => {
          this.openGroup = null;
        },
      });
      // A new object after each change of the theme, the settings or the custom CSS
      this.$watch(() => this.store.styleVars, () => this.measure(), { flush: "post" });
    },
    mounted() {
      this.observer = new ResizeObserver(() => this.measure());
      this.observer.observe(this.$refs.row.parentElement);
      this.measure();
    },
    updated() {
      this.measure();
    },
    unmounted() {
      this.observer.disconnect();
      this.hoverMenu.reset();
    },
    methods: {
      open(group) {
        this.hoverMenu.hold();
        this.openGroup = group;
      },

      close() {
        this.hoverMenu.reset();
        this.openGroup = null;
      },

      /** Count the buttons that fit after the fleet buttons, or in a line of their own. */
      countSlots() {
        const { row, more } = this.$refs;
        const fleets = row.parentElement.querySelector(".fleet_lbas");
        const gap = parseFloat(window.getComputedStyle(row).columnGap) || 0;
        const step = more.offsetWidth + gap;
        // With the smallest row: a long one can go to the next line only because it is long
        row.style.width = `${SLOTS_MIN * step}px`;
        const hasOwnLine = row.offsetTop >= fleets.offsetTop + fleets.offsetHeight;
        const room = hasOwnLine
          ? row.parentElement.clientWidth - row.offsetLeft
          : row.offsetLeft + row.offsetWidth - fleets.offsetLeft - fleets.offsetWidth;
        row.style.width = "";
        // No gap after the last button
        return Math.max(Math.floor((room + gap) / step) || 0, SLOTS_MIN);
      },

      measure() {
        const { row } = this.$refs;
        // A button that is not on the page yet is measured after the update
        const isHidden = (name) => row.querySelector(`.btn_${name}`)?.offsetWidth === 0;
        this.slots = this.countSlots();
        this.firstNames = KC3PanelApp.keepEqual(this.firstNames,
          window.getComputedStyle(row).getPropertyValue(FIRST_VARIABLE).split(/[\s,]+/));
        this.hiddenNames = KC3PanelApp.keepEqual(this.hiddenNames, this.rowNames.filter(isHidden));
      },
    },
  });
})();
