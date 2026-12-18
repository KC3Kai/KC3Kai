(() => {
  "use strict";
  /* global KC3Strategy2, KC3Meta */

  /**
   * Text input with a dropdown to pick one item by id or name.
   * Each option shows `[id]`, icon, name and raw name.
   * Typed text only narrows the dropdown; the value changes only on a pick.
   * Emits `update:modelValue` with the picked id, or 0 on clear.
   */
  KC3Strategy2.components.IdPicker = KC3Strategy2.loadComponent(
    "components/picker/id-picker.html",
    {
      props: {
        /** Results of `utils.searchOption`; must hold the picked id to show it. */
        options: {
          type: Array,
          required: true,
        },
        /** Picked id, 0 = none. */
        modelValue: {
          type: Number,
          default: 0,
        },
        placeholder: {
          type: String,
          default: "",
        },
        /** Options shown in the dropdown at most; the rest are cut. */
        maxOptions: {
          type: Number,
          default: KC3Strategy2.constants.PICKER_OPTIONS_MAX,
        },
        /** Line shown when typed text matches nothing; empty = no line. */
        emptyText: {
          type: String,
          default: () => KC3Meta.term("AkashiNoMatches"),
        },
        /** No pick and no edit; the picked item, if any, still shows. */
        disabled: {
          type: Boolean,
          default: false,
        },
        /** Ids shown first when the text is empty, newest first. */
        recent: {
          type: Array,
          default: () => [],
        },
        /** Focus the input again after a pick, for "pick to add" (the parent keeps the value at 0). */
        keepFocus: {
          type: Boolean,
          default: false,
        },
        /** With `keepFocus`: keep the typed text after a pick, to pick more items of the same search. */
        keepText: {
          type: Boolean,
          default: false,
        },
      },
      emits: ["update:modelValue"],
      data: () => ({
        open: false,
        text: "",
        active: 0,
      }),
      computed: {
        picked() {
          return this.modelValue
            ? this.options.find((option) => option.id === this.modelValue) || null
            : null;
        },
        matches() {
          return this.open
            ? KC3Strategy2.utils.searchIdName(this.text, this.options, this.recent).slice(0, this.maxOptions)
            : [];
        },
        /** Id column width in characters ("[" + longest shown id + "]"), so the icons line up. */
        idChars() {
          return 2 + Math.max(0, ...this.matches.map((option) => option.idText.length));
        },
      },
      watch: {
        text() {
          this.active = 0;
        },
      },
      methods: {
        /** Click on the picked item: show the input, empty and focused. */
        edit() {
          if (this.disabled) return;
          this.open = true;
          this.text = "";
          this.$nextTick(() => this.$refs.input && this.$refs.input.focus());
        },
        /** Blur or Escape without a pick: drop the text, keep the value. */
        close() {
          this.open = false;
          this.text = "";
        },
        pick(id) {
          const text = this.text;
          this.close();
          if (this.$refs.input) {
            this.$refs.input.blur();
          }
          if (id !== this.modelValue) {
            this.$emit("update:modelValue", id);
          }
          if (id && this.keepFocus) {
            // After the parent update: the input is there only when no picked item shows
            this.$nextTick(() => {
              if (!this.$refs.input) return;
              if (this.keepText) this.text = text;
              this.$refs.input.focus();
            });
          }
        },
        /** Up/Down move the active option, Enter picks it, Escape closes. */
        onKey(event) {
          // Keys of an IME composition (Enter converts the text) are not ours
          if (event.isComposing || event.keyCode === 229) {
            return;
          }
          const count = this.matches.length;
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            if (!count) return;
            const step = event.key === "ArrowDown" ? 1 : -1;
            this.active = Math.min(count - 1, Math.max(0, this.active + step));
            this.$nextTick(() => {
              const row = this.$el.querySelector(".id_picker_option.active");
              if (row) row.scrollIntoView({ block: "nearest" });
            });
          } else if (event.key === "Enter") {
            event.preventDefault();
            if (count) this.pick(this.matches[this.active].id);
          } else if (event.key === "Escape") {
            this.close();
            event.target.blur();
          }
        },
      },
    }
  );
})();
