(() => {
  "use strict";

  // In the head, before ConfigManager loads: the page does not show the other color mode first.
  // Without a saved mode the CSS is dark.
  const config = JSON.parse(localStorage.config || "{}");
  document.documentElement.dataset.theme = config.settings_theme || "dark";
})();
