(() => {
  "use strict";
  /* global KC3Strategy2, KC3Meta, KC3Master, KC3LandBase */

  const Constants = KC3Strategy2.sortieLogConstants;
  const Utils = KC3Strategy2.sortieLogUtils;

  const FLEET_DEFS = [
    {
      key: "main",
      label: "BattleHistoryFleetLabelMain",
    },
    {
      key: "escort",
      label: "BattleHistoryFleetLabelEscort",
    },
    {
      key: "preboss",
      label: "BattleHistoryFleetLabelNodeSupport",
    },
    {
      key: "boss",
      label: "BattleHistoryFleetLabelBossSupport",
    },
  ];

  KC3Strategy2.components.SortieLogRoster = KC3Strategy2.loadComponent(
    "components/sortie-log-roster/sortie-log-roster.html",
    {
      props: {
        sortie: { type: Object, required: true },
        maps: { type: Object, required: true },
      },
      emits: [
        "open-ship",
        "open-gear",
      ],
      computed: {
        mapInfo() {
          return this.maps["m" + this.sortie.world + this.sortie.mapnum] || {};
        },
        fleets() {
          const sortie = this.sortie;
          const fleetNumbers = [
            sortie.fleetnum,
            !!sortie.combined && sortie.fleetnum === 1 ? 2 : 0,
            sortie.support1,
            sortie.support2,
          ];
          return FLEET_DEFS
            .map((definition, index) => {
              // Each fleet keeps its slot, an unused one stays as a dimmed empty panel like classic
              const fleetNumber = fleetNumbers[index];
              const fleet = (fleetNumber && sortie["fleet" + fleetNumber]) || [];
              const ships = fleet
                .filter((ship) => ship && ship.mst_id)
                .map((ship, shipIndex) => ({
                  index: shipIndex,
                  mstId: ship.mst_id,
                  icon: KC3Meta.shipIcon(ship.mst_id),
                  name: KC3Meta.shipNameById(ship.mst_id),
                  level: ship.level,
                  equips: Utils.equipSlots(ship.equip || []).map((slot) => {
                    const master = KC3Master.slotitem(slot.gearId);
                    return Object.assign({}, slot, {
                      icon: KC3Meta.itemIcon(master.api_type[3]),
                      name: KC3Meta.gearNameById(slot.gearId),
                    });
                  }),
                }));
              return {
                key: definition.key,
                label: definition.label,
                ships,
              };
            });
        },
        lbas() {
          const sortie = this.sortie;
          // `api_air_base_decks` not defined for old event maps, assume all
          // available land bases can be used.
          const lbMaxSortie = this.mapInfo.airBase
            || (!KC3Meta.isEventWorld(sortie.world)
              || sortie.world >= KC3Strategy2.constants.CASUAL_IMPL_WORLD
              ? 0
              : 99);
          let lbSortie = 0;
          // Each land base keeps the slot of its id (#1 = slot 1), an unused slot stays as a dimmed empty panel
          const slotCount = Math.max(3, ...(sortie.lbas || []).map((base) => base.rid || 0));
          const bases = Array.from({ length: slotCount }, (_, index) => ({
            rid: index + 1,
            planes: [],
          }));
          (sortie.lbas || []).forEach((base) => {
            // Skip those land bases not set to sortie or defend
            if (![
              1,
              2,
            ].includes(base.action)) {
              return;
            }
            if (base.action === 1) {
              // Skip those land bases over max sortie amount allowed
              if (lbSortie >= lbMaxSortie) {
                return;
              }
              lbSortie += 1;
            }
            const planes = (base.planes || [])
              .filter((plane) => plane.mst_id)
              .map((plane, planeIndex) => {
                const master = KC3Master.slotitem(plane.mst_id);
                return {
                  index: planeIndex,
                  mstId: plane.mst_id,
                  icon: KC3Meta.itemIcon(master.api_type[3]),
                  name: KC3Meta.gearName(master.api_name),
                  stars: plane.state === 1 ? plane.stars || 0 : null,
                  ace: plane.state === 1 && plane.ace > -1
                    ? `/assets/img/client/achev/${plane.ace}.png`
                    : "",
                };
              });
            if (!planes.length || !bases[base.rid - 1]) {
              return;
            }
            bases[base.rid - 1] = {
              rid: base.rid,
              actionName: KC3LandBase.actionEnum(base.action),
              rangeTitle: Array.isArray(base.edges)
                ? `${base.range} ⇛ ${base.edges.map((id) =>
                  KC3Meta.nodeLetter(sortie.world, sortie.mapnum, id, sortie.time * 1000)
                ).join(", ")}`
                : String(base.range),
              planes,
            };
          });
          // No planes at all: no LBAS area, like classic
          return bases.some((base) => base.planes.length) ? bases : [];
        },
      },
    }
  );
})();
