(() => {
  "use strict";
  /* global KC3Strategy2 */

  KC3Strategy2.components.Management = KC3Strategy2.loadComponent(
    "components/management/management.html",
    {
      components: {
        "export-tools": KC3Strategy2.components.ExportTools,
        "import-tools": KC3Strategy2.components.ImportTools,
        "cleanup-tools": KC3Strategy2.components.CleanupTools,
      },
    }
  );
})();
