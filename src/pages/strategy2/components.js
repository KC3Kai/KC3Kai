(() => {
  "use strict";
  /* global Vue, KC3Strategy2 */

  window.KC3Strategy2 = window.KC3Strategy2 || {
    components: {},
    pages: {},
    utils: {},
    constants: {},
  };

  KC3Strategy2.loadComponent = (url, options) =>
    Vue.defineAsyncComponent(() =>
      fetch(url)
        .then((response) => response.text())
        .then((template) => Object.assign({}, options, { template }))
    );
})();
