/* global KC3PanelApp */

/** All that changes each second: timers of expeditions, docks, morale, Akashi and Nosaki. */
KC3PanelApp.timers = (() => {
  "use strict";

  const { store, keepEqual, keepEqualItems } = KC3PanelApp;

  // #region CONSTANTS

  const LOG_3 = Math.log10(3);

  /** Milliseconds without an update after which the interval is made again */
  const STUCK_TIME = 2000;

  /** Seconds between two Nosaki sparkles */
  const SPARKLE_TICK = 15 * 60;

  /** `alert_sparkle` settings that want a notification, by sparkle number */
  const SPARKLE_ALERTS = [
    [1, 2],
    [1, 3],
  ];

  const DAY = 86400;

  // #endregion CONSTANTS

  let interval = 0;

  let lastUpdate = 0;

  // #region DOCKS

  /** End time texts by timer: made once, because each new calculation can differ by 1 second */
  const endTexts = new Map();

  const endText = (timer) => {
    const old = endTexts.get(timer);
    if (old && old.completion === timer.completion) {
      return old.text;
    }
    const seconds = Math.ceil((timer.completion - Date.now()) / 1000 - ConfigManager.alert_diff);
    const text = timer.active && seconds > 0 ? String(seconds).plusCurrentTime(true) : "";
    endTexts.set(timer, { completion: timer.completion, text });
    return text;
  };

  /**
   * @param {Object} timer - KC3Timer
   * @param {boolean} isLocked - the player does not have this fleet or dock
   * @param {boolean} [isFaceHidden] - the settings hide the new ship
   * @returns {Object}
   */
  const timerView = (timer, isLocked, isFaceHidden = false) => {
    const faceId = isFaceHidden ? 0 : timer.faceId;
    const hasFace = faceId > 0;
    let icon = "";
    if (hasFace) {
      icon = timer.rosterId > 0
        ? KC3ShipManager.get(timer.rosterId).shipIcon()
        : KC3Meta.shipIcon(faceId, "/assets/img/ui/empty.png");
    }
    // Also gives the alert when the time is over, and sets `alerted`
    const text = timer.text();
    return {
      text,
      timeTitle: endText(timer),
      expedNumber: timer.active && timer.expedNum > 0 ? String(KC3Master.missionDispNo(timer.expedNum)) : "",
      faceId,
      rosterId: hasFace && timer.rosterId > 0 ? timer.rosterId : null,
      faceTitle: hasFace ? KC3Meta.shipName(faceId) : null,
      icon,
      isLocked: !hasFace && isLocked,
      isRunning: timer.active && !timer.alerted,
      isDone: timer.active && timer.alerted,
      isLargeBuild: hasFace && !!timer.lsc,
      isNewShip: hasFace && !!timer.newShip,
    };
  };

  const updateDocks = () => {
    const isFaceHidden = !ConfigManager.info_face;
    const { expeds, repairs, builds } = store.timers;
    store.timers = keepEqual(store.timers, {
      expeds: keepEqualItems(expeds, KC3TimerManager._exped.map((timer, index) =>
        timerView(timer, PlayerManager.fleetCount < index + 2))),
      repairs: keepEqualItems(repairs, KC3TimerManager._repair.map((timer, index) =>
        timerView(timer, index >= 2 && PlayerManager.repairSlots <= index))),
      builds: keepEqualItems(builds, KC3TimerManager._build.map((timer, index) =>
        timerView(timer, index >= 2 && PlayerManager.buildSlots <= index, isFaceHidden))),
    });
  };

  /** Show the flagships at the expedition timers. */
  const setExpeditionFaces = () => {
    KC3TimerManager._exped.forEach((timer, index) => {
      timer.faceId = PlayerManager.fleets[index + 1].ship(0).masterId;
    });
  };

  // #endregion DOCKS

  // #region MORALE

  const MORALE_IDLE = 100;

  let moraleValue = MORALE_IDLE;

  /** Time when the morale is good again; 0 = no timer */
  let moraleEnd = 0;

  const moraleText = () => {
    const seconds = Math.ceil((moraleEnd - Date.now()) / 1000);
    return moraleEnd > 0 && seconds > 0
      ? "~" + String(seconds).toHHMMSS()
      : KC3Meta.term("PanelRecoveredMorale");
  };

  const stopMorale = () => {
    moraleValue = MORALE_IDLE;
    moraleEnd = 0;
  };

  /**
   * Start the timer until the morale is good, if the morale changed.
   * @param {number} morale - lowest morale of the fleet
   */
  const startMorale = (morale) => {
    if (morale === moraleValue) {
      return;
    }
    moraleValue = morale;
    const minutes = Math.hrdInt("ceil", ConfigManager.alert_morale_value - morale, LOG_3);
    // The game adds 3 morale at a fixed time, every 3 minutes
    const refreshTime = Math.round(Math.hrdInt("floor", Kcsapi.moraleRefresh / 180, 3) * 180);
    const end = refreshTime + minutes * 60 * 1000 + (30000 - Kcsapi.serverOffset);
    moraleEnd = end >= Date.now() ? end : 0;
  };

  const updateMorale = () => {
    if (!(moraleEnd > 0)) {
      return;
    }
    store.moraleText = moraleText();
    if (moraleEnd > Date.now()) {
      return;
    }
    stopMorale();
    KC3Notification.notifyMorale();
  };

  // #endregion MORALE

  // #region REPAIRS

  /**
   * Text and color of a repair time.
   * @param {number} seconds
   * @param {boolean} isRepairing - Akashi can repair now
   * @returns {{text: string, state: string, title: string}}
   */
  const repairView = (seconds, isRepairing) => {
    const hasEndTime = ConfigManager.timerDisplayType === 2;
    const text = hasEndTime
      ? String(seconds || NaN).plusCurrentTime()
      : String(seconds).toHHMMSS();
    if (isRepairing) {
      return { text, state: "good", title: KC3Meta.term("PanelRepairing") };
    }
    // The clock time does not show the day
    if (hasEndTime && seconds > DAY) {
      return { text, state: "bad", title: KC3Meta.term("PanelRepairMoreDays") };
    }
    return { text, state: "", title: "" };
  };

  /** The longest repair times of the shown fleets. */
  const updateRepairTimers = () => {
    const times = store.selectedFleet === KC3PanelApp.fleetSelect.LBAS
      ? []
      : KC3PanelApp.fleetSelect.fleets().map((fleet) => fleet.highestRepairTimes(true));
    const longest = (name) => Math.ceil(Math.max(0, ...times.map((time) => time[name] || 0)));
    store.repairTimers = keepEqual(store.repairTimers, {
      docking: repairView(longest("docking"), false),
      akashi: repairView(longest("akashi"), times.some(({ akashiCheck }) =>
        Array.isArray(akashiCheck) && akashiCheck.every((isDone) => !!isDone))),
    });
  };

  const repairTimeText = (time) => {
    if (time === 0) {
      return "--:--:--";
    }
    return time > 0 ? String(Math.ceil(time / 1000)).toHHMMSS() : "??:??:??";
  };

  /** Akashi repair progress of the ships that show it. */
  const updateShipRepairs = () => {
    const isLbas = store.selectedFleet === KC3PanelApp.fleetSelect.LBAS;
    const repairs = isLbas ? [] : KC3PanelApp.fleetSelect.fleets().flatMap((fleet) => fleet.ships
      .filter((rosterId) => rosterId > 0)
      .map((rosterId) => {
        const ship = KC3ShipManager.get(rosterId);
        const { repairedHp, timeToNextRepair } = PlayerManager.akashiRepair
          .getProgress(ship.repair[0], ship.hp[1] - ship.hp[0], fleet);
        return [rosterId, {
          tick: Number.isInteger(repairedHp) ? repairedHp : "?",
          time: repairTimeText(timeToNextRepair),
        }];
      }));
    store.repairs = keepEqual(store.repairs, Object.fromEntries(repairs));
  };

  // #endregion REPAIRS

  // #region SPARKLE

  /** Sparkles that already gave a notification */
  let sparkleCount = 0;

  const elapsedSeconds = (timer) => Math.hrdInt("floor", timer.getElapsed() || 0, 3, 1);

  /** The timer of Nosaki or Irako in a fleet. */
  const updateSparkle = () => {
    const seconds = PlayerManager.fleets.some((fleet) => fleet.hasNosakiMark())
      ? elapsedSeconds(PlayerManager.nosakiSparkle)
      : 0;
    if (!seconds) {
      store.sparkleTimer = null;
      return;
    }
    const ticks = Math.floor(seconds / SPARKLE_TICK);
    store.sparkleTimer = {
      text: String(seconds).toHHMMSS(),
      icon: ticks > 0 ? "/assets/img/ui/foodsup.png" : "/assets/img/ui/foodsup-x.png",
      color: ["white", "yellow"][ticks] || "orange",
    };
    if (ticks > sparkleCount && (SPARKLE_ALERTS[ticks - 1] || []).includes(ConfigManager.alert_sparkle)) {
      KC3Notification.notifySparkle();
    }
    sparkleCount = ticks;
  };

  // #endregion SPARKLE

  // #region INTERVAL

  /** Show the current values now, without waiting for the next second. */
  const update = () => {
    updateDocks();
    updateRepairTimers();
    updateShipRepairs();
    updateSparkle();
  };

  const tick = () => {
    lastUpdate = Date.now();
    update();
    updateMorale();
  };

  /** Start the interval, or start it again if the browser stopped it. */
  const restart = () => {
    if (interval && Date.now() - lastUpdate < STUCK_TIME) {
      return;
    }
    clearInterval(interval);
    interval = setInterval(tick, 1000);
  };

  /** KC3Timer keeps its values also without an element: it gets empty jQuery sets. */
  const init = () => {
    const emptySets = (count) => Array.from({ length: count }, () => $());
    KC3TimerManager.init(emptySets(3), emptySets(4), emptySets(4));
    // Get the build docks back if the panel opens after the game start
    PlayerManager.setBuildDocksByCache();
    restart();
  };

  // #endregion INTERVAL

  KC3PanelApp.handlers.Timers = updateDocks;

  return {
    init,
    restart,
    update,
    setExpeditionFaces,
    moraleText,
    startMorale,
    stopMorale,
    akashiElapsedText: () => String(elapsedSeconds(PlayerManager.akashiRepair)).toHHMMSS(),
  };
})();
