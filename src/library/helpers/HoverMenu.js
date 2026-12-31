(() => {
  "use strict";

  /** Delay in ms before the menu closes, or opens an item that is on the way to the submenu */
  const DELAY = 250;

  /**
   * The direction of the mouse is from its position this many ms ago: a mouse moves by whole
   * pixels, so one step of a slow diagonal move is often only vertical.
   */
  const TRACK_TIME = 100;

  const MARGIN_DEFAULT = 8;

  /**
   * True if the mouse goes to the submenu on its right or below it: the new position is in the
   * triangle between the old position and the two near corners of the submenu.
   * @param {{x: number, y: number}} from
   * @param {{x: number, y: number}} to
   * @param {DOMRect} submenu
   * @param {number} margin - px at the ends of the near side that are also a target
   * @returns {boolean}
   */
  const isGoingToSubmenu = (from, to, submenu, margin) => {
    if (from.x >= submenu.left) {
      if (to.y <= from.y || from.y >= submenu.top) {
        return false;
      }
      // Where the line through the two positions meets the top side of the submenu
      const x = from.x + (to.x - from.x) * (submenu.top - from.y) / (to.y - from.y);
      return x >= submenu.left - margin && x <= submenu.right + margin;
    }
    if (to.x <= from.x) {
      return false;
    }
    // Where the line through the two positions meets the left side of the submenu
    const y = from.y + (to.y - from.y) * (submenu.left - from.x) / (to.x - from.x);
    return y >= submenu.top - margin && y <= submenu.bottom + margin;
  };

  /**
   * Menus that open a submenu on the right of the hovered item, or below all items.
   * On a diagonal way to the submenu, the mouse crosses other items: they do not open.
   * This is the "safe triangle" of the Amazon menu.
   * @see https://bjk5.com/post/44698559168/breaking-down-amazons-mega-dropdown
   * @see https://react-aria.adobe.com/blog/creating-a-pointer-friendly-submenu-experience
   */
  window.HoverMenu = {
    /**
     * Follow the mouse on one menu. The page shows the submenu, this only tells it when.
     * @param {Object} options
     * @param {function(): ?DOMRect} options.getSubmenuRect - box of the open submenu, null if there is none
     * @param {function(*)} options.onOpen - open the submenu of an item
     * @param {function()} [options.onClose] - close the menu; only for a menu that calls `leave`
     * @param {number} [options.margin=8] - px at the ends of the near side that are also a target:
     *   use more for a submenu that is not much higher than an item
     * @returns {{follow: Function, hold: Function, leave: Function, reset: Function}}
     */
    create({ getSubmenuRect, onOpen, onClose, margin = MARGIN_DEFAULT }) {
      let timer = 0;
      /** Last positions of the mouse on the items */
      let track = [];
      /** Undefined: no item is open, or no item waits */
      let openItem;
      let waitingItem;

      const stopTimer = () => {
        clearTimeout(timer);
        waitingItem = undefined;
      };

      const open = (item) => {
        stopTimer();
        openItem = item;
        onOpen(item);
      };

      const reset = () => {
        stopTimer();
        track = [];
        openItem = undefined;
      };

      return {
        /**
         * Call it on each `mousemove` on an item.
         * @param {*} item - the item under the mouse; undefined for the space between two items
         * @param {MouseEvent} event
         */
        follow(item, { clientX: x, clientY: y, timeStamp }) {
          const last = track[track.length - 1];
          // The browser repeats the last position when the page changes under the mouse
          if (last && last.x === x && last.y === y) {
            return;
          }
          const recent = track.filter(({ time }) => time >= timeStamp - TRACK_TIME);
          const from = recent[0] || last;
          track = [...recent, { x, y, time: timeStamp }];

          const next = item === undefined ? waitingItem : item;
          if (next === undefined || next === openItem) {
            stopTimer();
            return;
          }
          const submenu = openItem === undefined ? null : getSubmenuRect();
          if (submenu && from && isGoingToSubmenu(from, { x, y }, submenu, margin)) {
            stopTimer();
            waitingItem = next;
            timer = setTimeout(() => open(next), DELAY);
            return;
          }
          open(next);
        },

        /** The mouse is on the menu or on the submenu: keep what is open. */
        hold() {
          stopTimer();
          track = [];
        },

        /** The mouse is outside of the menu: close it, if the mouse does not come back. */
        leave() {
          stopTimer();
          timer = setTimeout(() => {
            reset();
            onClose();
          }, DELAY);
        },

        /** Forget the open item, for a menu that the page closed or removed. */
        reset,
      };
    },
  };
})();
