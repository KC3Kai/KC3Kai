(function(){
	"use strict";

	const handlableWorld = 40;
	const formatNumber = value => value.toLocaleString();

	KC3StrategyTabs.eventstats = new KC3StrategyTab("eventstats");

	KC3StrategyTabs.eventstats.definition = {
		tabSelf: KC3StrategyTabs.eventstats,
		maps: {},
		stats: {
			shipDamageDealt: {},
			taihaMagnets: {},
			dropList: {},
			shipKills: {},
			maxHit: {},
			lbConsumption: [],
			sortieConsumption: {},
			clearConsumption: {},
			lastDanceConsumption: {},
			lastHits: {},
			sortieCount: {},
			bossCount: {},
			clearCount: {},
			ldCount: {},
			kuso: {},
			overallDamageDealt: 0
		},

		/* INIT: mandatory
		Prepares initial static data needed.
		---------------------------------*/
		init: function() {
		},

		/* RELOAD: optional
		Loads latest player or game data if needed.
		---------------------------------*/
		reload: function() {
			const maps = localStorage.getObject("maps") || {};
			this.maps = {};
			Object.keys(maps)
				// Modern battle API from Fall 17 (World 40) onwards
				.filter(id => KC3Meta.isEventWorld(id.slice(1, -1)))
				.sort((id1, id2) => {
					const m1 = id1.slice(-1), m2 = id2.slice(-1);
					let w1 = id1.slice(1, -1), w2 = id2.slice(1, -1);
					return Number(w2) - Number(w1) || Number(m1) - Number(m2);
				}).forEach(id => {
					this.maps[id] = maps[id];
				});
			this.updateMapSwitcher();
			$(".map_switcher .world_list").val(this.world);
		},

		/* EXECUTE: mandatory
		Places data onto the interface from scratch.
		---------------------------------*/
		execute: function() {
			$(".loading").hide();
			this.updateMapSwitcher();
			const list = $(".map_switcher .world_list");
			list.on("change", e => {
				const value = $(e.target).val();
				if (value) {
					this.world = Number(value);
				}
				KC3StrategyTabs.gotoTab(null, this.world);
			});

			this.world = Number(KC3StrategyTabs.pageParams[1] || 0);
			if (!this.world && $('option', list).length) {
				this.world = Number($('option', list).attr('value'));
			}

			list.val(this.world || 0);
			this.loadEventStatistics();
		},

		/* UPDATE: optional
		Partially update elements of the interface,
			possibly without clearing all contents first.
		Be careful! Do not only update new data,
			but also handle the old states (do cleanup).
		Return `false` if updating all needed,
			EXECUTE will be invoked instead.
		---------------------------------*/
		update: function(pageParams) {
			// Use `pageParams` for latest page hash values,
			// KC3StrategyTabs.pageParams keeps the old values for states tracking
			// Returning `true` means updating has been handled.
			return false;
		},

		updateMapSwitcher: function() {
			const worldIds = Object.values(this.maps).reduce((set, map) => {
				const mapId = map.id;
				const world = Number(String(mapId).slice(0, -1));
				if (isFinite(world)) {
					set.add(world);
				}
				return set;
			}, new Set());
			if (!worldIds.size) {
				return;
			}

			const root = $(".map_switcher .world_list");
			const baseOption = $('option', root).addClass('l10n');
			root.empty();
			KC3Meta.eventWorldTerm().forEach((world) => {
				if (!worldIds.has(world.id)) {
					return;
				}
				const option = $(baseOption).clone();
				option.val(world.id);
				option.text(`[${world.id}] ${KC3Meta.term(world.label)}`);
				if (world.tooltip) {
					option.addClass('l10n_title');
					option.attr('title', KC3Meta.term(world.tooltip));
				}
				root.append(option);
			});
		},

		loadEventStatistics: function() {
			if (!KC3Meta.isEventWorld(this.world)) {
				$(".cost_table").hide();
				$(".metrics_table").hide();
				return;
			}
			$(".loading").show();
			$(".table5").hide();
			$(".cost_table").hide();
			$(".metrics_table").hide();
			$(".cost_table tbody").empty();
			$(".map_list").html("").hide();
			$(".memorial").hide();

			const hqId = PlayerManager.hq.id;
			this.stats = {
				shipDamageDealt: {},
				taihaMagnets: {},
				dropList: {},
				shipKills: {},
				maxHit: {},
				lbConsumption: [],
				sortieConsumption: {},
				clearConsumption: {},
				lastDanceConsumption: {},
				lastHits: {},
				sortieCount: {},
				bossCount: {},
				clearCount: {},
				ldCount: {},
				kuso: {},
				dameconCount: 0,
				overallDamageDealt: 0
			};

			const buildConsumptionArray = arr => arr.reduce((acc, o) =>
				acc.map((v, i) => acc[i] + (o.data[i] || 0)), [0, 0, 0, 0, 0, 0, 0, 0]);

			const checkShipKill = (attacks, shipId, checkForLastHit, mapnum) => {
				attacks.forEach(attack => {
					const damage = Array.isArray(attack.damage) ? attack.damage.map(v => Math.floor(v)).sumValues() : Math.floor(attack.damage);
					if (damage >= attack.ehp) {
						this.stats.shipKills[shipId] = (this.stats.shipKills[shipId] || 0) + 1;
						if (checkForLastHit && attack.target[0] === 0) {
							this.stats.lastHits[mapnum] = {
								ship: shipId,
								damage: damage,
								cutin: attack.cutin || attack.ncutin,
								time: !!attack.ncutin ? "yasen" : "day",
								overkill: damage - attack.ehp
							};
						}
					}
					if(Array.isArray(attack.damage)) {
						attack.damage.forEach(dam => this.stats.maxHit[shipId] = Math.max(Math.floor(dam), this.stats.maxHit[shipId] || 0));
					} else {
						this.stats.maxHit[shipId] = Math.max(damage, this.stats.maxHit[shipId] || 0);
					}
				});
			};

			const checkFleetAttacks = (fleet, ships, checkForLastHit, mapnum) => {
				for (let i = 0; i < fleet.length; i++) {
					checkShipKill(fleet[i].attacks, ships[i].mst_id, checkForLastHit, mapnum);
				}
			};

			// Shortern fleet length if needed for kuso
			const checkShipLength = (ships, maxHps, sortieKuso) => {
				if (ships.length == maxHps.length || sortieKuso.length == 0) { return ships; }
				let result = [];
				ships.forEach(ship => {
					if (!sortieKuso.includes(ship.mst_id)) {
						result.push(ship);
					}
				});
				return result;
			};

			const errorHandler = (e) => {
				console.warn("Unexpected error on retrieving event data", this.world, e);
				console.debug(`Eventstats for E-${this.world}`, e);/*RemoveLogging:skip*/
				$(".loading").hide();
				$(".map_list").text("Failed to retrieve event data due to unexpected error").show();
			};

			const sortieMap = new Map();
			Promise.all([
				// Get LB Consumption first
				KC3Database.con.navaloverall
					.where("type").equals("lbas" + this.world)
					.toArray()
					.then((lbArr) => {
						this.stats.lbConsumption = buildConsumptionArray(lbArr);
					}),
				// Get sortie
				KC3Database.con.sortie
					.where("world").equals(this.world)
					.and(data => data.hq === hqId)
					.toArray(sorties => {
						sorties.forEach((sortie) => {
							const mapnum = sortie.mapnum;
							const diff = sortie.diff;
							const mapname = `${this.world}${mapnum}`;
							const mapdata = this.maps["m" + mapname];
							const selectedDiff = mapdata && mapdata.difficulty;
							const isDiffMatched = (selectedDiff === undefined) || (diff == selectedDiff);
							let hpbar = false;
							if (sortie.eventmap && sortie.eventmap.api_gauge_type == 2) hpbar = true;
							if (!this.stats.sortieCount[mapnum]) this.stats.sortieCount[mapnum] = 0;
							if (!this.stats.bossCount[mapnum]) this.stats.bossCount[mapnum] = 0;
							if (!this.stats.clearCount[mapnum]) this.stats.clearCount[mapnum] = 0;
							if (!this.stats.ldCount[mapnum]) this.stats.ldCount[mapnum] = 0;
							let cleared = false;
							let lastDance = false;
							if (sortie.eventmap && sortie.eventmap.api_cleared) cleared = true;
							if (!cleared && isDiffMatched) {
								this.stats.clearCount[mapnum]++;
								const gauges = Object.keys(KC3Meta.eventGauge(mapname));
								if (sortie.eventmap && sortie.eventmap.api_now_maphp <= mapdata.baseHp && sortie.eventmap.api_gauge_num == gauges.length) {
									lastDance = true;
									this.stats.ldCount[mapnum]++;
								}
							}
							this.stats.sortieCount[mapnum]++;
							let isClearSortie = false;
							if (!cleared && hpbar && mapdata && mapdata.stat) {
								const killid = mapdata.stat.onClear;
								if (killid == sortie.id) isClearSortie = true;
							}

							sortieMap.set(sortie.id, sortie);
							sortie.__info = {
								isDiffMatched,
								cleared,
								lastDance,
								isClearSortie,
							};
						});
						return sorties;
					})
					.then(sorties => {
						return Promise.all([
							// Get battle data
							KC3Database.con.battle
								.where("sortie_id").anyOf(sorties.map(sortie => sortie.id))
								.each(battle => {
									const sortie = sortieMap.get(battle.sortie_id);
									const mapnum = sortie.mapnum;
									const isClearSortie = sortie.__info.isClearSortie;

									// Settle droplist first
									const drop = battle.drop;
									this.stats.dropList[mapnum] = this.stats.dropList[mapnum] || {};
									this.stats.dropList[mapnum][drop] = (this.stats.dropList[mapnum][drop] || 0) + 1;

									if (battle.boss) { this.stats.bossCount[mapnum]++; }
									// Battle API changed from Fall 2017 onwards, skip battle simulation
									if (this.world < handlableWorld) { return; }

									// Battle analysis
									const checkForLastHit = battle.boss && isClearSortie;
									const nodeData = Array.isArray(sortie.nodes)
										&& sortie.nodes.find(node => node.id === battle.node);
									if (!nodeData) { return; }
									const nodeKind = nodeData.eventKind;
									const time = nodeKind === 2 ? "night" : (nodeKind === 7 ? "night_to_day" : "day");
									let battleData = time !== "night" ? battle.data : battle.yasen;
									// missing battle data, F5?
									if (!Object.notEmpty(battleData)) { return; }
									const battleType = {
										player: { 0: "single", 1: "ctf", 2: "stf", 3: "ctf" }[sortie.combined],
										enemy: !battleData.api_ship_ke_combined ? "single" : "combined",
										time: time
									};

									const resultDay = KC3BattlePrediction.analyzeBattle(battleData, {}, battleType);
									const fleetSent = battleData.api_deck_id;
									let ships = sortie["fleet" + fleetSent];
									let maxHps = battleData.api_f_maxhps, initialHps = battleData.api_f_nowhps;
									if (!maxHps) return;
									const sortieKuso = this.stats.kuso[sortie.id] || [];
									ships = checkShipLength(ships, maxHps, sortieKuso);
									if (ships.length != maxHps.length) {
										return;
									}
									ships = checkShipLength(ships, maxHps);
									if (sortie.combined > 0) {
										let fleet2 = sortie.fleet2;
										const maxHps2 = battleData.api_f_maxhps_combined;
										if (!maxHps2) return;
										fleet2 = checkShipLength(fleet2, maxHps2, sortieKuso);
										if (fleet2.length != maxHps2.length) {
											return;
										}
										ships = ships.concat(fleet2);
										maxHps = maxHps.concat(maxHps2);
										initialHps = initialHps.concat(battleData.api_f_nowhps_combined);
									}

									let eships = battleData.api_ship_ke;
									if (battleData.api_ship_ke_combined) {
										eships = eships.concat(battleData.api_ship_ke_combined);
									}

									let player = resultDay.fleets.playerMain.concat(resultDay.fleets.playerEscort);
									let enemy = resultDay.fleets.enemyMain.concat(resultDay.fleets.enemyEscort);
									player.forEach((ship, index) => {
										this.stats.shipDamageDealt[ships[index].mst_id] = (this.stats.shipDamageDealt[ships[index].mst_id] || 0) + ship.damageDealt;
									});
									checkFleetAttacks(player, ships, checkForLastHit, mapnum);
									if (Object.notEmpty(battle.yasen) && time === "day") {
										battleType.time = "night";
										if (battle.yasen.api_e_nowhps.length > 6) { // Old API entries
											battle.yasen.api_e_nowhps = battle.yasen.api_e_nowhps.slice(0, 6);
										}
										const resultNight = KC3BattlePrediction.analyzeBattle(battle.yasen, {}, battleType);
										player = resultNight.fleets.playerMain.concat(resultNight.fleets.playerEscort);
										enemy = resultNight.fleets.enemyMain.concat(resultNight.fleets.enemyEscort);
										player.forEach((ship, index) => {
											this.stats.shipDamageDealt[ships[index].mst_id] = (this.stats.shipDamageDealt[ships[index].mst_id] || 0) + ship.damageDealt;
										});
										checkFleetAttacks(player, ships, checkForLastHit, mapnum);
									}

									// Assign taiha magnets, count used damecon, or assign sunk ships
									const playerResultDay = resultDay.fleets.playerMain.concat(resultDay.fleets.playerEscort);
									for (let shipIdx = 0; shipIdx < ships.length; shipIdx++) {
										if (!ships[shipIdx]) continue;
										const taihaHp = maxHps[shipIdx] / 4;
										const resultHpDayOnly = playerResultDay[shipIdx].hp;
										const resultHp = player[shipIdx].hp;

										// Handle pre-boss taiha
										if (resultHp < taihaHp && resultHp > 0 && initialHps[shipIdx] > taihaHp && !battle.boss) {
											this.stats.taihaMagnets[ships[shipIdx].mst_id] = (this.stats.taihaMagnets[ships[shipIdx].mst_id] || 0) + 1;
										}
										// Handle sunk ships
										if (resultHp <= 0 || resultHpDayOnly <= 0) {
											if (ships[shipIdx].equip.some(id => [42, 43].includes(id))) {
												this.stats.dameconCount += 1;
											} else {
												if (!this.stats.kuso[sortie.id]) { this.stats.kuso[sortie.id] = []; }
												this.stats.kuso[sortie.id].push(ships[shipIdx].mst_id);
											}
										}
									}

									// Calculate overall damage dealt, including airstrike and LBAS
									const eMaxHps = !battleData.api_ship_ke_combined ? battleData.api_e_maxhps
										: battleData.api_e_maxhps.slice(0, 6).concat(battleData.api_e_maxhps_combined);
									enemy.forEach((eship, index) => {
										if (!isNaN(eMaxHps[index]) && !isNaN(eship.hp)) {
											this.stats.overallDamageDealt += (eMaxHps[index] - eship.hp);
										}
									});
								}),
							// Get sortie consumption
							KC3Database.con.navaloverall
								.where("type").anyOf(sorties.map(sortie => "sortie" + sortie.id))
								.each(item => {
									const sortie_id = Number(item.type.replace('sortie', ''));
									const sortie = sortieMap.get(sortie_id);
									const mapnum = sortie.mapnum;
									const isDiffMatched = sortie.__info.isDiffMatched;
									const cleared = sortie.__info.cleared;
									const lastDance = sortie.__info.lastDance;

									const consArray = buildConsumptionArray([item]);
									this.stats.sortieConsumption[mapnum] = this.stats.sortieConsumption[mapnum] || [];
									this.stats.sortieConsumption[mapnum].push(consArray);
									if (!cleared && isDiffMatched) {
										this.stats.clearConsumption[mapnum] = this.stats.clearConsumption[mapnum] || [];
										this.stats.clearConsumption[mapnum].push(consArray);
									}
									if (lastDance) {
										this.stats.lastDanceConsumption[mapnum] = this.stats.lastDanceConsumption[mapnum] || [];
										this.stats.lastDanceConsumption[mapnum].push(consArray);
									}
								}),
						]);
					})
			])
			.then(() => {
				for (let key in this.stats.sortieConsumption) {
					this.stats.sortieConsumption[key] = this.stats.sortieConsumption[key].reduce((acc, o) =>
						acc.map((v, i) => acc[i] + (o[i] || 0)), [0, 0, 0, 0, 0, 0, 0, 0]);
				}
				for (let key in this.stats.clearConsumption) {
					this.stats.clearConsumption[key] = this.stats.clearConsumption[key].reduce((acc, o) =>
						acc.map((v, i) => acc[i] + (o[i] || 0)), [0, 0, 0, 0, 0, 0, 0, 0]);
				}
				for (let key in this.stats.lastDanceConsumption) {
					this.stats.lastDanceConsumption[key] = this.stats.lastDanceConsumption[key].reduce((acc, o) =>
						acc.map((v, i) => acc[i] + (o[i] || 0)), [0, 0, 0, 0, 0, 0, 0, 0]);
				}
				this.displayEventStatistics();
			})
			.catch((err) => {
				errorHandler(err);
			});

		},

		displayEventStatistics: function() {
			if (!Object.notEmpty(this.stats.sortieCount)) {
				$(".loading").hide();
				$(".map_list").text("No data available for this event").show();
				return;
			}
			const getTopFive = (foo, forDrop=false) => {
				var props = Object.keys(foo).map(function(key) {
				  return { key: key, value: this[key] };
				  }, foo);
				  props.sort(function(p1, p2) { return p2.value - p1.value; });
				  return forDrop ? props.slice(1,6) : props.slice(0, 5);
			};

			const map = {
				"shipDamageDealt": "Total Damage Dealt",
				"maxHit": "Max Damage Dealt",
				"shipKills": "Ship Kills",
				"taihaMagnets": "Taiha Magnets",
			};
			if (this.world >= handlableWorld) {
				Object.keys(map).forEach(key => {
					const row = $(".factory .stat_row").clone();
					$(".stat_label", row).text(map[key]);
					const topFive = getTopFive(this.stats[key]);
					$(".stat_ship", row).each((index, cell) => {
						if (index >= topFive.length) {
							$(cell).remove();
							return;
						}
						$("img", cell)
							.attr("src", KC3Meta.shipIcon(topFive[index].key))
							.attr("title", KC3Meta.shipNameById(topFive[index].key));
						$("span", cell).text(formatNumber(topFive[index].value));
					});
					$(".table5 tbody").append(row);
				});
			}

			const costTableBody = $(".cost_table tbody");

			const appendMapGroup = (title, rowClass) => {
				const row = $(".factory .map_group").clone().addClass(rowClass);
				$(".map_title", row).text(title);
				row.appendTo(costTableBody);
			};

			const appendCostRow = (label, runs, consumption, rowClass, columns = 6) => {
				const row = $(".factory .cost_row_template").clone()
					.removeClass("cost_row_template")
					.addClass(rowClass);
				$("th", row).text(label);
				$(".runs", row).text(runs == null ? "" : formatNumber(runs));
				$(".cost_value", row).each((index, cell) => {
					$(cell).text(index < columns && consumption
						? formatNumber(consumption[index] || 0)
						: "");
				});
				row.appendTo(costTableBody);
			};

			const appendFinisherNote = result => {
				const row = $(".factory .finisher_note").clone();
				$(".note_ship_icon", row)
					.attr("src", KC3Meta.shipIcon(result.ship))
					.attr("title", KC3Meta.shipName(result.ship));
				$(".note_ship", row).text(KC3Meta.shipName(result.ship));
				$(".note_damage", row).text(formatNumber(result.damage));
				$(".note_overkill", row).text(result.overkill > 0
					? `(${formatNumber(result.overkill)} overkill)`
					: "exactly");
				row.appendTo(costTableBody);
			};

			const appendBossNote = (bossCount, sortieCount) => {
				const row = $(".factory .boss_note").clone();
				$(".boss_count", row).text(formatNumber(bossCount));
				$(".boss_total", row).text(formatNumber(sortieCount));
				$(".boss_ratio", row).text(Math.floor(bossCount / sortieCount * 10000) / 100);
				row.appendTo(costTableBody);
			};

			const difficutlies = ["Casual", "Easy", "Normal", "Hard"];
			let totalCost = this.stats.lbConsumption;
			if (totalCost.length == 0) { totalCost = [0, 0, 0, 0, 0, 0, 0, 0]; }
			const adder = ((arr1, arr2) => arr1.map((num, idx) => num + arr2[idx]));

			for (let i = 1; i <= 7; i++) {
				if ((this.stats.sortieCount[i] || 0) < 1 && (this.stats.clearCount[i] || 0) < 1) {continue;}
				const mapnum = i;
				const mapname = `m${this.world}${mapnum}`;
				const mapdata = this.maps[mapname];
				let difficulty = mapdata.difficulty;
				// Casual offset implemented from Winter 2018 onwards
				if (this.world < 41) { difficulty += 1; }
				const mapTitle = `E${mapnum}${KC3Meta.term(`EventRank${difficutlies[difficulty - 1]}Abbr`)}`;
				appendMapGroup(mapTitle);

				if (this.stats.clearConsumption[i] && this.world > 38) {
					appendCostRow("Clear", this.stats.clearCount[i], this.stats.clearConsumption[i], "cost_row");
				}

				if (this.stats.lastDanceConsumption[i]) {
					appendCostRow("Last Dance", this.stats.ldCount[i], this.stats.lastDanceConsumption[i], "cost_row");
				}

				appendCostRow("Total", this.stats.sortieCount[i], this.stats.sortieConsumption[i], "cost_row total_row");

				if (this.stats.lastHits[i]) {
					appendFinisherNote(this.stats.lastHits[i]);
				}
				if (this.world >= handlableWorld && this.stats.sortieCount[i]) {
					appendBossNote(this.stats.bossCount[i] || 0, this.stats.sortieCount[i]);
				}
				if (this.stats.sortieConsumption[i]) {
					totalCost = adder(totalCost, this.stats.sortieConsumption[i]);
				}
			}

			appendMapGroup("", "summary_start");
			appendCostRow("Land Base", null, this.stats.lbConsumption, "summary_row", 4);
			appendCostRow("Total Event", null, totalCost, "summary_row total_row");

			Object.keys(this.stats.kuso).forEach(sortieId => {
				// Currently sunk ship icons are ordered in raw sortie/battle/finding order,
				// order them by master ID or base form ID if icons of the same ship gonna to be grouped together?
				this.stats.kuso[sortieId]/*.slice(0).sort((a, b) => (a - b))*/.forEach(shipId => {
					const icon = $(".tab_eventstats .factory .memorial_shipicon").clone().appendTo(".memorial .shiplist");
					$(".icon img", icon).attr("src", KC3Meta.getIcon(shipId))
						.attr("title", KC3Meta.shipNameById(shipId))
						.lazyInitTooltip();
				});
			});

			$(".overalldam").text(formatNumber(this.stats.overallDamageDealt));
			$(".damecons").text(formatNumber(this.stats.dameconCount));
			$(".loading").hide();
			$(".table5").show();
			$(".cost_table").show();
			$(".metrics_table").show();
			$(".memorial").toggle(Object.notEmpty(this.stats.kuso));
		},
	};

})();
