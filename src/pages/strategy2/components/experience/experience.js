(() => {
  "use strict";
  /* global KC3Strategy2 */

  KC3Strategy2.components.Experience = KC3Strategy2.loadComponent(
    "components/experience/experience.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
        "graph-panel": KC3Strategy2.components.GraphPanel,
      },
      props: {
        graphItems: { type: Object, required: true },
      },
      data: () => ({
      }),
    }
  );
})();
