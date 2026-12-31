/* global KC3PanelApp */

KC3PanelApp.define("consumables-box", {
  // `box`: name with an `icon` or `isSum`, or with the `itemId` of a normal use item.
  // `hasCountInTitle`: the tooltip of the item starts with its number
  props: [
    "box",
  ],
  computed: {
    slots() {
      const { ships, gears } = this.store.slots;
      return { ships, gear: gears }[this.box.name];
    },
    view() {
      const { name, itemId } = this.box;
      // Read the store first, so an item without its own view is also up to date
      const views = this.store.consumables;
      return this.slots || (itemId ? KC3PanelApp.useItemView(itemId) : views[name] || {});
    },
    title() {
      const { text, title } = this.view;
      return this.box.hasCountInTitle ? `x${text} ${title}` : title;
    },
    icon() {
      const { icon, itemId } = this.box;
      return this.view.icon || `/assets/img/${icon || "useitems/" + itemId}.png`;
    },
  },
});
