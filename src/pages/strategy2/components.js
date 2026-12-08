/* global Vue */
/* exported KC3Strategy2 */

// The namespace is a top-level `var`, and each helper file sets its member at its
// top level (`KC3Strategy2.x = (() => { ... return {...}; })();`): editors follow
// `KC3Strategy2.x` across files only in this form. Start from an empty object and
// add no placeholder for a helper (`utils`): editors would take the placeholder.
var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.components = {};
KC3Strategy2.pages = {};

KC3Strategy2.loadComponent = (url, options) =>
  Vue.defineAsyncComponent(() =>
    fetch(url)
      .then((response) => response.text())
      .then((template) => Object.assign({}, options, { template }))
  );
