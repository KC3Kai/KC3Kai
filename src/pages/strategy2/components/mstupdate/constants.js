var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.mstupdateConstants = (() => {
  "use strict";

  return {
    /** Player ships added by one click on "More". */
    SHIPS_PER_PAGE: 18,
    /** Player ship cards rendered per frame by "ALL", so the UI is not blocked. */
    ALL_CHUNK_SIZE: 60,
    /** Image shown when an equipment icon cannot load. */
    EMPTY_IMAGE: "/assets/img/ui/empty.png",
  };
})();
