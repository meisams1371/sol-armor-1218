import {readFileSync} from 'node:fs';
import {runMatch, makeHouseBot, RULES_S3} from './arena-sim.mjs';

// Use the live ladder's terrain weights with the bundled Season 3 simulator.
const rules = {...RULES_S3, urban: {...RULES_S3.urban, families: [['nature',7],['city',2],['bridge',1]]}};
const label = process.argv[2];
if (!['heavy','flow'].includes(label)) throw Error('Expected heavy or flow');
const source = readFileSync(new URL(`sol-${label}-controller.js`, import.meta.url),'utf8');
const summary = {label, games:0, wins:0, losses:0, draws:0, refused:{}, opponents:{}};
for (const style of ['brawler','holder','hunter','random']) {
  let wins = 0;
  for (let i=101; i<=112; i++) for (const side of [0,1]) {
    const seed = Math.imul(i,2654435761) >>> 0;
    new Function(source)();
    const me = globalThis.controller;
    const house = makeHouseBot({style,seed:7});
    const r = runMatch(seed, side ? house : me, side ? me : house, {
      rules, onTick(_st,events) {
        for (const e of events) if (e.side===side && e.kind==='refused') {
          summary.refused[e.reason] = (summary.refused[e.reason] || 0) + 1;
        }
      }
    });
    summary.games++;
    if (r.final.winner===side) { summary.wins++; wins++; }
    else if (r.final.winner===1-side) summary.losses++;
    else summary.draws++;
  }
  summary.opponents[style]=wins;
}
console.log(summary);
