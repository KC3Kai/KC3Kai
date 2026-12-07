(() => {
  "use strict";
  /* global KC3Strategy2 */

  KC3Strategy2.components.Profile = KC3Strategy2.loadComponent(
    "components/profile/profile.html",
    {
      components: {
        "admiral-info": KC3Strategy2.components.AdmiralInfo,
        "player-stats": KC3Strategy2.components.PlayerStats,
        "newsfeed": KC3Strategy2.components.Newsfeed,
        "management": KC3Strategy2.components.Management,
      },
      data: () => ({
        helpVisible: false,
        hintsVisible: !ConfigManager.dismissed_hints.homepage_hints,
      }),
      methods: {
        dismissHints() {
          ConfigManager.loadIfNecessary();
          ConfigManager.dismissed_hints.homepage_hints = true;
          ConfigManager.save();
          this.hintsVisible = false;
        },
        toggleHelp() {
          this.helpVisible = !this.helpVisible;
        },
      },
    }
  );
})();
