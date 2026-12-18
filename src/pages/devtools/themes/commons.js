/**
 * Common utility functions for KC3改 devtool themes.
 *
 * Kanji `Kai` here helps both human and text editor to recognize this file as UTF-8 without BOM.
 * If you dont see a kanji there, please set your editor for re-loading with UTF-8 charset.
 */
(() => {
  "use strict";

  // #region Core

  function Utils() {
    this.supports = ["natsuiro", "moonlight", "murasaki", "plain"];
  }

  Utils.prototype.setListener = function (listener) {
    this.listener = listener;
  };

  window.KC3ThemeUtils = new Utils();

  // #endregion Core

  // #region Static constants

  KC3ThemeUtils.LOG3 = Math.log10(3);

  // #endregion Static constants

  // #region Initialization

  Utils.prototype.initDataManagers = function () {
    // Initialize data managers
    ConfigManager.load();
    KC3Master.init();
    RemodelDb.init();
    WhoCallsTheFleetDb.init("../../../../");
    KC3Meta.init("../../../../data/");
    KC3Master.loadAbyssalShips("../../../../data/");
    KC3Meta.defaultIcon("../../../../assets/img/ui/empty.png");
    KC3Meta.loadQuotes();
    PlayerManager.init();
    PlayerManager.loadConsumables();
    KC3ShipManager.load();
    KC3GearManager.load();
    KC3SortieManager.load();
    KC3Database.init();
    KC3Translation.execute();
    KC3QuestSync.init();
  };

  Utils.prototype.initLiveTranslations = function () {
    // Live translations of Quests, only work for EN
    if (ConfigManager.checkLiveQuests && ConfigManager.language == "en") {
      $.ajax({
        async: true,
        dataType: "JSON",
        url: "https://raw.githubusercontent.com/KC3Kai/kc3-translations/master/data/" + ConfigManager.language + "/quests.json?v=" + (Date.now()),
        success: function (newQuestTLs) {
          if (JSON.stringify(newQuestTLs) !== JSON.stringify(KC3Meta._quests)) {
            var enQuests = JSON.parse($.ajax({
              url: '../../../../data/lang/data/en/quests.json',
              async: false
            }).responseText);
            KC3Meta._quests = $.extend(true, enQuests, newQuestTLs);
            //console.debug(KC3Meta._quests);
            console.info("New quests detected, live updated");/*RemoveLogging:skip*/
            // Only update meta when en translations actually get updated
            $.ajax({
              async: true,
              dataType: "JSON",
              url: "https://raw.githubusercontent.com/KC3Kai/KC3Kai/develop/src/data/quests_meta.json?v=" + (Date.now()),
              success: function (newQuestMeta) {
                if (JSON.stringify(newQuestMeta) !== JSON.stringify(KC3Meta._questsMeta)) {
                  KC3Meta._questsMeta = newQuestMeta;
                  console.info("Quests meta live updated");/*RemoveLogging:skip*/
                }
              }
            });
          } else {
            console.info("Quests is up to date");
          }
        }
      });
    }
  };

  Utils.prototype.activateGame = function () {
    // Attempt to activate game on inspected window
    (new RMsg("service", "activateGame", {
      tabId: KC3GameTab.id
    })).execute();
  };

  // #endregion Initialization Blocks

  // #region UI Event Binding

  Utils.prototype.addCommonControls = function () {
    const self = this;
    const fleetClickDelay = 100;

    // Fleet/LBAS view controls, shared by mousewheel and hotkeys
    const fleetControls = () => $(".module.controls .control[class*='fleet_']");

    // Update the active control immediately, then click it after the user stops
    const setActiveFleetControl = (selector) => {
      fleetControls().removeClass("active");
      $(selector).addClass("active");
    };

    let fleetClickTimer = null;
    const clickActiveFleetControl = (immediate) => {
      if (fleetClickTimer) {
        clearTimeout(fleetClickTimer);
      }
      fleetClickTimer = null;
      const click = () => {
        fleetClickTimer = null;
        fleetControls().filter(".active").trigger("click");
      };
      if (immediate) {
        click();
      } else {
        fleetClickTimer = setTimeout(click, fleetClickDelay);
      }
    };

    // Find the nearest element that scrolls vertically by itself
    const findScrollable = (target, container) => {
      for (let el = target; el && el !== container; el = el.parentElement) {
        // Custom scrolled strip
        if (el.classList.contains("scrollable")) {
          return el;
        }
        const style = window.getComputedStyle(el);
        if (/auto|scroll|overlay/.test(style.overflowY) && el.scrollHeight > el.clientHeight) {
          return el;
        }
      }
      return null;
    };

    // Fleet/LBAS view toggled by mousewheel, also over the fleet ship list
    $(".module.controls, .module.fleet")
      .on('mousewheel', (ev) => {
        const goingDown = ev.originalEvent.deltaY > 0;
        const scrollable = findScrollable(ev.originalEvent.target, ev.currentTarget);
        if (scrollable) {
          // The custom scrolled control strip always handles its own wheel
          if (scrollable.classList.contains("scrollable")) {
            return;
          }
          const atTop = scrollable.scrollTop <= 0;
          const atBottom = scrollable.scrollTop + scrollable.clientHeight
            >= scrollable.scrollHeight - 1;
          // Let the child scroll until it reaches the edge, then switch the view
          if (goingDown ? !atBottom : !atTop) {
            return;
          }
        }
        const btns = fleetControls();
        const curIndex = btns.filter(".active").index();
        const newIndex = (curIndex + (goingDown ? 1 : -1))
          .wrap(0, btns.length - 1);
        if (newIndex !== curIndex) {
          btns.removeClass('active');
          btns.eq(newIndex).addClass('active');
        }
        const immediate = btns.eq(newIndex).hasClass("fleet_lbas");
        // Render the scrollable LBAS view at once, so its list can scroll.
        // Other views are clicked only after the user stops wheeling.
        clickActiveFleetControl(immediate);
      });

    const scrollControlButtons = (setScrollLeft) => {
      const buttonCount = $(".module.controls .control_btn").length;
      const buttonSize = $(".module.controls .control_btn").outerWidth(true);
      const containerSize = $(".module.controls .scrollable").outerWidth(true);
      const maxLeft = buttonSize * (buttonCount - Math.floor(containerSize / buttonSize));
      const currentLeft = $(".module.controls .scrollable").scrollLeft();
      const newLeft = setScrollLeft(currentLeft, buttonSize, maxLeft);
      $(".module.controls .scroll_left").toggleClass("disabled", newLeft <= 0);
      $(".module.controls .scroll_right").toggleClass("disabled", newLeft >= maxLeft);
    };

    // Scrollable control buttons by mousewheel
    $(".module.controls .control_btns").on("mousewheel", (ev) => {
      scrollControlButtons((currentLeft, buttonSize, maxLeft) => {
        const newLeft = (currentLeft + buttonSize * (ev.originalEvent.deltaY > 0 ? 1 : -1))
          .clamp(0, maxLeft);
        ev.currentTarget.scroll({ left: newLeft, behavior: "smooth" });
        return newLeft;
      });
    });

    // Scrollable control buttons by clicking side arrows
    $(".module.controls .scroll_btn").on("click", (ev) => {
      scrollControlButtons((currentLeft, buttonSize, maxLeft) => {
        const goLeft = $(ev.target).hasClass("scroll_left");
        const newLeft = (currentLeft + (goLeft ? -buttonSize : buttonSize))
          .clamp(0, maxLeft);
        $(".module.controls .scrollable").scrollLeft(newLeft);
        return newLeft;
      });
    });

    // Screenshot button
    let isTakingScreenshot = false, isActiveTabInvoked = false;
    $(".module.controls .btn_ss1").on("click", function () {
      if (isTakingScreenshot) return;
      isTakingScreenshot = true;
      $(this).addClass("active");

      const tabId = KC3GameTab.id;
      const doScreenshot = function () {
        // Tell service to pass a message to gamescreen on inspected window to get a screenshot
        (new RMsg("service", "screenshot", {
          tabId: tabId,
          playerName: PlayerManager.hq.name
        }, function () {
          $(".module.controls .btn_ss1").removeClass("active");
          isTakingScreenshot = false;
        })).execute();
      };
      // Check if permission has been granted first
      if (!isActiveTabInvoked) {
        (new RMsg("service", "checkPermission", {
          tabId: tabId
        }, function (response) {
          if (response && response.value) {
            isActiveTabInvoked = true;
            doScreenshot();
          } else {
            self.listener.ModalBox({
              title: KC3Meta.term("PanelPermissionTitle"),
              message: KC3Meta.term("PanelPermissionMessage"),
            });
            isActiveTabInvoked = false;
            $(".module.controls .btn_ss1").removeClass("active");
            isTakingScreenshot = false;
          }
        })).execute();
      } else {
        doScreenshot();
      }
    });

    // Reload game iframe, let the game frame confirm if configured
    const reloadGameIframe = () => {
      ConfigManager.loadIfNecessary();
      (new RMsg("service", "reloadIframe", {
        tabId: KC3GameTab.id,
        text: KC3Meta.term("PanelReloadIframeConfirm"),
        ask: ConfigManager.api_askReload,
      })).execute();
    };

    $(".module.controls .btn_reload_iframe").on("click", reloadGameIframe);

    // Export button
    $(".module.controls .btn_export").on("click", (ev) => {
      if (!window.KC3ImageBuilder) return;
      if (ev.altKey) {
        KC3ThemeUtils.copyToClipboard(JSON.stringify(PlayerManager.prepareDeckbuilder())).catch(e => {
          console.debug("Browser does not support Clipboard event", e);
          KC3ImageBuilder.exportCurrentFleets();
        });
        return;
      }
      if (ev.ctrlKey || ev.metaKey) {
        // pass 0 instead of undefined to export land bases of all worlds,
        // auto pick up world here since kcweb accepts land bases up to 3 for now
        KC3ImageBuilder.exportCurrentFleets(undefined, "kcweb");
        return;
      }
      KC3ImageBuilder.exportCurrentFleets();
      // kancolle-calc.net has been discontinued since May 2026
      /*
      window.open("http://www.kancolle-calc.net/deckbuilder.html?predeck=".concat(encodeURI(
        JSON.stringify(PlayerManager.prepareDeckbuilder())
      )));
      */
    });

    /** Key actions, keyed by config key. */
    const hotkeyActions = {
      hotkey_fleet_1: () => {
        setActiveFleetControl(".module.controls .fleet_num:contains('1')");
        clickActiveFleetControl();
      },
      hotkey_fleet_2: () => {
        setActiveFleetControl(".module.controls .fleet_num:contains('2')");
        clickActiveFleetControl();
      },
      hotkey_fleet_3: () => {
        setActiveFleetControl(".module.controls .fleet_num:contains('3')");
        clickActiveFleetControl();
      },
      hotkey_fleet_4: () => {
        setActiveFleetControl(".module.controls .fleet_num:contains('4')");
        clickActiveFleetControl();
      },
      hotkey_fleet_combined: () => {
        setActiveFleetControl(".module.controls .fleet_rengo");
        clickActiveFleetControl();
      },
      hotkey_lbas: () => {
        setActiveFleetControl(".module.controls .fleet_lbas");
        clickActiveFleetControl();
      },
      hotkey_activity_basic: () => {
        $(".module.activity #atab_basic").trigger("click");
      },
      hotkey_activity_battle: () => {
        $(".module.activity #atab_battle").trigger("click");
      },
      hotkey_activity_quest: () => {
        if (!ConfigManager.info_quest_activity) return;
        const questTab = $(".module.activity #atab_quest");
        if (!questTab.hasClass("active")) {
          questTab.trigger("click");
          return;
        }
        // Advance the filter in DOM order. After the last filter, clear the filter.
        const filters = $(".module.activity .quest_filter_button[filter]");
        const active = filters.filter(".active");
        const next = filters.eq(filters.index(active) + 1);
        (next.length ? next : active).trigger("click");
      },
      hotkey_activity_exped: () => {
        $(".module.activity #atab_expeditionPlanner").trigger("click");
      },
      hotkey_reload_iframe: reloadGameIframe,
      hotkey_mute: () => {
        $(".module.controls .btn_mute").trigger("click");
      },
      hotkey_alert: () => {
        $(".module.controls .btn_alert_toggle").trigger("click");
      },
      hotkey_screenshot: () => {
        $(".module.controls .btn_ss1").trigger("click");
      },
      hotkey_export: (ev) => {
        $(".module.controls .btn_export").trigger($.Event("click", {
          altKey: ev.altKey,
          ctrlKey: ev.ctrlKey,
          metaKey: ev.metaKey,
        }));
      },
    };

    // Show the configured key in the control tooltips
    const updateHotkeyTitles = () => {
      ConfigManager.loadIfNecessary();
      [
        ["hotkey_screenshot", ".module.controls .btn_ss1", "PanelScreenshot"],
        ["hotkey_export", ".module.controls .btn_export", "PanelExportToKCDB"],
        ["hotkey_mute", ".module.controls .btn_mute", "PanelToggleSounds"],
        ["hotkey_reload_iframe", ".module.controls .btn_reload_iframe", "PanelReloadIframe"],
        ["hotkey_alert", ".module.controls .btn_alert_toggle", "PanelToggleAlert"],
      ].forEach(([config, selector, term]) => {
        const title = ConfigManager.hotkeyTitle(KC3Meta.term(term), ConfigManager[config]);
        $(selector).attr("title", title);
      });
    };
    updateHotkeyTitles();

    /** Show a short message about the hotkey state. */
    const notifyHotkeys = (enabled) => {
      const label = ConfigManager.hotkeyLabel(ConfigManager.hotkey_toggle);
      const text = KC3Meta.term(enabled ? "HotkeysEnabled" : "HotkeysDisabled")
        + (label ? " (" + label + ")" : "");
      self.notify({ text });
    };

    window.addEventListener("storage", (event) => {
      if (event.key !== ConfigManager.keyName()) {
        return;
      }
      updateHotkeyTitles();
      const previous = JSON.parse(event.oldValue || "{}");
      const current = JSON.parse(event.newValue || "{}");
      // A missing value means the default, enabled
      if ((previous.hotkeys_enabled !== false) !== (current.hotkeys_enabled !== false)) {
        notifyHotkeys(current.hotkeys_enabled !== false);
      }
    });

    /** Check for a held key, jQuery does not copy `repeat` to its wrapper. */
    const isRepeat = (e) => {
      return !!(e.repeat || (e.originalEvent && e.originalEvent.repeat));
    };

    const handleHotkey = (e) => {
      ConfigManager.loadIfNecessary();
      // The toggle key always works, also while hotkeys are off
      if (ConfigManager.hotkeyMatches(ConfigManager.hotkey_toggle, e)) {
        e.stopPropagation();
        e.preventDefault();
        if (!isRepeat(e)) {
          (new RMsg("service", "toggleHotkeys", {
            tabId: KC3GameTab.id,
          })).execute();
        }
        return;
      }
      // Let the panel inputs receive every key while hotkeys are off
      if (ConfigManager.hotkeys_enabled === false) {
        return;
      }
      // Tab is reserved, always swallow it to prevent scrolling
      if (ConfigManager.eventCode(e) === "Tab") {
        e.stopPropagation();
        e.preventDefault();
        return;
      }
      const actionKey = Object.keys(hotkeyActions)
        .find((key) => {
          // The export hotkey ignores mod and alt, because they select the export mode
          return ConfigManager.hotkeyMatches(ConfigManager[key], e, key === "hotkey_export");
        });
      if (!actionKey) return;
      e.stopPropagation();
      e.preventDefault();
      hotkeyActions[actionKey](e);
    };

    $(document).on("keydown", handleHotkey);

    // Hotkeys forwarded from the game frame
    RMsg.addListener((request, sender, response) => {
      if (request.identifier !== "kc3_devtools" || request.action !== "hotkey") return false;
      // On Firefox the embedded panel gets the game frame hotkeys from the background, with tabId
      const senderTabId = sender.tab ? sender.tab.id : request.tabId;
      if (!senderTabId || senderTabId !== KC3GameTab.id) {
        return false;
      }
      // An idle panel must not handle the hotkey a second time
      if (!KC3GameTab.isHost()) {
        return false;
      }
      handleHotkey({
        code: request.code,
        ctrlKey: !!request.ctrlKey,
        altKey: !!request.altKey,
        shiftKey: !!request.shiftKey,
        metaKey: !!request.metaKey,
        stopPropagation: () => { },
        preventDefault: () => { },
      });
      response({ handled: true });
      return true;
    });
  };

  Utils.prototype.addCommonActivity = function () {
    const self = this;

    // Switching Activity Tabs
    $(".module.activity .activity_tabs").on("mousewheel", (ev) => {
      const tabs = $(".module.activity .activity_tab");
      const curIndex = tabs.filter(".active").index();
      const newIndex = (curIndex + (ev.originalEvent.deltaY > 0 ? 1 : -1))
        .wrap(0, tabs.length - 1);
      if (newIndex === curIndex) return;
      tabs.eq(newIndex).trigger("click");
    });

    $(".module.activity .activity_tab").on("click", function () {
      const target = $(this).data("target");
      $(".module.activity .activity_tab").removeClass("active");
      $(this).addClass("active");
      $(".module.activity .activity_box").hide();
      if (target === "expeditionPlanner") {
        self.listener.UpdateExpeditionPlanner();
      }
      $(".module.activity .activity_" + target).show();
    });

    $(".module.activity .activity_tab.active").trigger("click");

    $(".module.activity .activity_dismissable").on("click", function () {
      $("#atab_basic").trigger("click");
    });
  };

  Utils.prototype.addToggleSounds = function () {
    // Mute button
    $(".module.controls .btn_mute").on("click", function () {
      // Send toggle sound request to service to be forwarded to gameplay page
      (new RMsg("service", "toggleSounds", {
        tabId: KC3GameTab.id
      }, function (isMuted) {
        $(".module.controls .btn_mute img")
          .attr("src", "../../../../assets/img/ui/mute{0}.png".format(isMuted ? "-x" : ""));
      })).execute();
    });
  };

  Utils.prototype.addFitScreen = function () {
    // Resize window to 1200x720
    $(".module.controls .btn_resize").on("click", function () {
      // Send fit-screen request to service to be forwarded to gameplay page
      (new RMsg("service", "fitScreen", {
        tabId: KC3GameTab.id
      })).execute();
    });
  };

  /**
   * Zoom the panel by pan_scale (1 = 100%), now and on each config change.
   * Dispatches `kc3panelscale` on window after each change, see KC3Network.fitEmbedHeight.
   */
  Utils.prototype.followPanelScale = function () {
    let appliedScale = null;
    const applyScale = () => {
      const value = Number(ConfigManager.pan_scale);
      // CSS zoom ignores 0 and negative values
      const scale = value > 0 ? value : 1;
      if (scale === appliedScale) {
        return;
      }
      appliedScale = scale;
      this.panelScale = scale;
      document.body.style.zoom = scale;
      window.dispatchEvent(new Event("kc3panelscale"));
      // The themes choose the layout on resize, see `panelWidth`
      $(window).trigger("resize");
    };
    applyScale();
    window.addEventListener("storage", (event) => {
      if (event.key !== ConfigManager.keyName()) {
        return;
      }
      ConfigManager.load();
      applyScale();
    });
  };

  /** The applied pan_scale zoom, see `followPanelScale`. */
  Utils.prototype.panelScale = 1;

  /**
   * The window width in zoomed panel px, for the layout choice:
   * at pan_scale 2, an 1200px window has room for 600px of panel.
   * @return {number}
   */
  Utils.prototype.panelWidth = function () {
    return $(window).width() / this.panelScale;
  };

  Utils.prototype.addReloadQuotes = function () {
    // Reload subtitle quotes
    $(".module.controls .btn_reload_quotes").on("click", function () {
      // TODO request latest quotes.json for current lang from remote repo
      // Tell game screen tab use latest meta
      (new RMsg("service", "reloadMeta", {
        tabId: KC3GameTab.id,
        type: "Quotes"
      })).execute();
      // TODO add UI response to show reloading status
    });
  };

  Utils.prototype.addReloadQuests = function () {
    // Reload meta of quests
    $(".module.controls .btn_reload_quests").on("click", function () {
      // TODO request latest quests.json for both EN and current lang from remote repo
      KC3Meta.reloadQuests();
      // Tell game screen tab use latest meta
      (new RMsg("service", "reloadMeta", {
        tabId: KC3GameTab.id,
        type: "Quests"
      })).execute();
      // TODO add UI response to show reloading status
    });
  };

  // #endregion UI Event Binding

  // #region Fleet & Expedition

  /**
   * make sure localStorage.expedTab is available
   * and is in correct format.
   * returns the configuration for expedTab
   * (previously called localStorage.expedTabLastPick)
   */
  Utils.prototype.ExpedTabValidateConfig = function (idToValid) {
    // data format for expedTab:
    // data.fleetConf: an object
    // data.fleetConf[fleetNum]:
    // * fleetNum: 1,2,3,4
    // * fleetNum could be either number or string
    //   they will all be implicitly converted
    //   to string (for indexing object) anyway
    // data.fleetConf[fleetNum].expedition: a number
    // data.expedConf: an object
    // data.expedConf[expedNum]:
    // * expedNum: 1..46, 100..105, 110..115, 131..133, 141..142
    // * expedNum is number or string, just like fleetNum
    // data.expedConf[expedNum].greatSuccess: boolean

    var data;
    const fillExpedConfDefaultGreatSuccess = (...ids) => {
      ids.forEach(i => {
        data.expedConf[i] = { greatSuccess: false };
      });
    };
    if (!localStorage.expedTab) {
      data = {};
      data.fleetConf = {};
      for (let i = 1; i <= 4; ++i) {
        data.fleetConf[i] = { expedition: 1 };
      }
      data.expedConf = {};
      fillExpedConfDefaultGreatSuccess(...Array.numbers(1, 46));
      fillExpedConfDefaultGreatSuccess(...Array.numbers(100, 105));
      fillExpedConfDefaultGreatSuccess(...Array.numbers(110, 115));
      fillExpedConfDefaultGreatSuccess(131, 132, 133, 141, 142);
      localStorage.expedTab = JSON.stringify(data);
    } else {
      data = JSON.parse(localStorage.expedTab);
      // add default GS config for new added expeditions
      // * extended since 2017-10-18: 100~102 display name A1~A3 for World 1
      // * extended since 2017-10-25: 110~111 B1~B2 for World 2
      // * extended since 2019-07-18: A4, B3, B4 and World 7. Monthly.
      // * extended since 2020-02-07: 45, D1, D2
      // * extended since 2020-03-27: B5, E1 for World 5
      // * extended since 2020-05-20: A5, A6
      // * extended since 2020-09-17: 46, E2
      // * extended since 2021-02-05: B6, D3
      if (idToValid > 0 && data.expedConf[idToValid] === undefined) {
        fillExpedConfDefaultGreatSuccess(idToValid);
      }
    }
    return data;
  };

  Utils.prototype.switchToFleet = function (targetFleet) {
    if (targetFleet === "combined") {
      $(".module.controls .fleet_rengo").trigger("click");
    } else if (targetFleet === "lbas") {
      $(".module.controls .fleet_lbas").trigger("click");
    } else {
      var fleetControls = $(".module.controls .fleet_num").toArray();
      for (var i = 0; i < fleetControls.length; ++i) {
        var thisFleet = parseInt($(fleetControls[i]).text(), 10);
        if (thisFleet === targetFleet) {
          $(fleetControls[i]).trigger("click");
          break;
        }
      }
    }
  };

  // #endregion Fleet & Expedition

  // #region Sortie & Battle Display

  Utils.prototype.clearSortieData = function () {
    $(".module.activity .activity_box").hideChildrenTooltips();
    $(".module.activity .activity_battle").css("opacity", "0.25");
    $(".module.activity .map_world").text("").attr("title", "").removeClass("debuffed");
    $(".module.activity .map_info").removeClass("map_finisher");
    $(".module.activity .map_gauge").removeAttr("titlealt");
    $(".module.activity .map_gauge *:not(.clear)").css("width", "0%");
    $(".module.activity .map_hp").text("");
    $(".module.activity .sortie_nodes .extra_node").remove();
    $(".module.activity .sortie_nodes").removeAttr("style");
    $(".module.activity .sortie_node").text("")
      .removeAttr("title")
      .removeClass("nc_battle nc_resource nc_maelstrom nc_select nc_avoid long_name nc_boss")
      .removeClass("special_cutin smoke_screen")
      .removeClass(KC3Node.knownNodeExtraClasses().join(" "));
    $(".module.activity .sortie_nodes .boss_node").removeAttr("style").hide();
    $(".module.activity .node_types").hide();
    $(".battle_support,.battle_drop", ".module.activity").find('img').css("visibility", "");
    $(".admiral_lvnext").attr("data-exp-gain", "");
  };

  Utils.prototype.clearBattleData = function () {
    $(".module.activity .activity_box").hideChildrenTooltips();
    $(".module.activity .abyss_ship > img")
      .attr("src", KC3Meta.abyssIcon(-1))
      .attr("titlealt", "").lazyInitTooltip();
    $(".module.activity .abyss_ship")
      .removeClass(KC3Meta.abyssShipBorderClass().join(" "))
      .removeClass("sunk")
      .removeData("masterId").off("dblclick");
    $(".module.activity .abyss_combined").hide();
    $(".module.activity .abyss_single").show();
    $(".module.activity .abyss_ship").hide();
    $(".module.activity .abyss_hp").hide().removeClass("sunk");
    $(".module.activity .sink_icons .sunk").removeClass("shown safe debuff");
    $(".module.activity .battle_eformation img").attr("src", "../../../../assets/img/ui/empty.png");
    $(".module.activity .battle_eformation")
      .attr("title", "").lazyInitTooltip()
      .css("-webkit-transform", "rotate(0deg)");
    $(".module.activity .battle_support > img").attr("src", "../../../../assets/img/ui/dark_support.png");
    $(".module.activity .battle_support")
      .attr("titlealt", KC3Meta.term("BattleSupportExped")).lazyInitTooltip();
    $(".module.activity .battle_support .support_lbas").hide();
    $(".module.activity .battle_support .support_exped").hide();
    $(".module.activity .battle_support .support_balloon").hide();
    $(".module.activity .battle_fish img")
      .attr("src", "../../../../assets/img/ui/map_drop.png").removeClass("rounded");
    $(".module.activity .battle_fish").attr("title", KC3Meta.term("BattleItemDrop")).lazyInitTooltip();
    $(".module.activity .battle_aaci img").attr("src", "../../../../assets/img/ui/dark_aaci.png");
    $(".module.activity .battle_aaci").attr("title", KC3Meta.term("BattleAntiAirCutIn")).lazyInitTooltip();
    $(".module.activity .battle_night img")
      .removeClass("hover").off("dblclick")
      .attr("src", "../../../../assets/img/ui/dark_yasen.png");
    $(".module.activity .battle_night").attr("title", KC3Meta.term("BattleNightNeeded")).lazyInitTooltip();
    $(".module.activity .battle_rating img")
      .attr("src", "../../../../assets/img/ui/dark_rating.png").css("opacity", "");
    $(".module.activity .battle_rating").attr("title", KC3Meta.term("BattleRating")).lazyInitTooltip();
    $(".module.activity .battle_drop img")
      .attr("src", "../../../../assets/img/ui/dark_shipdrop.png").removeClass("rounded");
    $(".module.activity .battle_drop")
      .removeData("masterId").off("dblclick")
      .removeClass("new_ship")
      .attr("title", "").lazyInitTooltip();
    $(".module.activity .battle_cond_value").text("");
    $(".module.activity .battle_engagement").prev().text(KC3Meta.term("BattleEngangement"));
    $(".module.activity .battle_engagement")
      .removeClass(KC3Meta.battleSeverityClass(KC3Meta.engagement()))
      .attr("title", "").lazyInitTooltip();
    $(".module.activity .battle_detection").prev().text(KC3Meta.term("BattleDetection"));
    $(".module.activity .battle_detection")
      .removeClass(KC3Meta.battleSeverityClass(KC3Meta.detection()))
      .attr("title", "").lazyInitTooltip();
    $(".module.activity .battle_cond_extra.smoke_screen").hide().attr("title", "").lazyInitTooltip();
    $(".module.activity .battle_airbattle")
      .removeClass(KC3Meta.battleSeverityClass(KC3Meta.airbattle()))
      .attr("title", "").lazyInitTooltip();
    $(".module.activity .plane_text span").text("");
    $(".module.activity .battle_planes .fighter_ally .plane_icon img").attr("src", KC3Meta.itemIcon(6));
    $(".module.activity .battle_planes .fighter_enemy .plane_icon img").attr("src", KC3Meta.itemIcon(6));
    $(".module.activity .battle_planes .bomber_ally .plane_icon img").attr("src", KC3Meta.itemIcon(7));
    $(".module.activity .battle_planes .bomber_enemy .plane_icon img").attr("src", KC3Meta.itemIcon(7));
  };

  Utils.prototype.updateMapGauge = function (gaugeDmg, fsKill, noBoss) {
    // Map Gauge and status
    var thisMapId = KC3SortieManager.getSortieMap().join(''),
      thisMap = KC3SortieManager.getCurrentMapData(),
      mapHP = 0,
      onBoss = KC3SortieManager.currentNode().isValidBoss(),
      depleteOK = onBoss || !!noBoss,
      mainFsKill = !!fsKill;

    // Normalize Parameters
    gaugeDmg = (gaugeDmg || 0) * (depleteOK);

    if (Object.notEmpty(thisMap)) {
      $(".module.activity .map_info").removeClass("map_finisher");
      $(".module.activity .map_hp").removeAttr("title");
      if (KC3SortieManager.isPvP() || KC3Meta.isEventWorld(KC3SortieManager.map_world)) {
        $(".module.activity .map_gauge").removeAttr("titlealt");
      } else {
        const minimapImg = $("<img />")
          .attr("src", "/assets/img/client/minimaps/m{0}.png".format(thisMapId))
          .attr("width", 300).attr("height", 180)
          .attr("alt", KC3Meta.term("MinimapImageFailure"));
        $(".module.activity .map_gauge").attr("titlealt",
          $("<div></div>").css({ "width": "300px", "height": "180px" })
            .append(minimapImg).prop("outerHTML")
        ).lazyInitTooltip({
          position: {
            my: "left top", at: "left bottom+2",
            of: $(".module.activity .sortie_nodes"),
          },
        });
      }
      if (thisMap.clear && !thisMap.killsRequired) {
        $(".module.activity .map_hp").text(KC3Meta.term("BattleMapCleared"));
        $(".module.activity .map_gauge .curhp").css('width', '0%');
      } else {
        var requireFinisher = false;

        // If HP-based gauge
        if (typeof thisMap.maxhp != "undefined") {
          // Reduce current map HP with known gauge damage given
          mapHP = thisMap.curhp - gaugeDmg;
          // Normalize the gauge until flagship sinking flag
          mapHP = Math.max(mapHP, mainFsKill ? 0 : 1);

          var rate = [mapHP, thisMap.curhp].sort(function (a, b) {
            return b - a;
          }).map(function (x) {
            return (x / thisMap.maxhp) * 100;
          });

          console.debug("Map HP:", thisMap.curhp, thisMap.baseHp, rate[0], rate[1]);
          $(".module.activity .map_hp").text([
            thisMap.curhp,
            thisMap.curhp > 9999 ? "" : " ",
            "/",
            thisMap.maxhp > 9999 ? "" : " ",
            thisMap.maxhp
          ].join(""));
          $(".module.activity .map_gauge")
            .find('.nowhp').css("width", (rate[0]) + "%").end()
            .find('.curhp').css("width", (rate[1]) + "%").end();

          requireFinisher = thisMap.curhp > 0 && thisMap.curhp <= thisMap.baseHp;
          // If kill-based gauge
        } else {
          var totalKills = thisMap.killsRequired || KC3Meta.gauge(thisMapId, thisMap.gaugeNum);
          console.debug("Map " + thisMapId + " total kills:", totalKills);
          var
            killsLeft = totalKills - thisMap.kills + (!onBoss && !!noBoss),
            postBounty = killsLeft - (depleteOK && mainFsKill);
          if (totalKills) {
            $(".module.activity .map_hp")
              .text(killsLeft + " / " + totalKills + KC3Meta.term("BattleMapKills"));
            $(".module.activity .map_gauge")
              .find('.curhp').css("width", ((postBounty / totalKills) * 100) + "%").end()
              .find('.nowhp').css("width", ((killsLeft / totalKills) * 100) + "%").end();

            requireFinisher = killsLeft > 0 && killsLeft <= 1;
          } else {
            $(".module.activity .map_hp").text(KC3Meta.term("BattleMapNotClear"));
          }
        }

        if (requireFinisher) {
          (function () {
            var infoElm = $(".module.activity .map_info");
            infoElm.addClass("map_finisher");
            if (!ConfigManager.info_blink_gauge)
              infoElm.addClass("noBlink").removeClass("use-gpu");
            else
              infoElm.addClass("use-gpu").removeClass("noBlink");
            $(".module.activity .map_hp")
              .attr("title", $(".module.activity .map_hp").text())
              .text(KC3Meta.term("StrategyEvents1HP"))
              .lazyInitTooltip();
          })();
        }
      }
    } else {
      $(".module.activity .map_hp").removeAttr("title")
        .text(KC3Meta.term("BattleMapNoHpGauge"));
    }
  };

  Utils.prototype.setStyleVar = function(singleElement, name, value) {
    const jqElm = $(singleElement);
    if (jqElm.length > 0) {
      const styleAttr = jqElm.get(0).style;
      styleAttr.removeProperty(name);
      if (value != null) styleAttr.setProperty(name, value);
    }
  };

  Utils.prototype.updateEnemyHpBarStyles = function (hpBarSelector, hpPercent, maxWidth) {
    if (maxWidth === "var") {
      this.setStyleVar(hpBarSelector, "--hpPercent", isNaN(hpPercent) ? 1 : hpPercent <= 0 ? 0 : hpPercent);
    } else if (maxWidth === "auto") {
      $(hpBarSelector).css("width", isNaN(hpPercent) ? "100%" : hpPercent <= 0 ? "0%" : (hpPercent * 100) + "%");
    } else if (maxWidth > 0) {
      $(hpBarSelector).css("width", maxWidth * hpPercent);
    } else {
      $(hpBarSelector).css("width", "");
    }
    if (hpPercent === undefined || isNaN(hpPercent)) {
      $(hpBarSelector).css("background", "#999999");
    } else if (hpPercent <= 0.25) {
      $(hpBarSelector).css("background", "#FF0000");
    } else if (hpPercent <= 0.50) {
      $(hpBarSelector).css("background", "#FF9900");
    } else if (hpPercent <= 0.75) {
      $(hpBarSelector).css("background", "#FFFF00");
    } else {
      $(hpBarSelector).css("background", "#00FF00");
    }
    $(hpBarSelector).parent().toggleClass("sunk", hpPercent <= 0);
  };

  Utils.prototype.buildContactPlaneSpan = function (fcontactId, fcontact, econtactId, econtact) {
    var fContactIcon = null,
      eContactIcon = null,
      contactSpan = $("<span/>");
    if (fcontactId > 0) {
      var fcpMaster = KC3Master.slotitem(fcontactId);
      fContactIcon = $("<img />")
        .attr("src", KC3Meta.itemIcon(fcpMaster.api_type[3]))
        .attr("title", KC3Meta.gearName(fcpMaster.api_name))
        .attr("alt", fcontactId);
    }
    if (econtactId > 0) {
      var ecpMaster = KC3Master.slotitem(econtactId);
      eContactIcon = $("<img />")
        .attr("src", KC3Meta.itemIcon(ecpMaster.api_type[3]))
        .attr("title", KC3Meta.gearName(ecpMaster.api_name))
        .attr("alt", econtactId);
    }
    contactSpan
      .append(!!fContactIcon ? fContactIcon : fcontact)
      .append(KC3Meta.term("BattleContactVs"))
      .append(!!eContactIcon ? eContactIcon : econtact);
    return contactSpan;
  };

  Utils.prototype.prepareBattleLogsData = function () {
    // Don't pop up if a battle has not started yet
    if (!(KC3SortieManager.isOnSortie() || KC3SortieManager.isPvP())
      || KC3SortieManager.countNodes() < 1) { return false; }
    const node = KC3SortieManager.currentNode();
    if (node.type !== "battle"
      || !(node.battleDay || node.battleNight)) { return false; }
    const isPvP = node.isPvP;
    const sortie = {
      id: KC3SortieManager.isOnSavedSortie() && KC3SortieManager.onSortie || (isPvP ? "TBD" : "???"),
      diff: KC3SortieManager.map_difficulty,
      world: isPvP ? 0 : KC3SortieManager.map_world,
      mapnum: KC3SortieManager.map_num,
      fleetnum: KC3SortieManager.fleetSent,
      combined: PlayerManager.combinedFleet,
      fleet1: PlayerManager.fleets[0].sortieJson(),
      fleet2: PlayerManager.fleets[1].sortieJson(),
      fleet3: PlayerManager.fleets[2].sortieJson(),
      fleet4: PlayerManager.fleets[3].sortieJson(),
      support1: isPvP ? 0 : KC3SortieManager.getSupportingFleet(false),
      support2: isPvP ? 0 : KC3SortieManager.getSupportingFleet(true),
      lbas: isPvP ? [] : KC3SortieManager.getWorldLandBases(KC3SortieManager.map_world, KC3SortieManager.map_num),
      battles: [node.buildBattleDBData()]
    };
    return sortie;
  };

  // #endregion Sortie & Battle Display

  // #region External Windows

  Utils.prototype.openSimulatorWindow = function (hashData, isPopup) {
    try {
      const url = "https://kc3kai.github.io/kancolle-replay/simulator.html#" + JSON.stringify(hashData);
      const ref = window.open(url, "simulator", (!isPopup ? undefined : "width=640,height=480,resizeable,scrollbars"));
      if (ref && !ref.closed) {
        // Update hash with latest battle data even if window already opened
        // this might not work for all browser versions as a vulnerability to bypass CORS
        ref.location.replace(url);
        // Switch focus to the window if possible
        if (ref.focus) ref.focus();
      }
    } catch (e) {
      console.warn("Failed to open battle simulator", e);
    }
  };

  Utils.prototype.openBattleLogsWindow = function (data, isPopup) {
    try {
      const url = "https://kc3kai.github.io/kancolle-replay/battleText.html#" + JSON.stringify(data);
      const ref = window.open(url, "battle", (!isPopup ? undefined : "width=640,height=480,resizeable,scrollbars,popup"));
      if (ref && !ref.closed) {
        ref.location.replace(url);
        if (ref.focus) ref.focus();
      }
    } catch (e) {
      console.warn("Failed to open battle logs", e);
    }
  };

  // #endregion External Windows

  // #region UI Helpers

  /**
   * Show a short message in the panel.
   * @param {string} text - message text
   */
  Utils.prototype.notify = function ({ text, duration }) {
    const transitionMs = 250;
    const durationMs = 2000;
    $(".panel_notification").remove();

    const $notice = $("<div>")
      .addClass("panel_notification")
      .text(text)
      .css({
        position: "fixed",
        top: "8px",
        left: "50%",
        transform: "translate(-50%, -150%)",
        padding: "6px 12px",
        borderRadius: "4px",
        background: "#000",
        color: "#fff",
        fontSize: "14px",
        zIndex: 10000,
        transition: "transform " + transitionMs + "ms ease",
      })
      .appendTo("body");

    // Apply the start state before the transition to the visible state
    $notice.height();
    $notice.css({ transform: "translate(-50%, 0)" });

    setTimeout(() => {
      $notice.css({ transform: "translate(-50%, -150%)" });
      setTimeout(() => $notice.remove(), transitionMs);
    }, duration || durationMs);
  };

  Utils.prototype.copyToClipboard = function (text) {
    return new Promise((resolve, reject) => {
      const copyHandler = function (e) {
        e.preventDefault();
        if (e.clipboardData) {
          e.clipboardData.setData("text/plain", text);
          resolve(text, e);
        } else {
          reject(e, text);
        }
        return true;
      };
      document.addEventListener("copy", copyHandler);
      document.execCommand("copy");
      document.removeEventListener("copy", copyHandler);
    });
  };

  Utils.prototype.updateQuestActivityTab = function (isGoHome) {
    if (ConfigManager.info_quest_activity) {
      $(".activity_tabs .activity_tab").addClass("tab_count_5");
      $("#atab_quest").show();
      if (!!isGoHome && $("#atab_quest").hasClass("active")) {
        $("#atab_basic").trigger("click");
      }
    } else {
      $(".activity_tabs .activity_tab").removeClass("tab_count_5");
      $("#atab_quest").hide();
      if ($("#atab_quest").hasClass("active")) {
        $("#atab_basic").trigger("click");
      }
    }
  };

  Utils.prototype.updateHQEXPGained = function (ele, newDelta) {
    var
      maxHQ = Object.keys(KC3Meta._exp).map(function (a) { return parseInt(a); }).reduce(function (a, b) { return a > b ? a : b; }),
      hqDt = (PlayerManager.hq.level >= maxHQ ? 3 : ConfigManager.hqExpDetail),
      hqt = KC3Meta.term("HQExpAbbrev" + hqDt);
    return ele
      .attr("data-exp", hqt)
      .attr("data-exp-gain", (function (x) {
        if (newDelta !== undefined)
          return newDelta;
        else if ((ele.attr("data-exp-gain") || "").length > 0)
          return KC3SortieManager.hqExpGained;
        else
          return "";
      }()))
      .text(KC3Meta.formatNumber(PlayerManager.hq.exp[hqDt]));
  };

})();
