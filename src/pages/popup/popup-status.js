(() => {
  "use strict";
  /* global AbortSignal */

  /** Release schedule and maintenance times, edited by hand on the develop branch. */
  const UPDATE_FILE_URL = "https://raw.githubusercontent.com/KC3Kai/KC3Kai/develop/update";

  /**
   * Fetch the update file.
   * @returns {Promise<{version: string, time: string, maintenance_start: ?string, maintenance_end: ?string}>}
   */
  const fetchUpdateFile = () => fetch(`${UPDATE_FILE_URL}?v=${Date.now()}`, { signal: AbortSignal.timeout(15000) })
    .then((response) => {
      if (!response.ok) {
        throw new Error(`${response.status} ${response.statusText}`);
      }
      return response.json();
    });

  /**
   * Next release from the update file.
   * @param {Object} data - update file
   * @param {string} myVersion - installed extension version
   * @param {number} now - current time in ms
   * @returns {{state: string, version: string, seconds: number}}
   *   state: "latest", "soon" (no time yet), "scheduled" (in `seconds`) or "now"
   */
  const nextRelease = (data, myVersion, now) => {
    const release = { state: "latest", version: data.version, seconds: 0 };
    if (data.version === myVersion) {
      return release;
    }
    if (!data.time) {
      return Object.assign(release, { state: "soon" });
    }
    const seconds = (new Date(data.time).getTime() - now) / 1000;
    return Object.assign(release, { state: seconds > 0 ? "scheduled" : "now", seconds });
  };

  /**
   * Next server maintenance from the update file.
   * @param {Object} data - update file
   * @param {number} now - current time in ms
   * @returns {{state: string, seconds: number}}
   *   state: "unknown", "before" (starts in `seconds`), "during" (ends in `seconds`) or "done"
   */
  const maintenance = (data, now) => {
    if (!data.maintenance_start) {
      return { state: "unknown", seconds: 0 };
    }
    const toStart = (new Date(data.maintenance_start).getTime() - now) / 1000;
    if (toStart >= 0) {
      return { state: "before", seconds: toStart };
    }
    const toEnd = (new Date(data.maintenance_end).getTime() - now) / 1000;
    if (toEnd >= 0) {
      return { state: "during", seconds: toEnd };
    }
    return { state: "done", seconds: 0 };
  };

  /**
   * Seconds until the next daily reset at one of the UTC hours.
   * @param {number} now - current time in ms
   * @param {number[]} utcHours - reset hours in UTC
   * @returns {number}
   */
  const secondsToReset = (now, utcHours) => Math.min(...utcHours.map((hour) => {
    const reset = new Date(now);
    reset.setUTCHours(hour, 0, 0, 0);
    if (reset.getTime() < now) {
      reset.setUTCDate(reset.getUTCDate() + 1);
    }
    return (reset.getTime() - now) / 1000;
  }));

  window.KC3PopupStatus = {
    fetchUpdateFile,
    nextRelease,
    maintenance,
    /**
     * Seconds until the quest reset (UTC 20:00) and the PvP reset (UTC 06:00 and 18:00).
     * @param {number} now - current time in ms
     * @returns {{quest: number, pvp: number}}
     */
    resets: (now) => ({
      quest: secondsToReset(now, [20]),
      pvp: secondsToReset(now, [6, 18]),
    }),
  };
})();
