(() => {
  "use strict";
  /* global KC3Strategy2 */

  KC3Strategy2.components.Resources = KC3Strategy2.loadComponent(
    "components/resources/resources.html",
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
