(() => {
  "use strict";
  /* global KC3Strategy2 */

  KC3Strategy2.components.SortieLogNodes = KC3Strategy2.loadComponent(
    "components/sortie-log-nodes/sortie-log-nodes.html",
    {
      components: {
        "sortie-log-node": KC3Strategy2.components.SortieLogNode,
      },
      props: {
        sortie: { type: Object, required: true },
        battleViews: { type: Array, required: true },
        inner: { type: Object, required: true },
      },
    }
  );
})();
