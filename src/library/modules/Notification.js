/**
 * KC3改 configured Chrome Desktop Notifications sender triggered from devtools panel events.
 * @see Timer.js - another notifications sender triggered by managed timer events.
 * @see Service.js - background messaging service to invoke `chrome.notifications` API actually.
 */
(() => {
  'use strict';

  function getSoundSrc(alertType, alertCustomSrc) {
    switch (alertType) {
      case 1:
        return '/assets/snd/pop.mp3';
      case 2:
        return alertCustomSrc;
      case 3:
        return '/assets/snd/ding.mp3';
      case 4:
        return '/assets/snd/dong.mp3';
      case 5:
        return '/assets/snd/bell.mp3';
    }
    return;
  }

  /** Play an alert sound once, in the background page: it also plays when the game tab is muted. */
  function playSound(alertType, alertCustomSrc) {
    const src = getSoundSrc(alertType, alertCustomSrc);
    if (!src) {
      return;
    }

    (new RMsg('service', 'playSound', {
      src,
      volume: ConfigManager.alert_volume / 100
    })).execute();
  }

  /**
   * Repeat a sound in the background page, until the returned function is called or this page closes.
   * @param {string} src
   * @returns {function(): void}
   */
  function playSoundLoop(src) {
    const port = chrome.runtime.connect({ name: 'kc3_sound_loop' });
    port.postMessage({ src });
    return () => port.disconnect();
  }

  function focusTab() {
    if (!ConfigManager.alert_focustab) {
      return;
    }

    (new RMsg('service', 'focusGameTab', {
      tabId: KC3GameTab.id
    })).execute();
  }

  function notifyDesktop(notifId, data) {
    if (!ConfigManager.alert_desktop) {
      return;
    }

    (new RMsg('service', 'notify_desktop', {
      notifId,
      data,
      tabId: KC3GameTab.id
    })).execute();
  }

  /** On event of ship morale recovered to average */
  function notifyMorale() {
    const canNotify = !!ConfigManager.alert_morale_notif
      && !(KC3SortieManager.isOnSortie() || KC3SortieManager.isPvP());
    if (!canNotify) {
      return;
    }

    playSound(ConfigManager.alert_type, ConfigManager.alert_custom);
    notifyDesktop('morale', {
      type: 'basic',
      title: KC3Meta.term('DesktopNotifyMoraleTitle'),
      message: KC3Meta.term('DesktopNotifyMoraleMessage'),
      iconUrl: '/assets/img/ui/morale.png'
    });
    focusTab();
  }

  /** On event of ship morale increased above average (sparkled state) */
  function notifySparkle() {
    const canNotify = !!ConfigManager.alert_sparkle;
    if (!canNotify) {
      return;
    }

    playSound(ConfigManager.alert_type_sparkle, ConfigManager.alert_custom_sparkle);
    notifyDesktop('sparkle', {
      type: 'basic',
      title: KC3Meta.term('DesktopNotifySparkleTitle'),
      message: KC3Meta.term('DesktopNotifySparkleMessage'),
      iconUrl: '/assets/img/ui/foodsup.png'
    });
    focusTab();
  }

  window.KC3Notification = {
    playSound,
    playSoundLoop,
    focusTab,
    notifyDesktop,
    notifyMorale,
    notifySparkle,
  };

})();
