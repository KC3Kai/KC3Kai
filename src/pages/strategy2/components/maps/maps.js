(() => {
  "use strict";
  /* global KC3Strategy2 */

  KC3Strategy2.components.Maps = KC3Strategy2.loadComponent(
    "components/maps/maps.html",
    {
      components: {
        "sortie-logs": KC3Strategy2.components.SortieLogs,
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
