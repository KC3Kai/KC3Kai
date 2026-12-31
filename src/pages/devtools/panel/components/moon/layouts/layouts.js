/* global KC3PanelApp */

KC3PanelApp.define("moon-layouts", {
  data: () => ({
    buttons: [
      { name: "btn_change_layout", icon: "layout_square", layout: 1 },
      { name: "btn_change_layout2", icon: "layout_wide", layout: 2 },
      { name: "btn_change_layout3", icon: "layout_compact", layout: 3 },
      { name: "btn_change_layout4", icon: "layout_tall", layout: 4 },
    ],
  }),
});
