(() => {
  "use strict";
  /* global KC3Strategy2 */

  KC3Strategy2.components.Events = KC3Strategy2.loadComponent(
    "components/events/events.html",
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
