/* global KC3PanelApp */

KC3PanelApp.define("modal", {
  props: [
    "id",
    "image",
    "title",
    "contentClass",
  ],
  emits: [
    "close",
  ],
});
