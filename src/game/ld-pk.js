// Quyết định chiến thuật cho bot luyện tập (thuần JS, không import)
export function ldProfile(e) {
  const fac = e?.fac || 'shaolin';
  const s = e?.chieu?.s;
  const eqt = s?.eqt;
  const phys = !!s?.phys;
  const tam = e?.tam || 65;
  const mobile = !!(e?.nguaDanh || e?.xa || tam >= 120);
  switch (fac) {
    case 'shaolin':
      return mobile
        ? { id: 'shaolin_mobile', agg: 0.74, bait: 0.28, kite: 0.25, holdDist: 0, burst: 0.10 }
        : { id: 'shaolin_press', agg: 0.84, bait: 0.18, kite: 0.05, holdDist: 0, burst: 0.12 };
    case 'tianwang':
      return tam >= 110
        ? { id: 'tianwang_reach', agg: 0.82, bait: 0.24, kite: 0.18, holdDist: 0, burst: 0.12 }
        : { id: 'tianwang_press', agg: 0.90, bait: 0.14, kite: 0.04, holdDist: 0, burst: 0.15 };
    case 'tangmen':
      if (eqt === 101) return { id: 'tangmen_phidao', agg: 0.62, bait: 0.42, kite: 0.62, holdDist: 0.42, burst: 0.18 };
      if (eqt === 102) return { id: 'tangmen_tutien', agg: 0.42, bait: 0.36, kite: 0.90, holdDist: 0.65, burst: 0.08 };
      return { id: 'tangmen_phitieu', agg: 0.50, bait: 0.40, kite: 0.78, holdDist: 0.52, burst: 0.12 };
    case 'wudu':
      return { id: 'wudu_poison', agg: 0.54, bait: 0.48, kite: 0.74, holdDist: 0.55, burst: 0.10, poisonKite: true };
    case 'emei':
      return eqt === 0
        ? { id: 'emei_sword', agg: 0.52, bait: 0.34, kite: 0.55, holdDist: 0.38, burst: 0.10 }
        : { id: 'emei_palm', agg: 0.40, bait: 0.30, kite: 0.72, holdDist: 0.58, burst: 0.06 };
    case 'cuiyan':
      return { id: 'cuiyan_burst', agg: 0.74, bait: 0.46, kite: 0.48, holdDist: 0.35, burst: 0.22 };
    case 'gaibang':
      return eqt === 2
        ? { id: 'gaibang_staff', agg: 0.80, bait: 0.34, kite: 0.24, holdDist: 0.20, burst: 0.16 }
        : { id: 'gaibang_palm', agg: 0.70, bait: 0.32, kite: 0.44, holdDist: 0.42, burst: 0.14 };
    case 'tianren':
      return eqt === 3 || (phys && eqt !== 1)
        ? { id: 'tianren_spear', agg: 0.76, bait: 0.36, kite: 0.28, holdDist: 0.22, burst: 0.18 }
        : { id: 'tianren_fire', agg: 0.60, bait: 0.45, kite: 0.56, holdDist: 0.48, burst: 0.10 };
    case 'wudang':
      return eqt === 0 || phys
        ? { id: 'wudang_sword', agg: 0.64, bait: 0.40, kite: 0.52, holdDist: 0.35, burst: 0.15 }
        : { id: 'wudang_qi', agg: 0.46, bait: 0.35, kite: 0.80, holdDist: 0.60, burst: 0.08 };
    case 'kunlun':
      return eqt === 1 || phys
        ? { id: 'kunlun_blade', agg: 0.66, bait: 0.42, kite: 0.54, holdDist: 0.38, burst: 0.16 }
        : { id: 'kunlun_sword', agg: 0.50, bait: 0.44, kite: 0.76, holdDist: 0.58, burst: 0.10 };
    default:
      return { id: 'default', agg: 0.78, bait: 0.22, kite: 0.10, holdDist: 0, burst: 0 };
  }
}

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
      mAct: '', punishUntil: 0, stepCd: 0,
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
  const ended = p.mAct === 'attack' && m.act !== 'attack';
  if (ended) {
    p.repeatUntil = t - (p.lastAttackEnd ?? -Infinity) <= 1 ? t + 1.5 : t;
    p.lastAttackEnd = t;
  }
  const repetition = Math.max(0, ((p.repeatUntil ?? t) - t) / 1.5);
  if (ended) p.punishUntil = t + .45 + .08 * repetition;
  p.mAct = m.act;
  const f = ldProfile(e);
  const dx = m.x - e.x, dy = 2 * (m.y - e.y), d = Math.hypot(dx, dy) || 1;
  const range = e.tam + (m.radius || 14), near = d <= range;
  const closing = -(p.vx * dx + 2 * p.vy * dy) / d;
  const hp = e.hp / e.hpMax, weak = m.hp <= m.hpMax * .2;
  const c = e.chieu, costs = c?.s?.lv?.skill_cost_v;
  const cost = costs?.[Math.min(costs.length, c.lv) - 1]?.[0] || 0;
  const ready = !c || ((e.p?.cd?.[c.id] || 0) <= t && (!cost || e.mp >= cost));
  const inMelee = !e.xa && near;
  const poisoned = !!(m.poison && m.poison.until > t);
  const caution = hp < .2 ? .35 : hp < .4 ? .23 : hp < .6 ? .12 : hp < .8 ? .05 : 0;
  const pressure = f.agg + (p.style === 'aggressive' ? .2 : p.style === 'defensive' ? -.15 : 0) - caution;
  const n = e.atkN || 0;
  const commit = (ready ? .12 + (f.burst || 0) : -.08);
  const enemyCast = m.act === 'attack' && d < range * 1.25 && t >= (p.stepCd || 0);
  const kiteRange = range * Math.max(.35 + .42 * f.kite, f.holdDist || 0);
  const scores = {
    attack: near ? .55 + pressure * .35 + (ready ? .08 : 0) : 0,
    chase: near ? 0 : .8,
    finish: weak && near ? 1.2 + (ready ? .15 : 0) : 0,
    counter: t < p.punishUntil && near ? 1 + commit : 0,
    retreat: hp < .2 && near && !weak ? .88 : 0,
    // Cận chiến đã vào tầm: đánh trước, không tự lách khỏi tầm khi còn chiêu.
    step: near && !(inMelee && ready) && n - p.stepAtkN >= p.stepEvery ? .91 : 0,
    dodge: enemyCast && !weak && !(inMelee && ready) && Math.random() > pressure * .75 - .08 * repetition ? .84 + (ready ? 0 : .10) : 0,
    kite: e.xa && (d < kiteRange || (f.poisonKite && poisoned && !weak && d < range * .82)) ? .28 + .55 * f.kite + caution + (closing > 50 ? .16 : 0) + (f.poisonKite && poisoned ? .22 : 0) + (!ready && f.burst ? .14 : 0) : 0,
    bait: !weak && !(inMelee && ready) && d > range * .65 && d < range * 1.15 && Math.random() < f.bait * (p.style === 'tricky' ? .6 : .18) ? .86 : 0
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
      if (act === 'dodge' || act === 'step') p.stepCd = t + 1.1;
    }
    p.lastAct = 'attack';
    return true;
  }
  p.lastAct = 'attack';
  return false;
}
