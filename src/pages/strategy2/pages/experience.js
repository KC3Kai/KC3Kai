(() => {
  "use strict";
  /* global KC3Strategy2 */

  KC3Strategy2.pages = KC3Strategy2.pages || {};
  KC3Strategy2.pages.experience = {
    term: "TabSubMenuExperience",
    view: KC3Strategy2.components.Experience,
    props: {
      graphItems: {
        name: [
          "exp",
          "level",
        ],
        full: [
          "ExperienceExpValueLabel",
          "ExperienceLevelLabel",
        ],
        dbkey: [
          "exp",
          "level",
        ],
        colorhex: [
          "239E9F",
          "AAFFAA",
        ],
      },
    },
  };
})();
