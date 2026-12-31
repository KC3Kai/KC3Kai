/* global KC3PanelApp */

KC3PanelApp.define("moon-page-buttons", {
  // `buttons`: `{ name, icon, page }`; the name is the end of the class name
  props: [
    "buttons",
  ],
  emits: [
    "select",
  ],
});
