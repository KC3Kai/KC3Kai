(() => {
  "use strict";
  /* global KC3Strategy2, KC3Meta, KC3Master, KC3Calc, KC3GearManager */

  const Constants = KC3Strategy2.sortieLogConstants;

  const normalizeSettings = (saved) => {
    const source = saved || {};
    const settings = Object.assign({}, Constants.DEFAULT_SETTINGS, source);
    settings.regular = Object.assign({}, Constants.DEFAULT_SETTINGS.regular, source.regular);
    settings.event = Object.assign({}, Constants.DEFAULT_SETTINGS.event, source.event);
    return settings;
  };

  const normalizePage = (page, totalPages) => {
    const number = Math.trunc(Number(page));
    if (!Number.isFinite(number) || number < 1) {
      return 1;
    }
    const max = Math.max(1, Math.floor(Number(totalPages) || 1));
    return Math.min(number, max);
  };

  /**
   * Resolve the world/map/page selection from the route, falling back to the
   * saved settings and then to the first event world.
   */
  const applyRouteParams = (params, mode, settings, eventWorldList) => {
    const rawWorld = params.get("world");
    const rawMap = params.get("map");
    const page = normalizePage(params.get("p"), Number.MAX_SAFE_INTEGER);
    const map = rawMap === null || rawMap === "" ? 0 : Number(rawMap) || 0;
    if (mode === "events") {
      const routeWorld = rawWorld === null || rawWorld === "" ? 0 : Number(rawWorld) || 0;
      if (routeWorld > 0) {
        return {
          world: routeWorld,
          map,
          page,
        };
      }
      const savedWorld = settings.event.world || 0;
      return {
        world: savedWorld > 0 ? savedWorld : (eventWorldList[0] || {}).id || 0,
        map,
        page,
      };
    }
    if (rawWorld === null || rawWorld === "") {
      return {
        world: settings.regular.world || 0,
        map: settings.regular.map || 0,
        page,
      };
    }
    return {
      world: Number(rawWorld) || 0,
      map,
      page,
    };
  };

  /**
   * Event worlds for the selector: `eventWorldTerm()` plus event worlds found
   * only in the saved maps, newest first. Missing worlds carry `missing: true`
   * and a display-ready label.
   */
  const eventWorlds = (savedMaps) => {
    const entries = [];
    const seen = new Set();
    (KC3Meta.eventWorldTerm() || []).forEach((world) => {
      if (seen.has(world.id)) {
        return;
      }
      seen.add(world.id);
      const entry = {
        id: world.id,
        label: world.label,
      };
      if (world.tooltip) {
        entry.tooltip = world.tooltip;
      }
      entries.push(entry);
    });
    Object.keys(savedMaps || {}).forEach((key) => {
      const world = Number(String(key).slice(1, -1));
      if (!KC3Meta.isEventWorld(world) || seen.has(world)) {
        return;
      }
      seen.add(world);
      entries.push({
        id: world,
        label: KC3Meta.worldToDesc(world),
        missing: true,
      });
    });
    return entries.sort((left, right) => right.id - left.id);
  };

  /**
   * Sortie list filter, copied from the classic `sortieFilter`.
   */
  const filterSortie = (sortie, settings, mode) => {
    if (mode === "events") {
      if (settings.clearMode === "pre") {
        if (!sortie.eventmap || sortie.eventmap.api_cleared !== 0) {
          return false;
        }
      } else if (settings.clearMode === "post") {
        if (!sortie.eventmap || sortie.eventmap.api_cleared !== 1) {
          return false;
        }
      }
    }
    if (!settings.bossArrival) {
      return true;
    }
    return Array.isArray(sortie.nodes) && sortie.nodes.some(
      (node) => node.eventId === 5
        || (node.eventId === 8 && sortie.world === 1 && sortie.mapnum === 6)
    );
  };

  /** Pack saved equipment ids into compact icon slots, ex slot included. */
  const equipSlots = (equipIds) => (equipIds || []).reduce((slots, gearId) => {
    if (gearId > 0) {
      slots.push({
        slot: slots.length + 1,
        gearId,
      });
    }
    return slots;
  }, []);

  /** First recorded boss state key for this sortie, in classic priority order. */
  const bossStateKey = (mapStat, sortieId) => {
    if (!mapStat || !mapStat.onBoss) {
      return null;
    }
    return Object.keys(Constants.BOSS_STATES).find((key) =>
      (mapStat.onBoss[key] || []).includes(sortieId)) || null;
  };

  /** Sum ledger consumption rows; null when everything is zero. */
  const buildConsumption = (rows) => {
    const consumption = (rows || []).reduce(
      (totals, row) => totals.map((value, index) => value + ((row.data || [])[index] || 0)),
      [
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
      ]
    );
    return consumption.some((value) => !!value) ? consumption : null;
  };

  /** Ledger tooltip HTML, same order and icons as the classic room. */
  const ledgerMessage = (consumption) => consumption.map((value, index) => {
    if (index >= 4 && !value) {
      return "";
    }
    return `<div><img src="/assets/img/client/${Constants.LEDGER_ICONS[index]}" width="13" height="13" style="margin:-3px 2px 0 0">${value}</div>`;
  }).join(" ");

  /**
   * Add the map gauge info used by the replay data, copied from the classic
   * `updateMapHpInfo`.
   */
  const updateMapHpInfo = (sortieData, maps) => {
    const mapId = [
      "m",
      sortieData.world,
      sortieData.mapnum,
    ].join("");
    const mapData = (maps || {})[mapId] || {};
    if (sortieData.mapinfo) {
      const maxKills = sortieData.mapinfo.api_required_defeat_count
        || mapData.killsRequired
        || KC3Meta.gauge(mapId.substr(1), mapData.gaugeNum);
      // Keep defeat_count undefined after map cleared to hide replayer gauge
      if (!sortieData.mapinfo.api_cleared || sortieData.mapinfo.api_required_defeat_count) {
        sortieData.defeat_count = sortieData.mapinfo.api_defeat_count || 0;
        sortieData.required_defeat_count = maxKills;
        // pass to replayer for the 2nd/3rd gauge of world 7
        sortieData.gauge_num = sortieData.mapinfo.api_gauge_num || 1;
        // tp gauge type of map 5-6
        sortieData.gauge_type = sortieData.mapinfo.api_gauge_type || 1;
      }
    } else if (sortieData.eventmap && sortieData.eventmap.api_gauge_type !== undefined) {
      sortieData.now_maphp = sortieData.eventmap.api_now_maphp;
      sortieData.max_maphp = sortieData.eventmap.api_max_maphp;
    } else if (mapData.stat && mapData.stat.onBoss && mapData.stat.onBoss.hpdat) {
      const hpObj = mapData.stat.onBoss.hpdat;
      let bossHpArr = hpObj[sortieData.id];
      if (Array.isArray(bossHpArr)) {
        // Get boss HP on previous sortie
        const hpKeys = Object.keys(hpObj);
        const sortieKeyIndex = hpKeys.indexOf(String(sortieData.id));
        if (sortieKeyIndex > 0) {
          const prevBossHpArr = hpObj[hpKeys[sortieKeyIndex - 1]];
          // Do not use previous HP if max changed
          if (bossHpArr[1] !== prevBossHpArr[1]) {
            bossHpArr = [
              bossHpArr[1],
              bossHpArr[1],
            ];
          } else {
            bossHpArr = prevBossHpArr;
          }
        }
      }
      if (Array.isArray(bossHpArr)) {
        sortieData.now_maphp = bossHpArr[0];
        sortieData.max_maphp = bossHpArr[1];
      }
    }
    return sortieData;
  };

  /** Classify a saved battle row like the classic node builder. */
  const battleType = (battle) => {
    if (typeof battle.data.api_dock_id !== "undefined"
      || typeof battle.data.api_deck_id !== "undefined") {
      let type = Constants.BATTLE.BASIC;
      if ((battle.data.api_name || "").indexOf("ld_airbattle") >= 0) {
        type += Constants.BATTLE.AERIAL;
      }
      if (typeof battle.data.api_deck_id !== "undefined"
        && battle.data.api_day_flag !== undefined) {
        type += Constants.BATTLE.NIGHT2DAY;
      }
      return type;
    }
    if (battle.yasen && typeof battle.yasen.api_deck_id !== "undefined") {
      return Constants.BATTLE.NIGHT;
    }
    return Constants.BATTLE.INVALID;
  };

  /**
   * Land base air raid info for the edge markers and tooltip, copied from the
   * classic `parseAirRaidFunc`.
   */
  const airRaidInfo = (airRaid, heavyAirRaid) => {
    if (!airRaid) {
      return { airRaidLostKind: 0 };
    }
    let damageArray = Object.getSafePath(airRaid, "api_air_base_attack.api_stage3.api_fdam") || [];
    // FIXME handle all waves from heavy air raids, here simple sum all damages again
    if (heavyAirRaid) {
      damageArray = [];
      heavyAirRaid.api_destruction_battle.forEach((wave) => {
        damageArray.push(...(Object.getSafePath(wave, "api_air_base_attack.api_stage3.api_fdam") || []));
      });
    }
    const baseTotalDamage = damageArray.reduce(
      (sum, value) => sum + Math.max(0, Math.floor(value)),
      0
    );
    const planePhase = Object.getSafePath(airRaid, "api_air_base_attack.api_stage1") || {};
    const airState = planePhase.api_disp_seiku === undefined ? 99 : planePhase.api_disp_seiku;
    let airStateText = KC3Meta.airbattle(airState)[2] || KC3Meta.airbattle(airState)[0];
    if (heavyAirRaid) {
      airStateText = `[${heavyAirRaid.api_destruction_battle.map(() =>
        KC3Meta.airbattle(airState)[2] || "?").join(",")}]`;
    }
    const enemyPlaneLost = planePhase.api_e_count > 0
      ? Math.qckInt("round", planePhase.api_e_lostcount / planePhase.api_e_count * 100, 1)
      : 0;
    const bomberPhase = Object.getSafePath(airRaid, "api_air_base_attack.api_stage3") || {};
    const defenderSquads = Object.getSafePath(airRaid, "api_air_base_attack.api_map_squadron_plane");
    const topAbSquadSlots = [
      0,
      0,
      0,
      0,
    ];
    // Fill up Anti-bombing squadron slots with LBF/LBI master ID, highest AB stat as priority
    if (defenderSquads) {
      for (const idx in topAbSquadSlots) {
        for (const base in defenderSquads) {
          const basePlane = defenderSquads[base][idx] || {};
          const basePlaneId = basePlane.api_mst_id;
          if (basePlaneId > 0 && basePlane.api_count > 0
            && KC3GearManager.interceptorsType2Ids.includes(
              KC3Master.slotitem(basePlaneId).api_type[2]
            )) {
            const topPlaneId = topAbSquadSlots[idx];
            if (topPlaneId === 0
              || KC3Master.slotitem(basePlaneId).api_houm
                > KC3Master.slotitem(topPlaneId).api_houm) {
              topAbSquadSlots[idx] = basePlaneId;
            }
          }
        }
      }
    }
    const topAbSquadsName = topAbSquadSlots.map((id) =>
      id > 0 ? KC3Meta.gearName(KC3Master.slotitem(id).api_name) : KC3Meta.term("None"));
    const eships = airRaid.api_ship_ke || [];
    const airpow = KC3Calc.enemyFighterPower(eships, airRaid.api_eSlot, undefined, true);
    const airpowIntervals = KC3Calc.fighterPowerIntervals(airpow[0]);
    if (Object.notEmpty(airpow[4])) {
      // add a question mark if there is inferring exception
      airpowIntervals[0] = `${airpowIntervals[0]}?`;
    }
    let lostKindId = airRaid.api_lost_kind || 0;
    if (heavyAirRaid) {
      const lostKinds = heavyAirRaid.api_destruction_battle.map((wave) => wave.api_lost_kind);
      lostKindId = lostKinds.includes(2) || (lostKinds.includes(1) && lostKinds.includes(3))
        ? 2
        : lostKinds.includes(1)
          ? 1
          : lostKinds.includes(3)
            ? 3
            : lostKinds.includes(4)
              ? 4
              : 0;
    }
    return {
      airRaidLostKind: lostKindId,
      baseTotalDamage,
      resourceLossAmount: Math.round(baseTotalDamage * 0.9 + 0.1),
      eships,
      eFighterPowers: airpowIntervals,
      airState: airStateText,
      isTorpedoBombingFound: (bomberPhase.api_frai_flag || []).includes(1),
      isDiveBombingFound: (bomberPhase.api_fbak_flag || []).includes(1),
      shotdownPercent: enemyPlaneLost,
      topAntiBomberSquadSlots: topAbSquadSlots,
      topAntiBomberSquadNames: topAbSquadsName,
      heavyDefenseRequest: heavyAirRaid ? heavyAirRaid.api_scc : undefined,
    };
  };

  /** Air raid tooltip text used by the edge and node markers. */
  const airRaidTitle = (airRaid) => {
    let title = "";
    if (airRaid.heavyDefenseRequest !== undefined) {
      title += KC3Meta.term("BattleHistoryHeavyAirRaidTip")
        .format(airRaid.heavyDefenseRequest, JSON.stringify(airRaid.eships)) + "\n";
    }
    title += KC3Meta.term("BattleHistoryAirRaidTip").format(
      airRaid.baseTotalDamage,
      KC3Meta.airraiddamage(airRaid.airRaidLostKind),
      airRaid.resourceLossAmount,
      airRaid.airState,
      `${airRaid.shotdownPercent}%`,
      KC3Meta.term(airRaid.isTorpedoBombingFound ? "BattleContactYes" : "BattleContactNo"),
      KC3Meta.term(airRaid.isDiveBombingFound ? "BattleContactYes" : "BattleContactNo"),
      airRaid.topAntiBomberSquadNames[0],
      airRaid.topAntiBomberSquadNames[1],
      airRaid.topAntiBomberSquadNames[2],
      airRaid.topAntiBomberSquadNames[3],
      KC3Meta.term("InferredFighterPower").format(airRaid.eFighterPowers)
    );
    return title;
  };

  const escapeHtml = (value) => String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

  /**
   * Build the map preview tooltip HTML for normal maps: minimap, LBAS range
   * map, and the eLoS route branches. Copied from the classic map box preview.
   */
  const mapPreviewHtml = (world, map, maps) => {
    const mapId = [world, map].join("");
    const mapInfo = KC3Master.mapInfo(world, map) || {};
    const title = [
      `"${mapInfo.api_name || ""}"`,
      KC3Meta.term("BattleHistoryMinimapPreview")
        .replace("{0}", world)
        .replace("{1}", map),
    ].join(" ");
    let html = `<div style="width:100%;text-align:center;font-weight:bold;">${escapeHtml(title)}</div>`;
    // Minimap images generated with tsunkit, eg: https://tsunkit.net/api/assets/images/maps/5-5?cleared=true&bigLetters=true&scale=0.25
    html += `<div style="width:300px;height:180px;"><img src="/assets/img/client/minimaps/m${mapId}.png" width="300" height="180" alt="${escapeHtml(KC3Meta.term("MinimapImageFailure"))}"></div>`;
    // Add LBAS range map if any, image generator: https://tsunkit.net/api/assets/images/maps/7-4?cleared=true&lbas=0&scale=0.25
    const mapData = (maps || {})["m" + mapId] || {};
    if (mapData.airBase > 0) {
      html += `<div style="width:300px;height:180px;"><img src="/assets/img/client/minimaps/ab${mapId}.png" width="300" height="180" alt="${escapeHtml(KC3Meta.term("LbasRangeImageFailure"))}"></div>`;
    }
    const branches = KC3Meta.eLosNodeFactorBranches(mapId) || {};
    const branchKeys = Object.keys(branches);
    if (branchKeys.length > 0) {
      html += `<div style="font-weight:bold;">${escapeHtml(KC3Meta.term("BattleHistoryElosBranchesTitle"))}</div>`;
      html += `<div style="margin:5px;display:grid;grid-template-columns:auto auto auto auto auto;column-gap:16px;">`;
      branchKeys.forEach((nodeKey) => {
        const nodeInfo = branches[nodeKey];
        const nodeName = nodeInfo.node || nodeKey;
        const lower = nodeInfo.lower || [];
        const upper = nodeInfo.upper || [];
        html += `<div>${escapeHtml("◉" + nodeName)}</div>`;
        html += `<div>${escapeHtml("×" + (nodeInfo.factor || "?"))}</div>`;
        html += `<div>${escapeHtml(`< ${lower[0] || "??"} ➡ ${lower[1] || "?"}`)}</div>`;
        html += `<div>${escapeHtml(`≥ ${upper[0] || "??"} ➡ ${upper[1] || "?"}`)}</div>`;
        html += `<div style="color:orangered;">${escapeHtml(nodeInfo.note || "")}</div>`;
      });
      html += `</div>`;
    }
    return `<div style="font-size:11px;white-space:nowrap;">${html}</div>`;
  };

  KC3Strategy2.sortieLogUtils = {
    normalizeSettings,
    normalizePage,
    applyRouteParams,
    eventWorlds,
    filterSortie,
    equipSlots,
    bossStateKey,
    buildConsumption,
    ledgerMessage,
    updateMapHpInfo,
    mapPreviewHtml,
    battleType,
    airRaidInfo,
    airRaidTitle,
  };
})();
