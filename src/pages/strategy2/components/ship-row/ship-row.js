(() => {
  "use strict";
  /* global KC3Strategy2 */

  KC3Strategy2.components.ShipRow = KC3Strategy2.loadComponent(
    "components/ship-row/ship-row.html",
    {
      props: {
        ship: { type: Object, required: true },
        view: { type: Object, required: true },
        mode: { type: String, default: "ships" },
        cellStyle: { type: Function, required: true },
        cellClass: { type: Function, required: true },
      },
      emits: [
        "sally-click",
        "ready",
      ],
      mounted() {
        this.$emit("ready");
      },
      computed: {
        autoClassName() {
          return this.mode === "locking"
            && ConfigManager.info_ship_class_name
            && ConfigManager.sr_auto_width
            && $("#wrapper").width() >= 1000;
        },
      },
      methods: {
        nameClass(ship) {
          const classes = {};
          if (ship.isMarried) {
            classes["ship_kekkon-color"] = true;
          }
          if (ship.fleet > 0) {
            classes[`ship_onfleet-color${ship.fleet}`] = true;
          }
          return classes;
        },
        shipName(ship) {
          return this.view.ctype === "inline" || this.autoClassName ? ship.fullName : ship.name;
        },
        shipType(ship) {
          return KC3Meta.stype(ship.stype, ConfigManager.info_stype_cve && ship.isCve);
        },
        /**
         * @param {object} ship - Ship list row
         * @returns {string} the in-game type name, and the other name if any, eg: "DD", "AO (APF)", "CVL (CVE)"
         */
        shipTypeTitle(ship) {
          const base = KC3Meta.stype(ship.stype);
          const sp = KC3Meta.shipTypeNameSp(ship.bid, ship.stype, ConfigManager.info_stype_cve && ship.isCve);
          return base === sp
            ? base
            : `${base} (${sp})`;
        },
        shipIcon(ship) {
          return KC3Meta.shipIcon(ship.bid);
        },
        statIcon(name) {
          return KC3Meta.statIcon(name);
        },
        ribbonClass(ship) {
          return ship.ribbon > 0 ? `r-${ship.ribbon}` : "";
        },
        lockVisible(ship) {
          return (this.view.lock === 1 && ship.locked)
            || (this.view.lock === 2 && !ship.locked);
        },
        lockIcon(ship) {
          return this.view.lock === 2 && !ship.locked
            ? "/assets/img/client/heartlock-x.png"
            : "/assets/img/client/heartlock.png";
        },
        statValue(ship, name) {
          switch (name) {
            case "hp":
              return ship.hp[0];
            case "fp":
              return ship.fp[this.view.equip + 1];
            case "tp":
              return ship.tp[this.view.equip + 1];
            case "aa":
              return ship.aa[this.view.equip + 1];
            case "ar":
              return ship.ar[this.view.equip + 1];
            case "yasen":
              return ship.yasen[this.view.equip + 1];
            case "as":
              return ship.as[this.view.equip ? 3 : 0];
            case "ev":
              return ship.ev[this.view.equip];
            case "ls":
              return ship.ls[this.view.equip];
            case "lk":
              return ship.lk[0];
            case "fuel":
              return ship.fuel[1];
            case "ammo":
              return ship.ammo[1];
            case "cost":
              return ship.cost;
            case "sp":
              return [
                ship.isp,
                ship.sp,
              ][this.view.equip];
            case "rn":
              return [
                ship.irange,
                ship.range,
              ][this.view.equip];
            case "ac":
              return ship.carry;
            default:
              return "";
          }
        },
        statMax(ship, name) {
          if ([
            "hp",
            "as",
            "lk",
          ].includes(name)) {
            return ship[name][0] >= ship[name][1];
          }
          return ship[name][0] <= ship[name][1];
        },
        statLeft(ship, name) {
          if ([
            "hp",
            "as",
            "lk",
          ].includes(name)) {
            return "";
          }
          return ship[name][0] > ship[name][1]
            ? `+${ship[name][0] - ship[name][1]}`
            : "";
        },
        statSupExtra(ship, name) {
          const base = ship[name][2];
          return ship[name][0] > base ? ship[name][0] - base : null;
        },
        statSupTitle(ship, name) {
          const extra = this.statSupExtra(ship, name);
          if (!extra) {
            return null;
          }
          return `${ship[name][0]} (${ship[name][2]}+${extra})`;
        },
        fuelNonmax(ship, name) {
          return ship[name][0] !== ship[name][1];
        },
        fuelTitle(ship, name) {
          return this.fuelNonmax(ship, name)
            ? `${ship[name][1]} /${ship[name][0]}`
            : null;
        },
        hasFiveSlots(ship) {
          return ship.slotNum + (ship.exSlot !== 0 ? 1 : 0) > 5;
        },
        equipCells(ship) {
          const cells = [];
          for (let index = 1; index <= 5; index++) {
            cells.push(this.equipCell(ship, index));
          }
          cells.push(this.equipCell(ship, "ex"));
          return cells;
        },
        equipCell(ship, key) {
          const isEx = key === "ex";
          const index = isEx ? -1 : key - 1;
          const gearId = isEx ? ship.exSlot || 0 : ship.equip[index] || 0;
          const slotSize = isEx ? -2 : ship.slots[index];
          const maxSize = isEx ? [
            0,
            0,
          ] : [
            ship.maxSlots[index],
            ship.mstSlots[index],
          ];
          const cell = {
            key,
            gearId,
            slotSize,
            size: maxSize[0],
            visible: false,
            imgVisible: false,
            src: "",
            alt: 0,
            text: "",
            spanClass: {},
            spanVisible: false,
          };
          if (isEx && gearId === 0) {
            return cell;
          }
          // Show the plane count of empty slots too, as classic does
          if (maxSize[0] > 0 && slotSize !== undefined) {
            cell.text = slotSize;
          }
          if (gearId > 0) {
            const gear = KC3GearManager.get(gearId);
            if (gear.isDummy()) {
              return cell;
            }
            cell.visible = true;
            cell.imgVisible = true;
            cell.src = KC3Meta.itemIcon(gear.master().api_type[3]);
            cell.alt = gear.master().api_id;
            if (maxSize[0] > 0 && slotSize !== undefined) {
              cell.spanVisible = true;
              cell.spanClass.sub = true;
            }
            cell.spanClass.expand = maxSize[0] > maxSize[1];
            return cell;
          }
          if (isEx || key <= Math.max(4, ship.slotNum)) {
            cell.visible = true;
            cell.spanVisible = slotSize === -2 || maxSize[0] > 0;
            cell.spanClass.empty = slotSize === -2;
            cell.spanClass.expand = maxSize[0] > maxSize[1];
          }
          return cell;
        },
        sallyText(ship) {
          return ship.sally || "";
        },
        sallyClass(ship) {
          if (ship.sally) {
            return `lock_mode_${ship.sally}`;
          }
          if (ship.lockPlan !== undefined) {
            return `lock_mode_${ship.lockPlan + 1} lock_plan`;
          }
          return "";
        },
        onSallyClick(ship) {
          if (!ship.sally) {
            this.$emit("sally-click", ship);
          }
        },
        equipCellVisible(ship, cell) {
          if (this.view.equipicons) {
            return cell.visible;
          }
          return cell.key !== "ex" && cell.key <= ship.slotNum;
        },
        openShip(ship) {
          KC3Strategy2.utils.gotoPage("mstship", {
            id: ship.bid,
          });
        },
        openGear(ship, gearId) {
          if (!gearId) {
            return;
          }
          const gear = KC3GearManager.get(gearId);
          if (gear.isDummy()) {
            return;
          }
          KC3Strategy2.utils.gotoPage("mstgear", {
            id: gear.master().api_id,
          });
        },
      },
    }
  );
})();
