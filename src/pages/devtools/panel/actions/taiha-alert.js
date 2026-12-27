/* global KC3PanelApp */

/** Red border and heart beat sound for a heavily damaged ship. */
KC3PanelApp.taihaAlert = (() => {
  "use strict";

  const store = KC3PanelApp.store;

  const SOUND_DEFAULT = "/assets/snd/heart.mp3";

  let sound = null;

  // #region CHECK

  /** The fleets that can be in danger: the sent ones on a sortie, or all. */
  const checkedFleets = () => PlayerManager.fleets.filter((_, index) => {
    if (!KC3SortieManager.isOnSortie()) {
      return true;
    }
    const fleetSent = KC3SortieManager.fleetSent;
    return PlayerManager.combinedFleet && fleetSent === 1 ? index <= 1 : index === fleetSent - 1;
  });

  /** A flagship cannot sink, and the settings can exclude other ships. */
  const isInDanger = (ship) => !ship.isAbsent()
    && ship.isTaiha()
    && (!ConfigManager.alert_taiha_damecon || ship.findDameCon().pos < 0)
    && (!ConfigManager.alert_taiha_unlock || !!ship.lock);

  const isNeeded = () => {
    if (!ConfigManager.alert_taiha || KC3SortieManager.isPvP()) {
      return false;
    }
    if (ConfigManager.alert_taiha_homeport && !KC3SortieManager.isOnSortie()) {
      return false;
    }
    return checkedFleets()
      .flatMap((fleet) => fleet.ships.slice(1))
      .filter((rosterId) => rosterId > 0)
      .some((rosterId) => isInDanger(KC3ShipManager.get(rosterId)));
  };

  // #endregion CHECK

  // #region ALERT

  const playSound = () => {
    const url = new URL(ConfigManager.alert_taiha_sound_src.trim() || SOUND_DEFAULT, window.location.href).href;
    if (!sound || sound.src !== url) {
      stopSound();
      sound = new Audio(url);
      sound.loop = true;
    }
    if (sound.paused) {
      sound.play().catch((error) => console.warn("Taiha alert sound", error));
    }
  };

  const stopSound = () => {
    if (sound) {
      sound.pause();
    }
  };

  const start = () => {
    store.isAlertActive = true;
    store.isTaihaAlert = !!ConfigManager.alert_taiha_panel;
    if (ConfigManager.alert_taiha_sound) {
      playSound();
    }
    KC3PanelApp.startup.callService("taihaAlertStart");
  };

  const stop = () => {
    store.isAlertActive = false;
    store.isTaihaAlert = false;
    stopSound();
    KC3PanelApp.startup.callService("taihaAlertStop");
  };

  /** Start or stop the alert by the state of the ships. */
  const update = () => {
    if (isNeeded()) {
      start();
      return;
    }
    stop();
  };

  /** Stop the sound, or check again. */
  const toggle = () => {
    if (sound && !sound.paused) {
      stopSound();
      store.isAlertActive = false;
      return;
    }
    if (ConfigManager.alert_taiha && ConfigManager.alert_taiha_sound) {
      KC3PanelApp.handlers.Fleet();
    }
  };

  // #endregion ALERT

  return {
    update,
    toggle,
  };
})();
