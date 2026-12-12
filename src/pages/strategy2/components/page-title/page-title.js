(() => {
  "use strict";
  /* global KC3Strategy2 */

  /**
   * Page title bar with the classic help button and help topics.
   * The help topics are the default slot: with no slot, the page shows no help button.
   */
  KC3Strategy2.components.PageTitle = KC3Strategy2.loadComponent(
    "components/page-title/page-title.html",
    {
      props: {
        title: {
          type: String,
          required: true,
        },
      },
      data: () => ({
        helpVisible: false,
      }),
    }
  );
})();
