(() => {
  "use strict";
  /* global KC3Settings */

  KC3Settings.components["settings-nav"] = KC3Settings.loadComponent("components/nav/nav.html", {
    props: {
      groups: { type: Array, required: true },
      activeGroup: { type: String, default: "" },
      activeSection: { type: String, default: "" },
    },

    emits: [
      "go",
    ],
  });
})();
