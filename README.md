## KC3改

![KC3改 Logo](http://puu.sh/h4Gbb.png)

KC3改 is a feature-rich Chrome extension that helps you play [Kantai Collection](http://www.dmm.com/netgame/social/-/gadgets/=/app_id=854854/), and view/analyze information not displayed in-game.

### [Add to your Chrome -> ](https://github.com/KC3Kai/KC3Kai/releases)

[![Version](https://img.shields.io/chrome-web-store/v/hkgmldnainaglpjngpajnnjfhpdjkohh.svg?logo=Google%20Chrome)
![Downloads](https://img.shields.io/chrome-web-store/d/hkgmldnainaglpjngpajnnjfhpdjkohh.svg)
![Rating](https://img.shields.io/chrome-web-store/stars/hkgmldnainaglpjngpajnnjfhpdjkohh.svg)
![Score](https://img.shields.io/chrome-web-store/rating/hkgmldnainaglpjngpajnnjfhpdjkohh.svg)
![Reviews](https://img.shields.io/chrome-web-store/rating-count/hkgmldnainaglpjngpajnnjfhpdjkohh.svg)
](https://chrome.google.com/webstore/detail/kancolle-command-center-%E6%94%B9/hkgmldnainaglpjngpajnnjfhpdjkohh)

[![Github Release Version](https://img.shields.io/github/v/release/KC3Kai/KC3Kai?logo=Github)
![Github Release Date](https://img.shields.io/github/release-date/KC3Kai/KC3Kai)
![GitHub Downloads Latest Release](https://img.shields.io/github/downloads/KC3Kai/KC3Kai/latest/total)
![GitHub Downloads All Releases](https://img.shields.io/github/downloads/KC3Kai/KC3Kai/total?label=total%20downloads)
](https://github.com/KC3Kai/KC3Kai/releases)

## Why choose KC3改?
* **SAFE**. Made with your account safety in mind by people studying game code since the game's early days.

* **POPULAR**. Used in more than 1 million sessions per month, by 89 thousand users in January 2017. Weekly users reach more than 59 thousand based on Webstore statistics.

* **ALWAYS UPDATED**. With an active team of developers, testers and translators, usual release with new features and enhancements is every week, with minor update/patches in between those days. 

* **SUPPORT CHANNELS**. In any problem, question, comment or suggestion you have, we are easily reachable in the right medium. We recommend getting in touch through either our [Discord server](https://discord.kc3.moe/) or [Facebook page](https://www.facebook.com/kc3kai/).

* **GOOD FUTURE ROADMAP**. We regularly think of, and receive ideas, suggestions. We are excited about many of these and are determined to implement more amazing things than what we have now.


## Disadvantages and their solutions

#### I don't want to play in a Chrome tab
* You can add KC3改 to your desktop or taskbar and play outside of a Chrome tab. [See screenshot here on how it looks like](http://imgur.com/a/nPA12). To do this, follow the instructions below:
  * Click on your preferred play method from gold heart menu
  * While in the KC3改 tab, the page with instructions...
  * Click Chrome menu ( the one that looks like 3 dots on top-right of Chrome)
  * More tools > _opens submenu_
  * Click on _Add to desktop..._
  * Make sure, _Opens as new window_ is checked, then confirm
  * Find the shortcut on your desktop, double-click it
  * (Optional) Drag to taskbar to pin it to taskbar as well

#### Chrome is slow
* If you haven't tried the recent Chrome releases, they are becoming faster/efficient bit by bit every version.
* Some people use other Chromium-based browsers to install KC3改. These include the [original Chromium](https://chromium.woolyss.com/), [Coc Coc](https://coccoc.com/en), [Opera](http://www.opera.com/download), [YaBrowser](https://browser.yandex.com/desktop/main/).

#### I don't like KC3改's interface
* It is no secret that there are some people who think KC3改's interface is, _ugly_, we always try to make things customizable. Since then we have added many confguraton options including:
  * Ability to set background image around the game screen
  * Ability to set background image in information panel
  * Ability to set panel background opacity
  * Added themes to Strategy Room (dark theme)
* Furthermore, we have more amazing things _planned for the future_ such as the ability to fully customize your layout via drag-drop information boxes, color pickers, etc.


## Firefox
KC3改 also runs on Firefox 142 or later. There is no Firefox store release yet, so you build and install it yourself.

#### Build
Run `npm install --allow-git="all"` once, then `npm run build:firefox`. It makes `build/kc3kai-firefox.xpi`.

#### Install
* **Test:** open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on…**, and select the `.xpi`. Firefox removes it when it closes.
* **Keep it:** the `.xpi` is not signed by Mozilla. Release Firefox refuses it with "This add-on could not be installed because it has not been verified". Use Firefox Developer Edition or Nightly, and do these steps once per profile:
  1. Open `about:config`, and accept the warning.
  2. Set `xpinstall.signatures.required` to `false`.
  3. Open `about:addons` → gear icon → **Install Add-on From File…** → the `.xpi`.

  The add-on stays after a restart. A newer `.xpi` installed the same way updates it in place, and keeps your data.

#### Differences from Chrome
* Firefox has no DevTools panel for extensions, so the panel host is `embed` (default) or `popup`. A saved `devtools` changes to `embed`.
* To play through KCCacheProxy, use [KCProxifier](https://github.com/planetarian/KCProxifier) in HTTPS MITM mode. Its README tells how to set it up on Firefox.


## Features
We can't possibly list all our features here. We recommend adding it to your chrome instead and try it yourself, but we can highlight a few useful things that might catch your attention:
* Automatic **Region Cookies**
* **Subtitles** when shipgirls speak (customizable layout)
* **Quest translations** overlayed in front of game screen
* Leveling tracker, an **EXP calculator** that **remembers** your preferences
* Resource and Consumable **Graphs**
* **Ledger** that records resource and item **gains and usage**
* **Quest flowchart**
* Sortie and **Battle history**, recorded down to last data
* **Sortie and Battle REPLAYS**. Yes you read that right.
* **Expedition Scorer** to calculate best expeditions based on your AFK time
* Ship **stats comparison** table and bar graphs
* **Akashi improvement** arsenal that shows **based on your ships and items**
* _and much much more..._


## Documentation
#### For Players
Please visit the in-app Help section, or the [Usage Documentation repository](https://github.com/KC3Kai/kc3-docs) (under construction).

#### For Developers
Please visit the [GitHub wiki for Development Documentation](https://github.com/KC3Kai/KC3Kai/wiki) (under construction).


## Community
#### Chat
We'd love to hear your thoughts about the app, comments and suggestions, join us in a discord channel.
* [Join ![KC3 Server](https://img.shields.io/discord/334799201428832257?label=KC3%20Server&logo=Discord)](http://discord.kc3.moe/)
* [KC3 Server Sub Channel `#general-talk`](https://discordapp.com/channels/334799201428832257/334800276848640013)
* If you have a GitHub account, [join us on Gitter](https://gitter.im/KC3Kai/Public)

#### Social Media
* [Like our Facebook page](https://www.facebook.com/kc3kai/)~
  * See and comment on features being developed before they are released
  * Message the page for any questions, or request for support
* [Follow on twitter](https://twitter.com/kc3kai) (inactive)