(() => {
  "use strict";
  /* global KC3Settings */

  /** Time the success mark stays, in ms; the same as on a row. */
  const NOTE_OK_TIME = 1500;

  KC3Settings.components["settings-card"] = KC3Settings.loadComponent("components/card/card.html", {
    props: {
      section: { type: Object, required: true },
      groupAnchor: { type: String, required: true },
      /** Config key of the row to flash after a search. */
      flashId: { type: String, default: "" },
    },

    data: () => ({
      /** Time of the last Reset All, or 0; a new value plays the success mark again. */
      noteId: 0,
    }),

    unmounted() {
      clearTimeout(this.noteTimer);
    },

    methods: {
      /** Reset every hotkey to its default and show the success mark. */
      resetAllHotkeys() {
        KC3Settings.store.resetAllHotkeys();
        clearTimeout(this.noteTimer);
        this.noteId = Date.now();
        this.noteTimer = setTimeout(() => {
          this.noteId = 0;
        }, NOTE_OK_TIME);
      },
    },
  });
})();
