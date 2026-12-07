(() => {
  "use strict";
  /* global KC3Strategy2 */

  KC3Strategy2.components.ImportTools = KC3Strategy2.loadComponent(
    "components/management/import-tools/import-tools.html",
    {
      methods: {
        pickData() {
          this.$refs.dataInput.click();
        },
        pickConfig() {
          this.$refs.configInput.click();
        },
        importData(event) {
          const file = event.target.files[0];
          if (!file) {
            return;
          }
          if (!(window.File && window.FileReader && window.FileList && window.Blob)) {
            alert(KC3Meta.term("ProfileImportUnsupport"));
            return;
          }
          const reader = new FileReader();
          reader.onload = () => {
            const importedData = JSON.parse(reader.result);
            const hash = importedData.hash;
            delete importedData.hash;
            if (JSON.stringify(importedData).hashCode() !== hash) {
              alert(KC3Meta.term("ProfileImportInvalidHash"));
              window.location.reload();
              return;
            }
            if (PlayerManager.hq.id && importedData.player.id !== PlayerManager.hq.id
              && !confirm(KC3Meta.term("ProfileImportIdConfirm"))) {
              window.location.reload();
              return;
            }
            if (!confirm(KC3Meta.term("ProfileImportWriteConfirm"))) {
              window.location.reload();
              return;
            }
            for (const key in importedData) {
              localStorage[key] = JSON.stringify(importedData[key]);
            }
            alert(`Imported profile data for ${importedData.player.name} from KC3 File, please restart game!`);
            window.location.reload();
          };
          reader.readAsText(file);
        },
        importConfig(event) {
          const file = event.target.files[0];
          if (!file) {
            return;
          }
          if (!(window.File && window.FileReader && window.FileList && window.Blob)) {
            alert(KC3Meta.term("ProfileImportUnsupport"));
            return;
          }
          const reader = new FileReader();
          reader.onload = () => {
            const importedData = JSON.parse(reader.result);
            const hash = importedData.hash;
            delete importedData.hash;
            if (!importedData.config || ConfigManager.version < importedData.config.version) {
              alert(KC3Meta.term("ProfileImportInvalidConfig"));
              window.location.reload();
              return;
            }
            if (JSON.stringify(importedData).hashCode() !== hash) {
              // Ignore hash verifying here, allow json modification
              console.debug("Settings to be imported hash values different:", JSON.stringify(importedData).hashCode(), hash);
            }
            if (!confirm(KC3Meta.term("ProfileImportConfigConfirm"))) {
              window.location.reload();
              return;
            }
            for (const key in importedData) {
              localStorage[key] = JSON.stringify(importedData[key]);
            }
            alert(KC3Meta.term("ProfileImportConfigDone"));
            window.location.reload();
          };
          reader.readAsText(file);
        },
      },
    }
  );
})();
