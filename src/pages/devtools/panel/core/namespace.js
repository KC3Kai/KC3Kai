/* exported KC3PanelApp */

// Top-level `var`, as KC3Strategy2 in SR2: editors follow `KC3PanelApp.x` across files.
// `KC3Panel` is already the name of `library/modules/Panel.js`.
var KC3PanelApp = KC3PanelApp || {};

/** Components by tag name, registered for the whole app in panel.js. */
KC3PanelApp.components = {};

/** Event handlers by KC3Network event name. */
KC3PanelApp.handlers = {};

/** Template requests of all components. */
KC3PanelApp.templateRequests = [];

/**
 * Define a component. Its template is the `.html` file next to the script that calls this:
 * `ship-hp-box` is `<ship-hp-box>`, in `components/ship/hp-box/hp-box.js` and `hp-box.html`.
 * Use one group folder at most, no deeper.
 * Call it directly in the script, not in a callback, which has no `currentScript`.
 * @see https://developer.mozilla.org/en-US/docs/Web/API/Document/currentScript
 * @param {string} name - tag name: the folders under `components/`, joined with `-`
 * @param {Object} [options] - Vue component options
 */
KC3PanelApp.define = (name, options) => {
  const templateUrl = document.currentScript.src.replace(/\.js$/, ".html");
  KC3PanelApp.templateRequests.push(
    fetch(templateUrl)
      .then((response) => response.text())
      .then((template) => {
        KC3PanelApp.components[name] = Object.assign({}, options, { template });
      })
  );
};

/**
 * Wait for all templates. They load at the same time before the mount: no async component
 * wrappers, and no part of the panel shows later than the others.
 * @returns {Promise}
 */
KC3PanelApp.loadComponents = () => Promise.all(KC3PanelApp.templateRequests);
