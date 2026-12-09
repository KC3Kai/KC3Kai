(() => {
  "use strict";
  /* global KC3Strategy2 */

  const ITEMS_PER_PAGE = 20;

  KC3Strategy2.components.Screenshots = KC3Strategy2.loadComponent(
    "components/screenshots/screenshots.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
        "page-nav": KC3Strategy2.components.PageNav,
      },
      data: () => ({
        total: 0,
        page: 1,
        images: [],
      }),
      mounted() {
        this.cancelLoad = KC3Strategy2.utils.afterPaint(() => this.load());
      },
      beforeUnmount() {
        this.cancelLoad();
      },
      computed: {
        totalPages() {
          return Math.ceil(this.total / ITEMS_PER_PAGE);
        },
      },
      methods: {
        /** Counts the records, then shows the current page. */
        load() {
          KC3Database.count_screenshots((count) => {
            this.total = count;
            this.page = Math.min(this.page, Math.max(this.totalPages, 1));
            this.showPage(this.page);
          });
        },
        /**
         * Show single page of screenshots.
         * @param {number} page - 1-based page number
         */
        showPage(page) {
          this.page = page;
          KC3Database.get_screenshots(page, (screenshots) => {
            this.images = screenshots.map((image) => ({
              id: image.id,
              src: image.imgur,
              deleteHash: image.deletehash,
              date: (new Date(image.ltime * 1000)).format("yyyy-mm-dd HH:MM:ss"),
            }));
          });
        },
        openImage(src) {
          window.open(src);
        },
        /**
         * Delete image from both local database and remote imgur.com.
         * @param {Object} image - thumbnail item
         */
        deleteImage(image) {
          if (!confirm("Will also delete image from imgur.com (if possible),\nAre you sure?")) {
            return;
          }
          const deleteDbRecord = () => {
            console.log("Deleting image record from local database, id =", image.id);
            KC3Database.con.screenshots.where("id").equals(image.id)
              .delete().then((count) => {
                console.info("Found", count, "image(s), deleted!");
                this.load();
              }).catch((error) => {
                console.error("Deleting image exception", error);
              });
          };
          if (image.deleteHash) {
            // This way seems not work as always out of quota :(
            //window.open("https://imgur.com/delete/" + deleteHash);
            console.info("Deleting imgur image via deletehash:", image.deleteHash);
            Promise.resolve()
              .then(KC3ImageExport.deleteUpload.bind(null, image.deleteHash))
              .then(deleteDbRecord)
              .catch((error) => {
                console.warn("Deleting remote image failed", error);
                if (confirm("Failed to delete image from imgur.com, still remove this record?")) {
                  deleteDbRecord();
                }
              });
          } else {
            deleteDbRecord();
          }
        },
      },
    }
  );
})();
