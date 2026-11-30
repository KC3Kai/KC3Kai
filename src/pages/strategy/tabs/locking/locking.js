(function(){
    "use strict";

    class KC3LockingDefinition extends KC3ShipListGrid {
        constructor() {
            super("locking");
        }

        /* INIT
        Prepares initial static data needed.
        ---------------------------------*/
        init() {
            this.defineSorters();
            //this.showListRowCallback = this.showShipLockingRow;
            this.showListRowCallback = (ship, shipRow) => KC3QueueManager.deferTooltip(
                () => this.showShipLockingRow(ship, shipRow), 5, this.limiter);
            // Amount of locking tags depends on MO/EO settings of each event,
            // order and colors of tag texture see: main.js#BannerPlate.prototype._getTexture,
            // texture sample: http://203.104.209.71/kcs2/img/common/common_event.png
            // and please update `lockingTagConfigs` and `lockingTagColors` by themes in `fud_quarterly.json` file.
            // NOTE: texture ID and our color ID is 0-based index, but API property `sally` is 1-based.
            // SIDENOTE1: tag conds checking can be found in EventSortieCondition.prototype._check
            // SIDENOTE2: relationships between map gauge, boss edges and bgm ids can be found in BattleScene.TaskInit.prototype._showHpGauge /.prototype._playBGM
            const configs = KC3Meta.eventLockingTagConfigs();
            ConfigManager.load();
            this.lockLimit = ConfigManager.sr_locktag_max || configs.maxTagAmount || 2;
            this.moLocks = ConfigManager.sr_locktag_mo || configs.moTagIds || [];
            this.eoLocks = ConfigManager.sr_locktag_eo || configs.eoTagIds || [];
            this.heartLockMode = 2;
            this.showShipLevel = true;
            this.scrollFixed = !!ConfigManager.sr_locking_fscroll;
            this.currentTab = "all";
            this.isAutoWidthName = true;
            this.equipMode = 0;
            this.showEquipIcons = true;
            /**
             * Layout of the filter cards. One entry per card, each with one or
             * more columns of filter ids.
             * @type {Array<{group: string, columns: Array<Array<string>>}>}
             */
            this.filterLayout = [
                {
                    group: "status",
                    columns: [
                        [
                            "heartlock",
                            "marriage",
                            "sparkle",
                            "fleet",
                            "range",
                            "speed",
                        ],
                        [
                            "remodel",
                            "modernization",
                            "hp_mod",
                            "asw_mod",
                            "hp_4n",
                            "opatk",
                        ],
                    ],
                },
                {
                    group: "equipment",
                    columns: [
                        [
                            "equipicons",
                            "equip",
                            "daihatsu",
                            "spgear",
                            "exslot",
                            "exspgear",
                        ],
                    ],
                },
                {
                    group: "display",
                    columns: [
                        [
                            "taglocked",
                            "lock",
                        ],
                    ],
                },
            ];
        }

        /* LEAVE
        Releases row observers and queued tooltip work.
        ---------------------------------*/
        leave() {
            if (this.limiter) {
                KC3QueueManager.cancelTooltips(this.limiter);
                this.limiter = undefined;
            }
            KC3ShipListGrid.resetRowTooltips(this.shipListDiv);
        }

        /* RELOAD
        Loads latest player or game data if needed.
        ---------------------------------*/
        reload() {
            PlayerManager.loadFleets();
            KC3ShipManager.load();
            KC3GearManager.load();
            this.exslotGearsByType = {
                secGun: KC3Master.equip_exslot_ship(0, "type2", [4]),
                radar: KC3Master.equip_exslot_ship(0, "type3", [11]),
                depthCharge: KC3Master.equip_exslot_ship(0, "type2", [15]),
                landingCraft: KC3Master.equip_exslot_ship(0, "type2", [24, 46]),
            };
            this.loadShipLockPlan();
            this.prepareShipList(true, this.mapShipLockingStatus);
        }

        /* EXECUTE
        Places data onto the interface from scratch.
        ---------------------------------*/
        execute() {
            this.tab = $(".tab_locking");
            this.limiter = KC3QueueManager.newTooltipLimiter(10);
            this.addLockBoxes();
            this.loadLockModeColors();
            $(".map_area, .ships_area", $(".lock_modes")).empty();
            this.fillLockBoxes();
            this.setDroppable();
            this.switchToLockTab(this.currentTab);
            let startTime = Date.now();
            $(".selectTab", this.tab).on("click", (e) => {
                const newTab = $(e.currentTarget).data("tab");
                if (!!newTab && newTab !== this.currentTab) {
                    this.switchToLockTab(newTab);
                }
            });
            $(".clearAllPlans", this.tab).on("click", this.clearAllPlannedLocks.bind(this));
            $(".resetFilters", this.tab).on("click", () => this.resetAllFilters());
            $(".toggleShipLevel", this.tab).on("click", (e) => {
                this.showShipLevel = !this.showShipLevel;
                $(".ships_area .lship .level", this.tab).toggle(this.showShipLevel);
            });
            $(".ships_area .lship .level", this.tab).toggle(this.showShipLevel);
            $(".toggleFixedScroll", this.tab).on("click", (e) => {
                this.scrollFixed = !this.scrollFixed;
                ConfigManager.load();
                ConfigManager.sr_locking_fscroll = this.scrollFixed;
                ConfigManager.save();
                $(".vscroll", this.tab).toggleClass("scroll_fix", this.scrollFixed);
                if (this.scrollFixed) this.adjustHeight();
            });
            $(".vscroll", this.tab).toggleClass("scroll_fix", this.scrollFixed);

            this.shipListDiv = $(".ship_list", this.tab);
            this.shipListDiv.on("preShow", () => {
                $(".filters input").each((_, elem) => { elem.disabled = true; });
                startTime = Date.now();
            });
            this.shipListDiv.on("postShow", ()=> {
                $(".filters input").each((_, elem) => { elem.disabled = false; });
                this.filterPanel.applyInputFilters();
                this.adjustHeight();
                // Defer another adjustment because at this timing new version chrome still hide dom (fail to get element's size and offset)
                // `postShow` event no longer effective, schedule to row callbacks limiter queue instead
                KC3QueueManager.deferTooltip(() => {
                    // the tab can be left before this runs, then its DOM is gone
                    if (!this.tab || !this.tab[0] || !this.tab[0].isConnected) {
                        return;
                    }
                    this.switchToLockTab(this.currentTab);
                    this.adjustHeight();
                }, 5, this.limiter);
            });
            this.shipRowTemplateDiv = $(".factory .ship_item", this.tab);
            this.loadFilterSettings();
            this.filterPanel = new KC3ShipFilterPanel(this, {
                root: this.tab,
                layout: this.filterLayout,
                savedFilters: this.filterSettings,
                exslotGears: this.exslotGearsByType,
                getEquipMode: () => this.equipMode,
                getViewValue: (name) => {
                    if (name === "equip") {
                        return this.equipMode ? "yes" : "no";
                    }
                    if (name === "equipicons") {
                        return this.showEquipIcons ? "yes" : "no";
                    }
                    if (name === "lock") {
                        return [
                            "none",
                            "yes",
                            "no",
                        ][this.heartLockMode];
                    }
                    return "";
                },
                setViewValue: (name, value) => {
                    if (name === "equip") {
                        this.equipMode = value === "yes" ? 1 : 0;
                    } else if (name === "equipicons") {
                        this.showEquipIcons = value === "yes";
                    } else if (name === "lock") {
                        this.heartLockMode = [
                            "none",
                            "yes",
                            "no",
                        ].indexOf(value);
                    }
                },
                onFilterChange: () => {
                    this.saveFilterSettings();
                    this.showListGrid();
                },
                onInputFilter: () => this.saveFilterSettings(),
                onStypeOrderChange: () => this.saveFilterSettings(),
                onResetRow: (name) => {
                    if (name === "equip") this.equipMode = 0;
                    if (name === "equipicons") this.showEquipIcons = true;
                    if (name === "lock") this.heartLockMode = 2;
                },
                onFold: () => this.adjustHeight(),
                getShipList: () => this.shipList,
            });
            this.filterPanel.init();
            this.showListGrid();
            $(".ship_header .ship_stat img").each((_, img) => {
                $(img).attr("src", KC3Meta.statIcon($(img).parent().data("type")));
            });
            this.shipListHeaderDiv = $(".ship_header .ship_field.hover", this.tab);
            this.registerShipListHeaderEvent(this.shipListHeaderDiv);
            this.shipListHeaderDiv.on("click", (e) => {
                $(".ship_header .ship_field.hover.sorted").removeClass("sorted");
                $(e.currentTarget).addClass("sorted");
            });
            this.shipListDiv.on("click", ".ship_item .ship_sally", (e) => {
                const ship = this.getShipById($(e.currentTarget)
                    .closest(".ship_item").data("ship_id"));
                if (ship.sally === 0) {
                    this.switchPlannedLock(ship);
                }
            });
        }

        addLockBoxes() {
            const lockModesDiv = $(".lock_modes", this.tab);
            let currentTab = $('<div class="tabs"></div>').appendTo(lockModesDiv);
            for (let i = 0; i < this.lockLimit; i++) {
                const lockBox = $(".factory .lock_mode", this.tab).clone();
                lockBox.addClass("lock_mode_" + (i + 1));
                $(".drop_area", lockBox).attr("data-boxId", i).attr("title", "#{0}: {1}"
                    .format(i + 1, KC3Meta.term("EventLockingTagName{0}".format(i + 1)))
                ).lazyInitTooltip();
                lockBox.appendTo(currentTab);
                if (this.moLocks.includes(i) || !this.eoLocks.length) {
                    lockBox.addClass("lock_mo");
                }
                if (this.eoLocks.includes(i) || !this.moLocks.length) {
                    lockBox.addClass("lock_eo");
                }
            }
            this.currentTab = "all";
            // No tabbed boxes needed, hide all control buttons
            if (!this.moLocks.length || !this.eoLocks.length) {
                this.currentTab = "all";
                $(".selectTab.tab_all", this.tab).hide();
                $(".selectTab.tab_mo", this.tab).hide();
                $(".selectTab.tab_eo", this.tab).hide();
            }
        }

        switchToLockTab(newTab) {
            this.currentTab = newTab;
            $(".selectTab", this.tab).addClass("bscolor3");
            $(".selectTab.tab_" + this.currentTab, this.tab).removeClass("bscolor3").addClass("bscolor1");
            if (this.currentTab === "all") {
                $('.lock_mode', this.tab).show();
            } else {
                const lockTypeClass = 'lock_' + this.currentTab;
                $('.lock_mode', this.tab).hide();
                $(`.lock_mode.${lockTypeClass}`, this.tab).show();
            }
            this.loadLockModeColors();
            this.adjustHeight();
        }

        clearAllPlannedLocks() {
            if (!confirm(KC3Meta.term("LockingPlannerClearLocksConfirm"))) {
                return;
            }
            localStorage.removeItem("lock_plan");
            $(".ships_area .plannedlock", this.tab).remove();
            this.shipList.forEach(ship => {
                $(".ship_sally", ship.row).removeClass("lock_mode_" + (ship.lockPlan + 1));
                delete ship.lockPlan;
            });
            $(".ship_sally", this.shipListDiv).removeClass("lock_plan");
            this.resetShipLockPlan();
            this.adjustHeight();
        }

        setStyleVar(name, value) {
            // set vars to parent element `planner_area` for sharing with children
            const plannerNativeStyle = $(".planner_area", this.tab).get(0).style;
            plannerNativeStyle.removeProperty(name);
            plannerNativeStyle.setProperty(name, value);
        }

        loadLockModeColors() {
            const tagColors = KC3Meta.eventLockingTagColors(ConfigManager.sr_theme);
            tagColors.forEach((color, i) => {
                this.setStyleVar(`--lockColor${i + 1}`, color);
            });
            // try to auto adjust lock mode box width and margin
            const lockTypeClass = 'lock_' + this.currentTab;
            const tabLockCount = this.currentTab === "all"
                ? this.lockLimit
                : $(".tab_locking .lock_modes .tabs" + ` .${lockTypeClass}`).length;
        }

        adjustHeight() {
            this.setStyleVar("--shipListOffsetTop",
                $(".ship_list", this.tab).offset().top + "px");
            // sticky positions measured from the viewport:
            // header sticks below the top menu, list header and filters stick below the header
            const menuHeight = $("body").hasClass("menu_top") ? ($("#menu").outerHeight() || 0) : 0;
            const headerHeight = $(".planner_header", this.tab).outerHeight() || 0;
            const bodyBottom = $(".planner_body", this.tab).offset().top
                + $(".planner_body", this.tab).outerHeight();
            this.setStyleVar("--plannerStickyTop", menuHeight + "px");
            this.setStyleVar("--plannerBodyTop", (menuHeight + headerHeight) + "px");
            // space below the body (page margins): the sticky panel must not poke into it
            // when the page is scrolled to the bottom, or its top would hide under the header
            this.setStyleVar("--plannerBottomSlack",
                Math.max(0, $(document).height() - bodyBottom) + "px");
            this.updateLockCount();
        }

        mapShipLockingStatus(shipObj) {
            const mappedObj = this.defaultShipDataMapping(shipObj);
            const shipMaster = shipObj.master();
            // Only ev and ls are used here. nakedStats() would compute 10 stats.
            const shipNakedEv = shipObj.ev[0] - shipObj.equipmentTotalStats("houk");
            const shipNakedLs = shipObj.nakedLoS();
            const hp = [
                shipObj.hp[1],
                shipObj.maxHp(true),
                shipMaster.api_taik[0],
                shipObj.maxHp(false),
            ];
            const as = [
                shipObj.nakedAsw(),
                shipObj.maxAswMod(),
                shipObj.nakedAsw() - shipObj.mod[6],
                shipObj.as[0],
            ];
            Object.assign(mappedObj, {
                hp: hp,
                as: as,
                sally: shipObj.sally,
                // [master maxed, master init + modded, current with equipment stats]
                fp: [shipMaster.api_houg[1], shipMaster.api_houg[0] + shipObj.mod[0], shipObj.fp[0] ],
                tp: [shipMaster.api_raig[1], shipMaster.api_raig[0] + shipObj.mod[1], shipObj.tp[0] ],
                yasen:[shipMaster.api_houg[1] + shipMaster.api_raig[1],
                    shipMaster.api_houg[0] + shipObj.mod[0] + shipMaster.api_raig[0] + shipObj.mod[1],
                    shipObj.fp[0] + shipObj.tp[0]
                ],
                aa: [shipMaster.api_tyku[1], shipMaster.api_tyku[0] + shipObj.mod[2], shipObj.aa[0] ],
                ar: [shipMaster.api_souk[1], shipMaster.api_souk[0] + shipObj.mod[3], shipObj.ar[0] ],
                // [maxed with leveling, naked current, current with equipment stats]
                ev: [shipObj.ev[1], shipNakedEv, shipObj.ev[0] ],
                ls: [shipObj.ls[1], shipNakedLs, shipObj.ls[0] ],
                // [maxed modded, current + modded, dupe, master init]
                lk: [shipObj.lk[1], shipObj.lk[0], shipObj.lk[0], shipMaster.api_luck[0]],

                slotCount: shipObj.slotnum,
                slotMaxSize: shipObj.slotsMax || shipMaster.api_maxeq,
                mstSlots: shipMaster.api_maxeq,
                carry: shipObj.carrySlots(),
                exSlot: shipObj.ex_item,
                sp: shipObj.speed,
                isp: shipMaster.api_soku,
                range: shipObj.range,
                irange: shipMaster.api_leng,

                isMarried: shipObj.level >= 100,
                remodel: RemodelDb.isFinalForm(shipObj.masterId),
                canOTorp: shipObj.canDoOpeningTorpedo(),
                canOAsw: shipObj.canDoOASW(),
                canEquipDaihatsu: shipObj.canEquipDaihatsu(),
                canEquipTank: shipObj.canEquipTank(),
                canEquipFCF: shipObj.canEquipFCF(),
                canEquipSPF: shipObj.canEquip(45),
                canEquipSPB: shipObj.canEquip(11),
                canEquipLFB: shipObj.canEquip(41),
                canEquipBulge: shipObj.canEquip(27, 268) || shipObj.canEquip(28),
                canEquipMinisub: shipObj.canEquip(22),
                canExslotEquipSecGun: shipObj.exslotCanEquip(this.exslotGearsByType.secGun),
                canExslotEquipRadar: shipObj.exslotCanEquip(this.exslotGearsByType.radar),
                canExslotEquipDcharge: shipObj.exslotCanEquip(this.exslotGearsByType.depthCharge),
                canExslotEquipLanding: shipObj.exslotCanEquip(this.exslotGearsByType.landingCraft),
                canExslotEquipEtsFcf: shipObj.exslotCanEquip([413]),
                canExslotEquipBoiler: shipObj.exslotCanEquip([34, 87]),
                canExslotEquipSpec: KC3Master.equip_exslot_ship(shipObj.masterId)
                    .filter(id => KC3Master.equip_on(id).exslotIncludes.includes(shipObj.masterId)).length > 0,
            });

            mappedObj.statmax = (
                mappedObj.fp[0] === mappedObj.fp[1]
                && mappedObj.tp[0] === mappedObj.tp[1]
                && mappedObj.aa[0] === mappedObj.aa[1]
                && mappedObj.ar[0] === mappedObj.ar[1]
            ) ? 1 : 0;
            mappedObj.statspmod = (
                shipObj.slotsMax
                || hp[0] > hp[3]
                || shipObj.lk[0] > shipMaster.api_luck[0]
                || as[0] > as[2]
            ) ? 1 : 0;

            this.lockPlans.forEach((tagPlan, tagId) => {
                if (tagPlan.indexOf(mappedObj.id) !== -1)
                    mappedObj.lockPlan = tagId;
            });

            return mappedObj;
        }

        fillLockBoxes() {
            const compareShips = (a, b) => a.sortId - b.sortId || b.level - a.level || a.id - b.id;
            this.shipList.sort(compareShips);
            this.shipList.forEach(ship => {
                if (ship.sally !== 0) {
                    this.addShipToBox(ship.sally - 1, ship);
                }
            });
            this.lockPlans = this.lockPlans.map((ids, tag) => {
                if (!ids.length) {
                    return [];
                }
                const ships = this.shipList.filter(ship => ids.includes(ship.id) && ship.sally === 0);
                ships.sort(compareShips);
                ships.forEach(ship => this.addShipToBox(tag, ship));
                return ships.map(ship => ship.id);
            });
            this.updateLockCount();
        }

        defineSorters() {
            this.defaultSorterDefinitions();
            const define = this.defineSimpleSorter.bind(this);
            define("sally", "LockingTag",   ship =>
                -ship.sally || -((ship.lockPlan === undefined ? -1 : ship.lockPlan) + 1) || ship.id);
            define("hp",    "MaxHp",        ship => -ship.hp[0]);
            define("fp",    "FirePower",    ship => -ship.fp[1 + this.equipMode]);
            define("tp",    "Torpedo",      ship => -ship.tp[1 + this.equipMode]);
            define("aa",    "AntiAir",      ship => -ship.aa[1 + this.equipMode]);
            define("ar",    "Armor",        ship => -ship.ar[1 + this.equipMode]);
            define("as",    "AntiSubmarine",ship => -[ship.as[0], ship.as[3]][this.equipMode]);
            define("ev",    "Evasion",      ship => -ship.ev[1 + this.equipMode]);
            define("ls",    "LineOfSight",  ship => -ship.ls[1 + this.equipMode]);
            define("lk",    "Luck",         ship => -ship.lk[1]);
            define("yasen", "Yasen",        ship => -ship.yasen[1 + this.equipMode]);
            define("ac",    "ShipCarry",    ship => -ship.carry);
        }

        showShipLockingRow(ship, shipRow) {
            shipRow.data("ship_id", ship.id);
            ship.row = shipRow;

            if(ship.sally !== 0){
                $(".ship_field.ship_sally", shipRow).text(ship.sally)
                    .addClass("lock_mode_" + ship.sally);
            } else {
                const icon = $(".ship_icon", shipRow);
                shipRow.draggable({
                    helper: () => icon.clone().addClass("ship_icon_dragged").appendTo(".planner_area"),
                    revert: "invalid",
                    containment: $(".planner_area"),
                    cursor: "move",
                    cursorAt: { left: 18, top: 18 }
                });

                if(ship.lockPlan !== undefined){
                    $(".ship_field.ship_sally", shipRow)
                        .text("")
                        .addClass("lock_mode_" + (ship.lockPlan + 1))
                        .addClass("lock_plan");
                }
            }

            ["hp","fp","tp","aa","ar","as","ev","ls","lk","yasen"].forEach(stat => {
                const statVal = ship[stat];
                const el = $(`.ship_stat.ship_${stat}`, shipRow);

                if (stat === "hp") {
                    $(".stat_value", el).text(statVal[0]);
                } else if (stat === "as") {
                    $(".stat_value", el).text([statVal[0], statVal[3]][this.equipMode]);
                    el.toggleClass("max", statVal[0] >= statVal[1]);
                } else if (stat === "lk") {
                    $(".stat_value", el).text(statVal[1]);
                    el.toggleClass("max", statVal[1] >= statVal[0]);
                } else {
                    // 0: maxed modded, 1: naked + modded, 2: with equipment
                    $(".stat_value", el).text(statVal[1 + this.equipMode]);
                    el.toggleClass("max", statVal[1] >= statVal[0]);
                }

                // for mod-able stats, modded value: [1] - [0]
                if(["tp","fp","aa","ar","yasen"].includes(stat) && statVal[0] > statVal[1]) {
                    $(".stat_left", el).text(`+${statVal[0] - statVal[1]}`).toggleDisplay(true);
                } else {
                    $(".stat_left", el).toggleDisplay(false);
                }
                // for luck value, 0: maxed modded, 1: current, 2: current again, 3: master init
                if(stat === "lk" && statVal[1] > statVal[3] && statVal[1] < statVal[0]) {
                    $("sup", el).text(statVal[1] - statVal[3]).toggleDisplay(true);
                } else {
                    $("sup", el).toggleDisplay(false);
                }
            });

            $(".ship_stat.ship_ac", shipRow).text(ship.carry);

            $(".ship_nation img", shipRow)
                .addClass("flags flag-" + KC3Meta.codeByCountryName(ship.nation));
            [0,1,2,3,4].forEach(i => {
                this.showEquipSlot(shipRow, i + 1, ship.slotCount,
                    [ship.slotMaxSize[i], ship.mstSlots[i]],
                    ship.slots[i], ship.equip[i], ship.id);
            });
            if (ship.exSlot !== 0) {
                this.showEquipSlot(shipRow, "ex", ship.slotCount, [0, 0], -2, ship.exSlot, ship.id);
            }
            $(".ship_equip", shipRow).toggleClass("slot5",
                ship.slotCount + ((ship.exSlot !== 0) & 1) > 5);
            KC3ShipListGrid.addRowTooltipBuild(this.shipListDiv, shipRow, () => {
                $(".ship_equip", shipRow).lazyInitTooltip({ content: $.lazyTooltipContent });
            });
        }

        showEquipSlot(rowElem, index, slotCount, maxSize, slotSize, equipId, shipId) {
            const element = $(".ship_equip_" + (index === "ex" ? "ex" : index), rowElem);
            const sizeSpan = $("span", element);
            if (this.showEquipIcons) {
                if (maxSize[0] > 0 && slotSize !== undefined) {
                    sizeSpan.text(slotSize);
                }
                if (equipId > 0) {
                    const gear = KC3GearManager.get(equipId);
                    if (gear.isDummy()) {
                        element.toggleDisplay(false);
                        return;
                    }
                    const img = $("img", element);
                    img.attr("src", KC3Meta.itemIcon(gear.master().api_type[3]))
                        .attr("alt", gear.master().api_id)
                        .click(this.gearClickFunc)
                        .error(function() {
                            $(this).unbind("error").attr("src", "/assets/img/ui/empty.png");
                        });
                    const ship = shipId > 0 ? KC3ShipManager.get(shipId) : undefined;
                    KC3ShipListGrid.addRowTooltipBuild(this.shipListDiv, rowElem, () => {
                        // Build the heavy tooltip content on first hover only.
                        // Keep the builder on the element, jQuery data is removed
                        // when a cached row is cleared on a filter change.
                        img[0].tooltipBuild = () => gear.htmlTooltip(slotSize, ship);
                        img.attr("titlealt", "");
                        img.toggleDisplay(true, "inline");
                    });
                    sizeSpan.addClass("sub").toggleDisplay(maxSize[0] > 0);
                    sizeSpan.toggleClass("expand", maxSize[0] > maxSize[1]);
                    element.addClass("hover").toggleDisplay(true);
                    return;
                }
                if (index === "ex" || index <= Math.max(4, slotCount)) {
                    $("img", element).toggleDisplay(false);
                    sizeSpan.toggleClass("empty", slotSize === -2)
                        .toggleDisplay(slotSize === -2 || maxSize[0] > 0)
                        .toggleClass("expand", maxSize[0] > maxSize[1]);
                    element.toggleDisplay(true);
                    return;
                }
                element.toggleDisplay(false);
                return;
            }
            // slot size mode
            $("img", element).toggleDisplay(false);
            sizeSpan.removeClass("sub expand empty")
                .text(maxSize[0])
                .toggleDisplay(maxSize[0] > 0);
            element.toggleClass("slot_open", index <= slotCount);
            if (index > slotCount) {
                element.toggleDisplay(false);
            }
        }

        executeFilters(ship) {
            return this.filterPanel.executeFilters(ship);
        }

        loadFilterSettings() {
            const saved = JSON.parse(localStorage.srLocking || "{}");
            const views = saved.views || {};
            this.filterSettings = saved.filters || {};
            this.equipMode = views.equip ? 1 : 0;
            this.showEquipIcons = views.version >= 2 ? !!views.equipicons : true;
            this.heartLockMode = typeof views.lock === "number" ? views.lock : 2;
        }

        saveFilterSettings() {
            localStorage.srLocking = JSON.stringify({
                filters: this.filterPanel.getSavedFilters(),
                views: {
                    version: 2,
                    equip: this.equipMode,
                    equipicons: this.showEquipIcons,
                    lock: this.heartLockMode,
                },
            });
        }

        resetAllFilters() {
            // keep the type order, reset ignores it
            const stypeOrder = this.filterPanel.stypeOrder;
            this.equipMode = 0;
            this.showEquipIcons = true;
            this.heartLockMode = 2;
            // reset the sort order too, same as a page reload
            this.sorters = [{ name: "lv", reverse: false }];
            $(".ship_header .ship_field.hover", this.tab)
                .removeClass("sorted")
                .filter(".ship_lv")
                .addClass("sorted");
            localStorage.srLocking = JSON.stringify({ filters: { stypeOrder } });
            this.filterPanel.resetAll();
            this.showListGrid();
        }

        loadShipLockPlan() {
            if (localStorage.lock_plan !== undefined) {
                this.lockPlans = JSON.parse(localStorage.lock_plan);
                // Add insufficient & remove overflow, guarantee = `this.lockLimit`
                while (this.lockPlans.length < this.lockLimit) {
                    this.lockPlans.push([]);
                }
                if (this.lockPlans.length > this.lockLimit)
                    this.lockPlans.length = this.lockLimit;
            } else {
                this.resetShipLockPlan();
            }
        }

        resetShipLockPlan() {
            this.lockPlans = [];
            for (let i = 0; i < this.lockLimit; i++)
                this.lockPlans.push([]);
        }

        saveShipLockPlan(){
            localStorage.lock_plan = JSON.stringify(this.lockPlans);
        }

        /**
         * Drag & drop area
         */
        addShipToBox(boxIndex, ship) {
            $(`.ships_area div[data-rosterid='${ship.id}']`, this.tab).remove();
            const shipBox = $(".tab_locking .factory .lship").clone()
                .appendTo(`.tab_locking .lock_mode_${boxIndex + 1} .ships_area`);

            $("img", shipBox).attr("src", KC3Meta.shipIcon(ship.masterId));
            $(".level", shipBox).text(ship.level).toggle(this.showShipLevel);
            shipBox.data("ship_id", ship.id);
            shipBox.attr("data-rosterid", ship.id );
            shipBox.attr("data-boxcolorid", boxIndex);
            shipBox.attr("title", "{1:name} {2:stype} Lv.{3:level} (#{0:id})"
                .format(ship.id, ship.name, KC3Meta.stype(ship.stype), ship.level)
            ).lazyInitTooltip();
            if(ship.sally) {
                shipBox.addClass("gamelocked");
                shipBox.off("dblclick");
            } else {
                shipBox.addClass("plannedlock");
                shipBox.on("dblclick", () => { this.cleanupPlannedLock(ship); } );
                shipBox.draggable({
                    revert: (valid) => {
                        if(!valid) this.cleanupPlannedLock(ship);
                    },
                    helper: () => shipBox.addClass("ship_icon_dragged"),
                    containment: $(".planner_area"),
                    cursor: "move",
                    start: (e, ui) => {
                        $(e.target).tooltip("disable");
                        $(".level", e.target).hide();
                    }
                });
            }
        }

        switchPlannedLock(ship, index) {
            if(index === undefined) {
                index = ship.lockPlan !== undefined ? ship.lockPlan : -1;
                if( ++index >= this.lockLimit) {
                    return this.cleanupPlannedLock(ship);
                }
            }
            this.addShipToBox(index, ship);
            this.lockPlans.forEach((tagPlan, tagId) => {
                this.lockPlans[tagId] = tagPlan.filter(shipInPlanId => shipInPlanId !== ship.id);
            });
            this.lockPlans[index].push(ship.id);
            this.fastUpdateLockPlan(ship, index);
            this.saveShipLockPlan();
            this.adjustHeight();
        }

        cleanupPlannedLock(ship) {
            $(".ship_sally", ship.row).removeClass("lock_plan lock_mode_" + (ship.lockPlan + 1));
            this.lockPlans[ship.lockPlan] = this.lockPlans[ship.lockPlan]
                .filter(shipInPlanId => shipInPlanId !== ship.id);
            delete ship.lockPlan;
            this.saveShipLockPlan();
            $(`.ships_area div[data-rosterid='${ship.id}']`, this.tab).remove();
            this.adjustHeight();
        }

        getShipById(id) {
            return this.shipList.filter( ship => ship.id === id )[0];
        }

        setDroppable() {
            const dropEventFunc = (event, ui) => {
                const ship = this.getShipById(ui.draggable.data("ship_id"));
                const boxIndex = $(".drop_area", $(event.target)).data("boxid");
                this.switchPlannedLock(ship, boxIndex);
            };
            $(".lock_mode").droppable({
                accept: ".ship_item,.lship",
                addClasses: false,
                drop: dropEventFunc
            });
        }

        fastUpdateLockPlan(ship, newLockPlan) {
            if(ship.lockPlan !== undefined)
                $(".ship_sally", ship.row).removeClass("lock_mode_" + (ship.lockPlan + 1));

            $(".ship_sally", ship.row).addClass("lock_plan")
                .text("").addClass("lock_mode_" + (newLockPlan + 1));
            ship.lockPlan = newLockPlan;
        }

        updateLockCount() {
            $(".lock_mode").each((_, lock) => {
                const total = $(".ships_area > .lship", lock).length;
                const planned = $(".ships_area > .lship.plannedlock", lock).length;
                $(".ship_count", lock).text("{0} /{1}".format(planned, total));
            });
        }

    }

    KC3StrategyTabs.locking = new KC3StrategyTab("locking");
    KC3StrategyTabs.locking.definition = new KC3LockingDefinition();

})();
