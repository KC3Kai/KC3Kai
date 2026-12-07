(() => {
  "use strict";
  /* global KC3Strategy2 */

  KC3Strategy2.components.AdmiralInfo = KC3Strategy2.loadComponent(
    "components/admiral-info/admiral-info.html",
    {
      computed: {
        fields: () => {
          const hq = PlayerManager.hq;
          const server = hq.getServer();
          return [
            {
              key: "id",
              label: "ProfileAccountId",
              value: hq.id,
            },
            {
              key: "name",
              label: "ProfileAdmiralName",
              value: hq.name,
              jpFonts: true,
            },
            {
              key: "desc",
              label: "ProfileComment",
              value: hq.desc,
              jpFonts: true,
            },
            {
              key: "server",
              label: "ProfileServerName",
              value: server.name,
              title: [server.host, server.urlPrefix].join("\n"),
              jpFonts: true,
            },
            {
              key: "rank",
              label: "ProfileAdmiralRank",
              value: hq.rank,
              jpFonts: true,
            },
            {
              key: "level",
              label: "ProfileHqLevel",
              value: hq.level,
            },
            {
              key: "exp",
              label: "ProfileHqExpValue",
              value: `${KC3Meta.formatNumber(hq.exp[3])} / ${KC3Meta.formatNumber(hq.exp[1] + hq.exp[3])}`,
            },
          ];
        },
      },
    }
  );
})();
