(() => {
  "use strict";
  /* global KC3Strategy2 */

  KC3Strategy2.components.Playground = KC3Strategy2.loadComponent(
    "components/playground/playground.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
      },
      data: () => ({
      }),
      mounted() {
        // Keep route/view state here, then load data after the first paint
        this.cancelLoad = KC3Strategy2.utils.afterPaint(() => this.reload());
      },
      beforeUnmount() {
        this.cancelLoad();
      },
      methods: {
        /** Loads latest player or game data if needed. */
        reload() {
        },
      },
    }
  );
})();
