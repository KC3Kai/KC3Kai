(() => {
  "use strict";
  /* global KC3Strategy2 */

  // #region ROW BUILDERS

  const doneClass = (isDone) => (isDone ? "translation_done" : "translation_missing");

  /** Rows of a plain dictionary file. */
  const showDict = (jsonData, originalJson, language) => Object.keys(jsonData).sort().map((k) => {
    const v = jsonData[k];
    const nested = (obj) => {
      if (Array.isArray(obj)) {
        return obj.length === 0 ? {} : nested(obj[0]);
      }
      if (typeof obj === "object") {
        if (!!obj.tag) return obj;
        const n = obj[Object.keys(obj)[0]];
        return !n ? {} : !n.tag ? nested(n) : n;
      }
      return obj;
    };
    const tag = v.tag || nested(v).tag || language;
    const isStructure = !v.val && (Array.isArray(v) || typeof v === "object");
    return {
      kind: "dict",
      key: k,
      status: doneClass(language === tag),
      from: tag,
      content: isStructure ? JSON.stringify(originalJson[k]) : v.val,
      contentIsHtml: !isStructure,
      json: "{0}:{1},".format(JSON.stringify(k), JSON.stringify(originalJson[k])),
    };
  });

  /** Rows of the quests file. */
  const showQuests = (jsonData, originalJson, language) => Object.keys(jsonData).sort()
    .filter((k) => !$.isEmptyObject(jsonData[k]))
    .map((k) => {
      const v = jsonData[k];
      const questWikiCode = (v.code && v.code.val) ? v.code.val : "???";
      return {
        kind: "quest",
        key: k + " (" + questWikiCode + ")",
        status: doneClass(language === v.name.tag && language === v.desc.tag),
        from: v.name.tag + "/" + v.desc.tag,
        name: v.name.val,
        nameStatus: doneClass(language === v.name.tag),
        desc: v.desc.val,
        descStatus: doneClass(language === v.desc.tag),
        memo: v.memo ? v.memo.val : false,
        memoStatus: v.memo ? doneClass(language === v.memo.tag) : "",
        trackingDesc: Array.from(v.trackingDesc || []).map((track, index) => ({
          text: "[" + index + "] " + track.val,
          status: doneClass(language === track.tag),
        })),
        json: "{0}:{1},".format(JSON.stringify(k), JSON.stringify(originalJson[k])),
      };
    });

  /** Rows of the servers file, re-indexed by server number. */
  const showServers = (jsonData, originalJson, language) => Object.keys(jsonData)
    .map((ip) => ({ ip, dat: jsonData[ip] }))
    .sort((a, b) => a.dat.num.val - b.dat.num.val)
    .map((d) => ({
      kind: "dict",
      key: "(" + d.dat.num.val + ") " + d.ip,
      status: doneClass(language === d.dat.name.tag),
      from: d.dat.name.tag,
      content: d.dat.name.val,
      contentIsHtml: true,
      // servers always render as html, like the classic tab
      alwaysHtml: true,
      json: null,
    }));

  const DEFS = {
    terms: showDict,
    terms_extend: showDict,
    items: showDict,
    equiptype: showDict,
    useitems: showDict,
    ships: showDict,
    ship_affix: showDict,
    quests: showQuests,
    battle: showDict,
    servers: showServers,
    stype: showDict,
    ranks: showDict,
  };

  // #endregion

  KC3Strategy2.components.Translations = KC3Strategy2.loadComponent(
    "components/translations/translations.html",
    {
      components: {
        "page-title": KC3Strategy2.components.PageTitle,
      },
      data: () => ({
        files: Object.keys(DEFS),
        file: "terms",
        missingOnly: false,
        htmlRendering: true,
        rows: [],
        jsonVisible: {},
      }),
      mounted() {
        this.cancelLoad = KC3Strategy2.utils.afterPaint(() => this.loadFile());
      },
      beforeUnmount() {
        this.cancelLoad();
      },
      methods: {
        loadFile() {
          this.missingOnly = false;
          this.jsonVisible = {};
          const repo = "../../data/";
          const translation = KC3Translation.getJSONWithOptions(
            repo, this.file, true, ConfigManager.language, false, false, false);
          const translationWithSource = KC3Translation.getJSONWithOptions(
            repo, this.file, true, ConfigManager.language, false, false, true);
          this.rows = DEFS[this.file](translationWithSource, translation, ConfigManager.language);
        },
        toggleJson(key) {
          this.jsonVisible[key] = !this.jsonVisible[key];
        },
      },
    }
  );
})();
