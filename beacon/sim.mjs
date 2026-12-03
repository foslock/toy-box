// Headless balance check: a keeper bot plays every night on many seeds.
//   node beacon/sim.mjs [games] [bot: good|sloppy|sweep|dark] [H]
import { newGame, step, newBot, botInput, NIGHTS } from './game.js';

const games = +process.argv[2] || 24, kind = process.argv[3] || 'good', H = +process.argv[4] || 800;
const bots = {
  good: (i) => newBot(500 + i, { react: .22, noise: .04 }),
  sloppy: (i) => newBot(500 + i, { react: .55, noise: .12, horn: false }),
  sweep: (i) => newBot(500 + i, { sweep: 1 }),
  dark: () => null,
};
const dt = 1 / 30;
for (let n = 0; n < NIGHTS.length; n++) {
  const rows = [];
  for (let i = 0; i < games; i++) {
    const g = newGame({ night: n, seed: 100 + i * 17, H });
    const b = bots[kind](i);
    let guard = 0, spawned = 0;
    while (!g.over && guard++ < 30 * 400) {
      step(g, dt, b ? botInput(g, b, dt) : {});
      for (const e of g.events) if (e.type === 'spawn') spawned++;
      g.events.length = 0;
    }
    rows.push({ over: g.over, wrecks: g.wrecks, home: g.home, spawned, t: g.t });
  }
  const pass = rows.filter(r => r.over === 'dawn').length;
  const q = (f, p) => { const a = rows.map(r => r[f]).sort((x, y) => x - y); return a[Math.floor(p * (a.length - 1))]; };
  const wh = [0, 1, 2, 3].map(w => rows.filter(r => r.wrecks === w).length);
  console.log(`${NIGHTS[n].name.padEnd(18)} pass ${pass}/${games}  wrecks0..3 ${wh.join('/')}  home p50 ${q('home', .5)}  boats p50 ${q('spawned', .5)}  t p50 ${q('t', .5).toFixed(0)}`);
}
