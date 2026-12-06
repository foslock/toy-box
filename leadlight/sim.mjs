// Headless check: every window builds, starts unsolved, and is solved by its own answer.
//   node leadlight/sim.mjs
import * as G from './game.js';

let bad = 0;
for (let i = 0; i < G.LEVELS; i++) {
  const t0 = performance.now();
  const lv = G.level(i);
  const dt = performance.now() - t0;
  const st = G.newState(lv);
  const r0 = G.trace(lv, st.pieces), nT = G.targetCount(lv);
  const rs = G.trace(lv, lv.solution);
  const startOk = !G.solved(lv, r0), solOk = G.solved(lv, rs);
  // follow the hints from the start until solved
  let steps = 0;
  while (!G.solved(lv, G.trace(lv, st.pieces)) && steps < 60) {
    const h = G.hint(st);
    if (!h) break;
    if (h.type === 'flip') h.piece.o = h.slot.o;
    else { G.moveTo(st, h.piece, h.slot.x, h.slot.y); if (h.piece.k !== 'filter') h.piece.o = h.slot.o; }
    steps++;
  }
  const hintOk = G.solved(lv, G.trace(lv, st.pieces));
  const pcs = lv.solution.length;
  console.log(`${String(i + 1).padStart(2)} ${G.nameOf(i).padEnd(14)} ${lv.w}x${lv.h} pieces ${pcs} targets ${nT} start ${G.satisfied(lv, r0)}/${nT} hint-steps ${steps} ${dt.toFixed(0)}ms ${startOk && solOk && hintOk ? 'ok' : 'BAD'}`);
  if (!(startOk && solOk && hintOk)) bad++;
}
console.log(bad ? bad + ' bad' : 'all good');
process.exit(bad ? 1 : 0);
