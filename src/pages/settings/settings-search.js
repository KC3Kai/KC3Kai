(() => {
  "use strict";

  /** Query word that keeps only the settings not at their default. */
  const CHANGED_WORD = ":changed";

  /** Characters shown before the matched word in a reason. */
  const EXCERPT_BEFORE = 20;

  /** Characters shown after the matched word in a reason. */
  const EXCERPT_AFTER = 30;

  /**
   * Search index of every shown setting.
   * @param {Object[]} groups - settings.json
   * @param {function(string): string} term - term lookup
   * @returns {Object[]} entries `{ id, name, where, choices, tip }`
   */
  const buildIndex = (groups, term) => {
    const entries = [];
    groups.forEach((group) => group.sections.forEach((section) => {
      if (section.hide) {
        return;
      }
      let heading = null;
      section.contents.forEach((item) => {
        if (item.heading) {
          heading = item;
          return;
        }
        if (item.hide || (heading && heading.hide)) {
          return;
        }
        const options = item.options || {};
        entries.push({
          id: item.id,
          name: term(item.name),
          where: [
            term(group.group),
            term(section.title || section.section),
            heading ? term(heading.heading) : "",
          ].filter((part) => !!part).join(" › "),
          choices: (options.choices || []).map((choice) => String(term(choice[1]))),
          tip: options.tooltip ? term(options.tooltip) : "",
        });
      });
    }));
    return entries;
  };

  /**
   * Split a query into lower case words.
   * @param {string} query - search text
   * @returns {{changed: boolean, words: string[]}} `changed` when the query has `:changed`
   */
  const parse = (query) => {
    const words = query.toLowerCase().split(/\s+/).filter((word) => !!word);
    return {
      changed: words.includes(CHANGED_WORD),
      words: words.filter((word) => word !== CHANGED_WORD),
    };
  };

  /**
   * Text around the matched word, with "…" where it is cut.
   * @param {string} text - field text
   * @param {number} at - index of the word
   * @param {number} length - word length
   * @returns {string}
   */
  const excerpt = (text, at, length) => {
    const from = Math.max(0, at - EXCERPT_BEFORE);
    const to = at + length + EXCERPT_AFTER;
    return (from > 0 ? "…" : "")
      + text.slice(from, to)
      + (to < text.length ? "…" : "");
  };

  /**
   * Match every word against one setting.
   * @param {Object} entry - index entry
   * @param {string[]} words - lower case words
   * @param {string} value - current text value of the setting
   * @param {{choice: string, tooltip: string, config: string, value: string}} labels - reason prefixes
   * @returns {?string} null when a word matches nowhere; "" when all words match the name or the place;
   *   else the reason of the first word that matched another field
   */
  const matchOne = (entry, words, value, labels) => {
    const fields = [
      ["", `${entry.name} ${entry.where}`],
      [labels.choice, entry.choices.join(" | ")],
      [labels.tooltip, entry.tip],
      [labels.config, entry.id],
      [labels.value, value],
    ];
    let why = "";
    for (const word of words) {
      const field = fields.find(([, text]) => text.toLowerCase().includes(word));
      if (!field) {
        return null;
      }
      const [label, text] = field;
      if (label && !why) {
        why = `${label}: ${excerpt(text, text.toLowerCase().indexOf(word), word.length)}`;
      }
    }
    return why;
  };

  /**
   * Search the index.
   * @param {Object[]} index - from buildIndex
   * @param {string} query - search text
   * @param {{valueOf: function(string): string, isChanged: function(string): boolean, labels: Object}} options
   * @returns {Object[]} matched entries with `why`; empty for an empty query
   */
  const search = (index, query, options) => {
    const { changed, words } = parse(query);
    if (!changed && !words.length) {
      return [];
    }
    return index
      .filter((entry) => !changed || options.isChanged(entry.id))
      .map((entry) => Object.assign({}, entry, {
        why: matchOne(entry, words, options.valueOf(entry.id), options.labels),
      }))
      .filter((entry) => entry.why !== null);
  };

  window.KC3SettingsSearch = {
    CHANGED_WORD,
    buildIndex,
    parse,
    matchOne,
    search,
  };
})();
