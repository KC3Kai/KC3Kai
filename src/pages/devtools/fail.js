(() => {
  "use strict";

  _gaq.push(["_trackEvent", "DevTools Failed", "clicked"]);

  $(() => {
    $("#CookieSettings").on("click", () => {
      (new RMsg("service", "openCookieSettings")).execute();
    });
  });
})();
