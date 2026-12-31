/* global KC3PanelApp */

(() => {
  "use strict";

  const store = KC3PanelApp.store;

  const MINUTE = 1000 * 60;

  const DAY = MINUTE * 60 * 24;

  let reloadReminder = 0;

  const activate = () => {
    store.isRunning = true;
  };

  // #region REMINDERS

  const remindBackup = () => {
    if (!(ConfigManager.backupReminder > 0)) {
      return;
    }
    const lastBackup = Number(localStorage.lastBackupTime) || 0;
    const lastReminder = Number(localStorage.lastBackupReminder) || 0;
    const now = Date.now();
    if (now <= lastReminder + ConfigManager.backupReminder) {
      return;
    }
    localStorage.lastBackupReminder = now;
    KC3PanelApp.handlers.ModalBox({
      title: KC3Meta.term("BackupReminderTitle"),
      message: KC3Meta.term("BackupReminderMessage")
        .format(lastBackup ? Math.floor((now - lastBackup) / DAY) : "???"),
      link: KC3Meta.term("BackupReminderLink"),
      onClick: () => KC3PanelApp.services.openStrategyRoom("databackup"),
    });
  };

  const showReloadReminder = () => {
    KC3PanelApp.handlers.ModalBox({
      title: KC3Meta.term("PanelReloadReminderTitle"),
      message: KC3Meta.term("PanelReloadReminderMessage"),
      link: KC3Meta.term("PanelReloadReminderLink"),
      onClick: () => (new RMsg("service", "openExtensionPage", {
        path: "pages/settings/index.html#panel",
      })).execute(),
    });
    // The settings can change while the panel is open
    const minutes = ConfigManager.pan_reloadreminder_repeat;
    reloadReminder = minutes > 0 ? setTimeout(showReloadReminder, minutes * MINUTE) : 0;
  };

  const remindReload = () => {
    if (!(ConfigManager.pan_reloadreminder_start > 0)) {
      clearTimeout(reloadReminder);
      reloadReminder = 0;
      return;
    }
    if (!reloadReminder) {
      reloadReminder = setTimeout(showReloadReminder, ConfigManager.pan_reloadreminder_start * MINUTE);
    }
  };

  // #endregion REMINDERS

  // #region EVENTS

  KC3PanelApp.handlers.GameStart = activate;

  KC3PanelApp.handlers.HomeScreen = () => {
    ConfigManager.loadIfNecessary();
    activate();
    KC3PanelApp.sortie.clear();
    if (!KC3PanelApp.expedition.takeFocusKeep()) {
      KC3PanelApp.activity.showTab("basic");
    }
    KC3PanelApp.timers.restart();
    if (!KC3Master.available) {
      window.location.href = "../nomaster.html";
      return;
    }
    remindBackup();
    remindReload();
  };

  // #endregion EVENTS
})();
