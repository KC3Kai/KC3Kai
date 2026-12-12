(() => {
  "use strict";
  /* global KC3Strategy2 */

  KC3Strategy2.components.Maps = KC3Strategy2.loadComponent(
    "components/maps/maps.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
        "sortie-logs": KC3Strategy2.components.SortieLogs,
      },
      data: () => ({
      }),
    }
  );
})();
