// Quyết định chiến thuật cho bot luyện tập (thuần JS, không import)
const FAC = {
  shaolin:  { agg: 0.78, bait: 0.22, kite: 0.10 },
  tianwang: { agg: 0.85, bait: 0.15, kite: 0.05 },
  tangmen:  { agg: 0.45, bait: 0.40, kite: 0.85 },
  wudu:     { agg: 0.55, bait: 0.48, kite: 0.70 },
  emei:     { agg: 0.40, bait: 0.30, kite: 0.65 },
  cuiyan:   { agg: 0.72, bait: 0.45, kite: 0.40 },
  gaibang:  { agg: 0.76, bait: 0.32, kite: 0.28 },
  tianren:  { agg: 0.65, bait: 0.42, kite: 0.45 },
  wudang:   { agg: 0.50, bait: 0.35, kite: 0.75 },
  kunlun:   { agg: 0.55, bait: 0.44, kite: 0.70 }
};

function pickStyle() {
  const r = Math.random();
  if (r < 0.25) return 'aggressive';
  if (r < 0.60) return 'tactical';
  if (r < 0.80) return 'defensive';
  return 'tricky';
}

function randInt(a, b) {
  return a + Math.floor(Math.random() * (b - a + 1));
}

// Gọi trước CC để khởi tạo pk và ghi nhận mất máu liên tục
export function ldObserve(e, t) {
  const B = e.B || (e.B = {});
  let pk = B.pk;
  if (!pk) {
    pk = B.pk = {
      style: pickStyle(),
      side: Math.random() < 0.5 ? 1 : -1,
      vx: 0, vy: 0, until: 0,
      mx: null, my: null, mt: t,
      lastHp: e.hp, drops: [],
      emg: null, dodgeCd: 0,
      nextDec: 0, lastAct: 'chase',
      mAct: '', punishUntil: 0,
      stepAtkN: e.atkN || 0, stepEvery: randInt(1, 3)
    };
  }
  if (pk.emg && t > pk.emg.expAt) pk.emg = null;
  const loss = (pk.lastHp - e.hp) / Math.max(1, e.hpMax);
  pk.lastHp = e.hp;
  if (!(loss > 0)) return pk;
  pk.drops.push({ t, loss });
  while (t - pk.drops[0].t > 2) pk.drops.shift();
  let recent = 0, total = 0, hits = 0;
  for (const d of pk.drops) {
    total += d.loss;
    if (t - d.t <= 1) { recent += d.loss; hits++; }
  }
  if (total >= .30 || recent >= .15 || hits >= 2) {
    const readyAt = pk.emg?.readyAt ?? Math.max(pk.dodgeCd, t + .15 + Math.random() * .2);
    pk.emg = { act: total >= .30 ? 'retreat' : 'dodge', readyAt, expAt: t + 2 };
  }
  return pk;
}

export function ldPlan(e, m, t) {
  const p = e.B.pk;
  if (p.emg && t >= p.emg.readyAt) {
    const act = p.emg.act;
    p.emg = null;
    p.drops.length = 0;
    p.dodgeCd = t + (act === 'retreat' ? 1.65 : 1.25);
    p.nextDec = t + .2;
    p.lastAct = 'counter';
    return act;
  }
  if (t < p.until || (p.mustStrike && (e.atkN || 0) === p.stepAtkN)) return 'counter';
  if (t < p.nextDec) return p.lastAct;
  p.nextDec = t + .15 + Math.random() * .15;
  const dt = t - p.mt;
  const track = p.mx !== null && dt > 0 && dt < 1;
  p.vx = track ? (m.x - p.mx) / dt : 0;
  p.vy = track ? (m.y - p.my) / dt : 0;
  p.mx = m.x; p.my = m.y; p.mt = t;
  if (p.mAct === 'attack' && m.act !== 'attack') p.punishUntil = t + .45;
  p.mAct = m.act;
  const f = FAC[e.fac] || FAC.shaolin;
  const dx = m.x - e.x, dy = 2 * (m.y - e.y), d = Math.hypot(dx, dy) || 1;
  const range = e.tam + (m.radius || 14), near = d <= range;
  const closing = -(p.vx * dx + 2 * p.vy * dy) / d;
  const hp = e.hp / e.hpMax, weak = m.hp <= m.hpMax * .2;
  const caution = hp < .2 ? .35 : hp < .4 ? .23 : hp < .6 ? .12 : hp < .8 ? .05 : 0;
  const pressure = f.agg + (p.style === 'aggressive' ? .2 : p.style === 'defensive' ? -.15 : 0) - caution;
  const n = e.atkN || 0;
  const scores = {
    attack: near ? .55 + pressure * .35 : 0,
    chase: near ? 0 : .8,
    finish: weak && near ? 1.2 : 0,
    counter: t < p.punishUntil && near ? 1 : 0,
    retreat: hp < .2 && near && !weak ? .88 : 0,
    step: near && n - p.stepAtkN >= p.stepEvery ? .91 : 0,
    dodge: m.act === 'attack' && d < range * 1.2 && Math.random() > pressure ? .84 : 0,
    kite: e.xa && d < range * (.35 + .42 * f.kite) ? .28 + .55 * f.kite + caution + (closing > 50 ? .16 : 0) : 0,
    bait: !weak && d > range * .65 && d < range * 1.15 && Math.random() < f.bait * (p.style === 'tricky' ? .6 : .18) ? .86 : 0
  };
  let best = 'attack';
  for (const k in scores) if (scores[k] > scores[best]) best = k;
  p.lastAct = best;
  return best;
}

// Bước ngắn theo tọa độ logic (trục y nhân đôi), không đổi tốc độ hay cắt hoạt ảnh.
export function ldMove(w, e, m, act) {
  const b = e.B, p = b.pk, t = w.time;
  const dx = m.x - e.x, dy = (m.y - e.y) * 2, d = Math.hypot(dx, dy);
  const range = e.tam + (m.radius || 14);
  if (act === 'attack' || act === 'counter' || act === 'finish') return false;
  const chase = act === 'chase';
  if (chase && (d <= range + 20 || Math.hypot(p.vx, p.vy * 2) < 35)) return false;
  const angle = chase ? Math.atan2(dy + .25 * p.vy * 2, dx + .25 * p.vx) : Math.atan2(dy, dx);
  const turn = act === 'step' ? 1.2 : act === 'dodge' ? 1.68 : 2.35;
  const length = chase ? Math.min(48, d - range + 8) : act === 'retreat' ? 120 : act === 'step' ? Math.min(55, range * .55) : 78;
  // Thử cả hai phía và bước ngắn khi sát tường. Không băng qua vùng sát thương.
  for (const r of [length, length * .55]) for (const a of chase ? [0] : [turn * p.side, -turn * p.side, 1.5, -1.5]) {
    const x = e.x + Math.cos(angle + a) * r, y = e.y + Math.sin(angle + a) * r / 2;
    if (!w.map.walkable(x, y) || !w.map.clear(e.x, e.y, x, y)) continue;
    if (w.tkTrongVung(x, y, e.tkPhe) || w.tkTrongVung((x + e.x) / 2, (y + e.y) / 2, e.tkPhe)) continue;
    b.buoc = [x, y];
    b.buocT = t + Math.min(1, r / Math.max(1, e.toc) + .1);
    if (!chase) {
      p.side = Math.random() < .65 ? -p.side : p.side;
      p.until = b.buocT + (e.xa ? .72 : 1.25);
      p.mustStrike = true;
      p.stepAtkN = e.atkN || 0;
      p.stepEvery = randInt(1, 3);
    }
    p.lastAct = 'attack';
    return true;
  }
  p.lastAct = 'attack';
  return false;
}
