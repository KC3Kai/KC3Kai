(() => {
  "use strict";
  /* global KC3Strategy2, KC3DataBackup */

  const PROGRESS_TEXT = ".tab_databackup .processDisplay .processText";

  KC3Strategy2.components.DataBackup = KC3Strategy2.loadComponent(
    "components/databackup/databackup.html",
    {
      data: () => ({
        helpVisible: false,
        progress: false,
        finished: false,
        finishMessage: "Finished!",
        warnings: {
          v1: false,
          restore: false,
          notes: false,
        },
        importFile: null,
        exportedFirst: false,
        reloadNeeded: false,
      }),
      methods: {
        toggleHelp() {
          this.helpVisible = !this.helpVisible;
        },
        toggleWarning(name) {
          this.warnings[name] = !this.warnings[name];
        },
        hideWarnings() {
          Object.keys(this.warnings).forEach((name) => {
            this.warnings[name] = false;
          });
        },
        /** Show the progress panel, or return to the backup choices when done. */
        toggleProgress(inProgress) {
          this.progress = inProgress;
          if (!inProgress) {
            this.hideWarnings();
          }
        },
        /** Switch the progress panel between the loading and finished views. */
        toggleFinished(isFinished) {
          this.finished = isFinished;
          if (!isFinished) {
            this.reloadNeeded = false;
          }
        },
        setFinishMessage(message) {
          this.finishMessage = message || "Finished!";
        },
        onGoback() {
          this.toggleProgress(false);
          if (this.reloadNeeded) {
            window.location.reload();
          }
        },
        onFileChange(event) {
          this.importFile = event.target.files[0];
        },
        /** v1 export: pack localStorage and the database into a .kc3data file. */
        exportData() {
          if (!confirm("Are you sure you want to export your data?")) {
            return;
          }
          this.toggleFinished(false);
          this.toggleProgress(true);
          KC3DataBackup.saveData(PROGRESS_TEXT, () => {
            this.exportedFirst = true;
            localStorage.lastBackupTime = Date.now();
            this.setFinishMessage();
            this.toggleFinished(true);
            alert("Finished!");
          });
        },
        /** v1 import: overwrite the database from the selected .kc3data/.zip file. */
        overwriteData(bulk) {
          if (!this.importFile) {
            alert("No file selected");
            return;
          }
          if (!confirm("Please close all currently opened Kancolle or KC3 tabs, panels and pages before proceeding.")) {
            return;
          }
          if (!confirm("This will overwrite all of your KC3 data! Are you sure?")) {
            return;
          }
          if (!this.exportedFirst && !confirm("If you haven't backed up your old data, it will be lost! Are you sure?")) {
            return;
          }
          this.toggleFinished(false);
          this.toggleProgress(true);
          KC3DataBackup.loadData(this.importFile, true, PROGRESS_TEXT, () => {
            this.setFinishMessage("Finished! Please reload this page.");
            this.toggleFinished(true);
            alert("Finished!");
            this.reloadNeeded = true;
          }, bulk ? 2 : 1);
        },
        /** v2 export to a folder, incrementally when updating an existing backup. */
        exportData2(incremental) {
          this.toggleFinished(false);
          this.toggleProgress(true);
          KC3DataBackup.saveDataToFolder(PROGRESS_TEXT, (autoBack, lastErr) => {
            if (autoBack) {
              this.toggleProgress(false);
            }
            this.setFinishMessage(lastErr);
            this.toggleFinished(true);
          }, incremental);
        },
        /** v2 restore from a backup folder. */
        importData2(bulk) {
          const startImport = bulk
            ? KC3DataBackup.loadDataFromFolder_2
            : KC3DataBackup.loadDataFromFolder;
          this.toggleFinished(false);
          this.toggleProgress(true);
          startImport(PROGRESS_TEXT, (autoBack, lastErr) => {
            if (autoBack) {
              this.toggleProgress(false);
            }
            if (!autoBack && !lastErr) {
              this.reloadNeeded = true;
            }
            this.setFinishMessage(lastErr || "Finished! Please reload this page.");
            this.toggleFinished(true);
          });
        },
      },
    }
  );
})();
