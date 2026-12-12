(() => {
  "use strict";
  /* global KC3Strategy2 */

  /**
   * Padding plus border of the child row, in px: the row moves up by it,
   * so its first children are level with the option.
   * @type {number}
   */
  const ROW_INSET = 7;

  /**
   * Dropdown of icons only, with a blank option first.
   * Emits `update:modelValue` with the picked id, or "" for blank.
   * An option with `children` shows them in a row on hover; a pick
   * there emits `pick-child`.
   */
  KC3Strategy2.components.IconSelect = KC3Strategy2.loadComponent(
    "components/icon-select/icon-select.html",
    {
      props: {
        /**
         * Options `{ id: string, icon: string (URL), title: string }`;
         * `text` shows when there is no icon; optional
         * `children: [{ id, icon, title }]` show in a row on hover.
         */
        options: {
          type: Array,
          required: true,
        },
        /** Picked id, "" = blank. */
        modelValue: {
          type: String,
          default: "",
        },
        /** Title of the blank option. */
        blankTitle: {
          type: String,
          default: "",
        },
        /** Short text shown in the blank option box. */
        blankText: {
          type: String,
          default: "",
        },
        /** Icon URL of the blank option; `blankText` shows when empty. */
        blankIcon: {
          type: String,
          default: "",
        },
        /** Picked child id of the picked option, "" = none. */
        childValue: {
          type: String,
          default: "",
        },
      },
      emits: [
        "update:modelValue",
        "pick-child",
      ],
      data: () => ({
        open: false,
        /** Id of the option whose children show, "" = none. */
        hoverId: "",
        /** Position of the child row in the dropdown, in px. */
        rowTop: 0,
        rowLeft: 0,
      }),
      computed: {
        /** The blank option, then the given options. */
        allOptions() {
          return [{ id: "", icon: this.blankIcon, text: this.blankText, title: this.blankTitle }].concat(this.options);
        },
        /** The picked option, or the blank one. */
        picked() {
          return this.allOptions.find((option) => option.id === this.modelValue) || this.allOptions[0];
        },
        /** The open option with children under the pointer, or undefined. */
        hoverOption() {
          return this.open
            ? this.options.find((option) => option.id === this.hoverId && option.children)
            : undefined;
        },
      },
      watch: {
        open(value) {
          if (!value) {
            this.hoverId = "";
          }
        },
      },
      methods: {
        /**
         * Close the list and emit the id.
         * @param {string} id - Option id, "" = blank.
         */
        pick(id) {
          this.open = false;
          this.$emit("update:modelValue", id);
        },

        /**
         * Show the children of the option under the pointer, right of the
         * list, their first line level with the option.
         * @param {Object} option - The option under the pointer.
         * @param {MouseEvent} event - Its mouseover event.
         */
        hover(option, event) {
          this.hoverId = option.children
            ? option.id
            : "";
          if (!this.hoverId) {
            return;
          }
          const item = event.currentTarget;
          const list = item.parentElement;
          // The row is outside the list, else the list scroll cuts it
          this.rowTop = list.offsetTop + list.clientTop + item.offsetTop - list.scrollTop - ROW_INSET;
          this.rowLeft = list.offsetLeft + list.offsetWidth;
        },

        /**
         * Close the list and emit the hovered option and the child id.
         * @param {string} childId - Child id.
         */
        pickChild(childId) {
          const parentId = this.hoverId;
          this.open = false;
          this.$emit("pick-child", parentId, childId);
        },
      },
    }
  );
})();
