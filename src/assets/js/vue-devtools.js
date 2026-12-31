/**
 * Connect a Vue page to the standalone Vue DevTools app. Off by default, and not in the build.
 * To use it, make these local changes and do not commit them:
 * - uncomment the `vue-devtools.js` script in `src/pages/devtools/panel/index.html`
 * - add `http://localhost:8098` to `script-src` of `content_security_policy` in
 *   `src/manifest.json`, then reload the extension
 *
 * Start the app before the page opens: `npx @vue/devtools@8`
 * The page waits for both scripts: the app first, then the Vue build with devtools support.
 *
 * NOTE: when this file is not needed anymore, also remove:
 * - `http://localhost:8098` from `content_security_policy` in `src/manifest.json`
 * - the `vue-devtools.js` script in `src/pages/devtools/panel/index.html`
 * - `src/assets/js/vue.global.min.js`, and the two files from `copy:statics` in `Gruntfile.js`
 */
document.write('<script src="http://localhost:8098"></script>');
document.write('<script src="/assets/js/vue.global.min.js"></script>');
