(() => {
  "use strict";
  /* global AbortSignal, caches, Response */

  /** GitHub API for release pull requests; 60 requests/hour per IP without a login. */
  const RELEASE_API_URL = "https://api.github.com/repos/KC3Kai/KC3Kai/pulls?state=all&base=webstore";
  /** Media type that adds `body_html`: the release notes as safe HTML, made by GitHub. */
  const RELEASE_API_ACCEPT = "application/vnd.github.full+json";
  /** Cache API store name for the release list. */
  const RELEASE_CACHE_NAME = "updatePage";
  /** Response header that keeps the time the list was cached. */
  const RELEASE_CACHE_TIME_HEADER = "x-kc3-cached-at";
  /** 15 minutes, max 4 API requests/hour per user. */
  const RELEASE_CACHE_TTL = 15 * 60 * 1000;
  /** Most releases to show. */
  const RELEASE_COUNT = 10;

  /**
   * Read the cached release list from the Cache API.
   * @returns {Promise<?{time: number, data: Object[]}>} null when missing or broken
   */
  const readCache = () => caches.open(RELEASE_CACHE_NAME)
    .then((cache) => cache.match(RELEASE_API_URL))
    .then((cached) => cached && cached.json().then((data) => ({
      time: Number(cached.headers.get(RELEASE_CACHE_TIME_HEADER)),
      data,
    })))
    .then((cache) => (cache && Array.isArray(cache.data) && cache.time > 0 ? cache : null))
    .catch(() => null);

  /**
   * Save the release list to the Cache API, keyed by the API URL (keys must be http/https).
   * @param {Object[]} data - GitHub pull request list
   */
  const writeCache = (data) => {
    const cached = new Response(JSON.stringify(data), {
      headers: { [RELEASE_CACHE_TIME_HEADER]: String(Date.now()) },
    });
    caches.open(RELEASE_CACHE_NAME)
      .then((cache) => cache.put(RELEASE_API_URL, cached))
      // ponytail: a failed write only loses the cache, page still renders
      .catch(() => {});
  };

  /**
   * Fetch the release list from GitHub.
   * @returns {Promise<Object[]>} rejects with a readable error message
   */
  const fetchList = () => fetch(RELEASE_API_URL, {
    headers: { Accept: RELEASE_API_ACCEPT },
    signal: AbortSignal.timeout(15000),
  })
    .catch((error) => {
      throw new Error(error.message || "error");
    })
    .then((response) => response.json()
      .catch(() => null)
      .then((json) => {
        if (response.ok && Array.isArray(json)) {
          return json;
        }
        // message from github api -> http status
        throw new Error((json || {}).message
          || [response.status, response.statusText].filter((value) => !!value).join(" ")
          || "error");
      }));

  /**
   * Keep the PRs labelled `type:release`, newest first, and mark the installed one.
   * @param {Object[]} pulls - GitHub pull request list
   * @param {string} myVersion - installed extension version
   * @returns {Object[]} release entries
   */
  const toReleases = (pulls, myVersion) => {
    // Only recent releases of page 1 (30/p),
    // ordered by `merged_at desc, created_at desc` as the API does not support it
    const ordered = pulls
      .filter((pull) => pull.labels.some((label) => label.name === "type:release"))
      .slice(0, RELEASE_COUNT)
      .sort((a, b) => (
        // let null (not released) on top
        (b.merged_at === null) - (a.merged_at === null)
        || new Date(b.merged_at).getTime() - new Date(a.merged_at).getTime()
        || new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      ));
    let foundInstalled = false;
    return ordered.map((pull) => {
      const installed = pull.title.indexOf(myVersion) > -1;
      foundInstalled = foundInstalled || installed;
      return {
        number: pull.number,
        title: pull.title,
        link: pull.html_url,
        bodyHtml: pull.body_html || "",
        mergedAt: pull.merged_at,
        installed,
        // the installed release and all older ones
        upToDate: foundInstalled,
      };
    });
  };

  /**
   * Load the release list: a fresh cache, else GitHub, else the stale cache.
   * @param {string} myVersion - installed extension version
   * @returns {Promise<{releases: Object[], error: ?string, cachedAt: ?number}>}
   *   `cachedAt` is set only when a stale cache is shown after an error
   */
  const load = (myVersion) => {
    return readCache().then((cache) => {
      if (cache && Date.now() - cache.time < RELEASE_CACHE_TTL) {
        return { releases: toReleases(cache.data, myVersion), error: null, cachedAt: null };
      }
      return fetchList()
        .then((data) => {
          writeCache(data);
          return { releases: toReleases(data, myVersion), error: null, cachedAt: null };
        })
        .catch((error) => ({
          releases: cache ? toReleases(cache.data, myVersion) : [],
          error: error.message,
          cachedAt: cache ? cache.time : null,
        }));
    });
  };

  window.KC3ReleaseFeed = {
    /** Release pull request list on GitHub, for when the API fails. */
    listUrl: "https://github.com/KC3Kai/KC3Kai/pulls?q=is%3Apr+base%3Awebstore",
    load,
  };
})();
