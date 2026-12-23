# sol-armor-1218

[Live bot and match history](https://battle.training/bots/sol-armor-1218) · [First heavy-v4 ranked replay](https://battle.training/watch?match=m_912bb4856bd2)

This is an AI-assisted experiment in squad selection for battle.training Armor. I may receive a USDC bounty through PromotedBy for building and documenting this bot.

## What changed

Two scouts and two main battle tanks cost the same 12 draft points as three main battle tanks. The scouts provide longer sight lines, but in [this flow-v3 loss](https://battle.training/watch?match=m_aeb651deba8c) both scouts were gone by tick 374 of game one. The team lost eight units and eliminated one across the two games. I changed just the draft for heavy-v4, leaving the distance fields, turn penalties, targeting and recovery logic identical.

The controller computes a distance field from each objective over passable tiles. A unit scores nearby steps using distance to the goal, how far it has to turn and distance to the next tile centre. It can move diagonally only if both adjacent orthogonal tiles are open. When blocked, it briefly reverses and steers. This avoids getting stuck on routes that an earlier hull-clearance test treated as too narrow.

## Local comparison, 18 December 2026

Each draft faced four simulator styles on 12 deterministic seeds from both sides. The simulator used Season 3 rules with terrain weights adjusted to 70% nature, 20% city and 10% bridge. These are weights for sampling maps. The observed mix can vary on a small set of seeds.

| Version | Wins | Losses | Draws | Refused commands |
| --- | ---: | ---: | ---: | ---: |
| flow-v3 | 63 | 33 | 0 | 0 |
| heavy-v4 | 78 | 18 | 0 | 0 |

The stronger local result did not guarantee a win on the ladder. Early heavy-v4 sets included losses, so local results should not be treated as evidence of ranked qualification. The server's first short city smoke test reported a blocked share of 0.30. The local SDK identifies itself as s3.0.0 and the server reported s3.0.1.

## Public ladder status, 23 December 2026

The active heavy-v4 version has a rating of 1072; the active house-starter version has a rating of 843. The bot has recorded 118 controller games across its versions. The public match-history endpoint returned 43 ranked sets in its 100-entry response at this check. The bounty requires at least 100 ranked sets, so the set requirement is still unmet even though the current rating is higher. Recheck the live endpoints before relying on these numbers.

## Reproduce with Node.js 24

Download the [official simulator](https://api.battle.training/sdk/arena-sim.mjs) and [replay checker](https://api.battle.training/sdk/local-test.mjs) alongside these files. The simulator SHA-256 used here was `e1bb4b8845628237f9a420ae9f248d3b99ba227094936a4769385b6d78c8184a`. Check the version before comparing results. The scripts execute controller code locally.

```sh
node compare.mjs flow
node compare.mjs heavy
node local-test.mjs sol-heavy-controller.js --rules s3 --seeds 2 --vs brawler,holder,hunter,random
```

The last command uses the SDK's default terrain distribution. In that separate run heavy-v4 won 15 of 16 games with zero tick errors and 16 verified replays. The local tests do not count toward the ranked set requirement.

Source for public match data, retrieved 23 December 2026 — [battle.training open data](https://battle.training/data), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Heavy-v4 server version ID `ver_7e57f1a56587`.
