(() => {
  "use strict";
  /* global KC3Strategy2 */

  KC3Strategy2.components.Experience = KC3Strategy2.loadComponent(
    "components/experience/experience.html",
    {
      components: {
        "graph-panel": KC3Strategy2.components.GraphPanel,
      },
      props: {
        graphItems: { type: Object, required: true },
      },
      data: () => ({
        helpVisible: false,
      }),
      methods: {
        toggleHelp() {
          this.helpVisible = !this.helpVisible;
        },
      },
    }
  );
})();
