var KC3Strategy2 = KC3Strategy2 || {};

KC3Strategy2.managementUtils = (() => {
  "use strict";

  // #region CSV

  // MIME text/csv uses CRLF as line breaks according RFC-4180
  const CSV_LINE_BREAKS = String.fromCharCode(13) + String.fromCharCode(10);
  // Precompiled regexp for better performance
  const CSV_QUOTE_TEST_REGEXP = /(\s|\r|\n|")/;
  const CSV_DQUOTE_REGEXP = /"/g;

  const csvDquoteEscaped = (field) =>
    "\"" + field.replace(CSV_DQUOTE_REGEXP, "\"\"") + "\"";

  const csvQuoteIfNecessary = (field) =>
    CSV_QUOTE_TEST_REGEXP.test(field) ? csvDquoteEscaped(field) : field;

  // #endregion

  // #region FILE

  const makeFilename = (type, ext, notPersonal) => [
    !notPersonal ? ["[", PlayerManager.hq.id, "] "].join("") : "",
    type,
    " ",
    new Date().format("yyyy-mm-dd"),
    ".",
    ext,
  ].join("").toSafeFilename();

  const saveFile = (filename, data, type) => {
    const blob = new Blob([data], { type: `${type};charset=utf-8` });
    saveAs(blob, filename);
  };

  // #endregion

  return {
    CSV_LINE_BREAKS,
    csvQuoteIfNecessary,

    makeFilename,
    saveFile,
  };
})();
