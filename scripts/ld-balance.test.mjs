import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { World } from '../src/game/world.js';
import { ItemDB } from '../src/game/itemdb.js';
import { heroBot } from '../src/game/tkbot.js';
import { LO } from '../src/game/do-toc-do.js';
import { eqtOk, lvAttrs } from '../src/game/vocong.js';

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));

let DX;
let baseP;

test.before(async () => {
  await ItemDB.load(async (p) => readJson(p));
  DX = readJson('assets/data/dong-xanh.json');
  const chr = readJson('assets/data/char.json');
  const skillsJson = readJson('assets/web/skill/skills.json');
  const vcJson = readJson('assets/web/vocong/vocong.json');
  baseP = {
    chr,
    factions: skillsJson.factions,
    skillDb: skillsJson.skills,
    vc: {
      sk: (id) => vcJson.sk[id],
      mi: (id) => vcJson.mi[id],
    },
    jx: {
      look: (x) => x,
    },
  };
});

function makeWorld(canSuc = true) {
  const w = Object.create(World.prototype);
  w.P = baseP;
  w.time = 0;
  w.tk = { loai: 'ld', local: true, canSuc, phe: 0, bots: new Map() };
  w.hero = heroBot(w.P, DX, 'kunlun', 'm', 100, 123);
  w.player = w.tkChiSo(w.hero).p;
  return w;
}

const sumSkills = (sk) => Object.values(sk || {}).reduce((a, v) => a + (v > 0 ? v : 0), 0);

const isFiniteDmg = (dmg) => {
  if (Array.isArray(dmg)) return dmg.length > 0 && dmg.every((v) => Number.isFinite(v)) && (dmg[0] + (dmg[1] ?? dmg[0])) > 0;
  return Number.isFinite(dmg) && dmg > 0;
};

test('tkTaoBot spawns valid deterministic bots for all LO factions without mutating hero', () => {
  const w = makeWorld(true);
  const heroSnap = JSON.stringify(w.hero);

  for (const fac of Object.keys(LO)) {
    const sex = fac === 'emei' || fac === 'cuiyan' ? 'f' : 'm';
    const row = [1, 'test', 1, fac, sex, 100, 44, 0, -1];
    const b1 = w.tkTaoBot(row, DX, 0, 0);
    const b2 = w.tkTaoBot(row, DX, 0, 0);

    assert.equal(b1.sex, sex, `${fac} sex`);
    assert.ok(b1.chieu && b1.chieu.id > 0, `${fac} real main attack`);
    assert.ok(Number.isFinite(b1.hpMax) && b1.hpMax > 0, `${fac} finite hpMax`);
    assert.ok(isFiniteDmg(b1.dmg), `${fac} finite dmg`);
    assert.deepEqual(b1.H.equip, b2.H.equip, `${fac} deterministic gear`);
    assert.ok(sumSkills(b1.H.skills) <= 99, `${fac} points <= 99`);
  }

  assert.equal(JSON.stringify(w.hero), heroSnap, 'no hero mutation');
});

test('tkTaoBot canSuc caps skill points to hero spent while non-canSuc keeps original', () => {
  const wCap = makeWorld(true);
  const firstSkill = Object.keys(wCap.hero.skills)[0];
  wCap.hero.skills = { [firstSkill]: 8 };
  wCap.player = wCap.tkChiSo(wCap.hero).p;
  const capped = wCap.tkTaoBot([1, 'test', 1, 'kunlun', 'm', 100, 44, 0, -1], DX, 0, 0);
  assert.equal(sumSkills(capped.H.skills), 8, 'reduced spent=8');

  const wOrig = makeWorld(false);
  wOrig.hero.skills = { [firstSkill]: 8 };
  wOrig.player = wOrig.tkChiSo(wOrig.hero).p;
  const orig = wOrig.tkTaoBot([1, 'test', 1, 'kunlun', 'm', 100, 44, 0, -1], DX, 0, 0);
  assert.ok(sumSkills(orig.H.skills) > 8, 'non-canSuc original');
  assert.ok(sumSkills(orig.H.skills) <= 99, 'non-canSuc points <= 99');
});

test('unarmed novice keeps a usable opponent, unrelated modes keep original build', () => {
  const w = makeWorld();
  Object.assign(w.hero, {equip:{}, looks:{}, skills:{}});
  w.player = w.tkChiSo(w.hero).p;
  const spawn = () => w.tkTaoBot([1,'test',1,'tianwang','m',100,44,0,-1], DX,0,0);
  const b = spawn();
  assert.deepEqual(Object.keys(b.H.equip), ['Weapon']);
  assert.equal(b.chieu.lv, 1);
  assert.equal(sumSkills(b.H.skills), 1);
  for (const mode of [{loai:'tk'}, {loai:'ld', local:false}]) {
    Object.assign(w.tk,mode);
    assert.deepEqual(spawn().H.equip,heroBot(w.P,DX,'tianwang','m',100,44).equip);
  }
});

test('90 cross-faction builds: compare hand damage and resistance-adjusted HP', () => {
  const w = makeWorld(), sex = f => ['emei','cuiyan'].includes(f) ? 'f' : 'm';
  const stats = b => w.voiPhanThan(b, () => {
    const [lo,hi] = w.handDamage(b.chieu.id);
    const taken = Object.values(b.res).reduce((sum,r)=>sum+100-r,0)/500;
    return [(lo+hi)/2, b.hpMax/taken];
  });
  const totals = [[0,0],[0,0]];
  let pairs = 0;
  for (const f of Object.keys(LO)) {
    w.tk.canSuc = false;
    const hero = w.tkTaoBot([1,'hero',0,f,sex(f),100,123,0,-1],DX,0,0);
    w.hero = hero.H; w.player = hero.p; w.vcSupport = hero.sup;
    const goal = stats(hero);
    for (const g of Object.keys(LO)) if (g !== f) {
      const row = [1,'test',1,g,sex(g),100,44+pairs++,0,-1];
      for (const i of [0,1]) {
        w.tk.canSuc = !!i;
        const b = w.tkTaoBot(row,DX,0,0);
        stats(b).forEach((v,j) => {
          assert.ok(Number.isFinite(v) && v >= 0, g);
          totals[i][j] += Math.abs(v-goal[j])/Math.max(1,v,goal[j]);
        });
      }
    }
  }
  console.log('pairs',pairs,'mean relative gaps [hand, effective HP]',totals.map(t=>t.map(v=>v/pairs)));
  assert.equal(pairs,90);
  assert.ok(totals[1][0]+totals[1][1] < totals[0][0]+totals[0][1]);
});

test('real skill 323: resistances reduce direct damage', t => {
  const w = makeWorld();
  const b = w.tkTaoBot([1,'test',1,'tianwang','m',100,44,0,-1],DX,0,0);
  const {s,id,lv} = b.chieu;
  assert.equal(id,323);
  t.mock.method(Math,'random',()=>0.01);
  const hit = r => w.voiPhanThan(b,()=>w.skDamage(s,lvAttrs(s,lv),{id,root:id,lv,ptA:b},
    {def:0,series:4,curse:[],res:{phys:r,fire:r,cold:r,poison:r,light:r}})).v;
  const raw = hit(0), resisted = hit(50);
  assert.ok(raw > resisted && resisted > 0);
  assert.ok(Math.abs(raw - 2 * resisted) <= 1);
});

test('attribute and skill budgets at level boundaries', () => {
  const w = makeWorld();
  for (const level of [1,10,30,80,120]) {
    w.hero = heroBot(w.P,DX,'kunlun','m',level,123);
    w.player = w.tkChiSo(w.hero).p;
    for (const fac of Object.keys(LO)) {
      const b = w.tkTaoBot([1,'test',1,fac,['emei','cuiyan'].includes(fac)?'f':'m',level,44,0,-1],DX,0,0);
      assert.equal(Object.values(b.H.attr).reduce((x,y)=>x+y,0),5*(level-1));
      assert.ok(sumSkills(b.H.skills)<=level-1);
      if(level>=10) assert.ok(b.chieu,`${fac} ${level}`);
    }
  }
});

test('tkTaoBot builds legal opener and distinct follow-up ldKit in practice across all ten factions', () => {
  const w = makeWorld(true);
  w.hero = heroBot(w.P, DX, 'kunlun', 'm', 120, 123);
  w.player = w.tkChiSo(w.hero).p;
  const heroSpent = sumSkills(w.hero.skills);

  for (const fac of Object.keys(LO)) {
    const sex = fac === 'emei' || fac === 'cuiyan' ? 'f' : 'm';
    const b = w.tkTaoBot([1, 'test', 1, fac, sex, 120, 44, 0, -1], DX, 0, 0);
    assert.ok(b.ldKit && Array.isArray(b.ldKit.open) && Array.isArray(b.ldKit.secondary), `${fac} ldKit`);
    assert.ok(b.ldKit.open.length > 0, `${fac} opener`);
    assert.ok(b.ldKit.secondary.length > 0, `${fac} follow-up`);

    const openIds = new Set(b.ldKit.open.map((x) => x.id));
    const secIds = new Set(b.ldKit.secondary.map((x) => x.id));
    assert.equal(openIds.size, b.ldKit.open.length, `${fac} unique open`);
    assert.equal(secIds.size, b.ldKit.secondary.length, `${fac} unique secondary`);
    for (const id of openIds) assert.ok(!secIds.has(id), `${fac} distinct companion ${id}`);

    for (const entry of [...b.ldKit.open, ...b.ldKit.secondary]) {
      assert.ok(entry.id > 0 && entry.lv > 0 && entry.s && entry.k, `${fac} entry shape`);
      assert.equal(entry.lv, b.H.skills[entry.id], `${fac} learned lv ${entry.id}`);
      assert.ok(eqtOk(entry.s, b.wk), `${fac} legal eqt ${entry.id}`);
    }
    assert.ok(sumSkills(b.H.skills) <= heroSpent && sumSkills(b.H.skills) <= 119, `${fac} budget`);
  }

  for (const mode of [{ loai: 'tk' }, { loai: 'ld', local: false }, { loai: 'ld', local: true, canSuc: false }]) {
    Object.assign(w.tk, mode);
    const b = w.tkTaoBot([1, 'test', 1, 'kunlun', 'm', 120, 44, 0, -1], DX, 0, 0);
    assert.equal(b.ldKit ?? null, null, `${mode.loai} local=${mode.local} canSuc=${mode.canSuc} no ldKit`);
  }
});

test('tkLdBuff applies timed HP-cost buff on hit frame without stacking and restores stats on expiry', () => {
  const w = makeWorld(true);
  w.map = { clear: () => true };
  w.vfxAt = () => {};

  const b = w.tkTaoBot([1, 'test', 1, 'tianwang', 'm', 120, 44, 0, -1], DX, 0, 0);
  const buff = (b.ldBuffs || []).find((x) => x.id === 42 || x.id === 33);
  assert.ok(buff, 'tianwang learned buff 42 or 33');
  b.ldBuffs = [buff];

  b.hp = b.hpMax;
  b.mp = b.mpMax;
  const origP = b.p;
  const origCd = b.p.cd;
  const origDef = b.def;
  const origRes = { ...b.res };
  const hpBefore = b.hp;
  const mpBefore = b.mp;
  const target = { x: b.x + 400, y: b.y, hp: 1000, tkPhe: b.tkPhe === 0 ? 1 : 0, hideUntil: 0 };

  assert.equal(w.tkLdBuff(b, target), true, 'starts casting timed buff');
  assert.equal(b.p.buffs.size, 0, 'no buffs before hit frame e.don()');
  assert.equal(b.bl ?? null, null, 'no bl before e.don()');
  assert.equal(b.hp, hpBefore, 'HP unchanged before e.don()');
  assert.equal(b.mp, mpBefore, 'MP unchanged before e.don()');

  b.don();
  assert.ok(b.hp < hpBefore, 'HP cost paid at hit frame');
  assert.equal(b.mp, mpBefore, 'MP not spent for HP-cost buff');
  assert.equal(b.p.buffs.size, 1, 'buff active after e.don()');
  assert.deepEqual(b.bl, [buff.id], 'bl reflects active buff');
  assert.equal(b.p, origP, 'original p identity preserved');
  assert.equal(b.p.cd, origCd, 'original CD identity preserved');

  assert.equal(w.tkLdBuff(b, target), false, 'active buff not re-selected');
  assert.equal(b.p.buffs.size, 1, 'buff does not stack');

  w.time = b.B.buaHet[buff.id];
  w.tkLdBuffStats(b);
  assert.equal(b.p.buffs.size, 0, 'buff removed on expiry');
  assert.equal(b.bl ?? null, null, 'bl cleared on expiry');
  assert.equal(b.p, origP, 'original p identity preserved after expiry');
  assert.equal(b.p.cd, origCd, 'original CD identity preserved after expiry');
  assert.equal(b.def, origDef, 'def restored after expiry');
  assert.deepEqual(b.res, origRes, 'res restored after expiry');
});

test('kunlun lvl121 vs emei lvl121: scripted fire/misStep/skDamage baseline, evasion reduction, 80% player HP, and opt-out scope', (t) => {
  t.mock.method(Math, 'random', () => 0.01);
  const dt = 1 / 18;

  const setupMatch = (tkOverrides = {}, maxHp = 0, sample = -1) => {
    const w = makeWorld(true);
    Object.assign(w.tk, {
      loai: 'ld',
      local: true,
      canSuc: true,
      chu: true,
      xem: false,
      phe: 0,
      hs: 1,
      tri: 3,
      bots: new Map(),
      nguoi: new Map(),
      ...tkOverrides,
    });
    w.P = {
      ...baseP,
      vc: { ...baseP.vc, sound: () => null },
      audio: { play() {}, missile() {} },
    };
    w.map = {
      w: 2000,
      h: 2000,
      walkable: () => true,
      clear: () => true,
      nhayQua: () => true,
      vung: () => 0,
      path: (_x, _y, x, y) => [[x, y]],
    };
    w.dev = {};
    w.vfxAt = () => {};
    w.text = () => {};
    w.setAct = (e, act) => { if (e.act !== act) { e.act = act; e.t = 0; } };
    w.mis = [];

    w.hero = heroBot(w.P, DX, 'kunlun', 'm', 121, 123);
    w.hero.skills[169] = w.hero.skills[182] = 20;
    const chi = w.tkChiSo(w.hero);
    w.player = Object.assign(chi.p, { x: 400, y: 400, hp: chi.p.hpMax, alive: true, radius: 14 });
    w.vcSupport = chi.sup;
    w.wk = chi.wk;

    const b = w.tkTaoBot([1, 'emei-121', 1, 'emei', 'f', 121, 44, maxHp, sample], DX, 560, 400);
    w.tk.bots.set(b.tkb, b);
    return { w, b };
  };

  const runScripted = (proactive, id = 169, pt = [560, 400], fireTimes = [0, 12, 24]) => {
    const { w, b } = setupMatch();
    if (!proactive) w.tkLdEvade = () => false;
    const x0 = b.x;
    const y0 = b.y;
    let hits = 0, damage = 0;
    let sawTkADefault = false, preHitEvade = false;
    const startHp = b.hp;

    for (let frame = 0; frame < 60; frame++) {
      w.time += dt;
      if (fireTimes.includes(frame)) {
        w.fire(id, 20, { root: id, x: w.player.x, y: w.player.y, tgt: b, pt });
        const last = w.mis[w.mis.length - 1];
        if (last?.src?.tkA && last.src.tkA.phe === w.tk.phe && last.src.tkA.ref === '') {
          sawTkADefault = true;
        }
      }
      b.t += dt;
      w.tkNao(b, dt);
      if (frame < (fireTimes[1] ?? 60) && !hits && b.B.ldRet?.danger && (b.x !== x0 || b.y !== y0)) preHitEvade = true;
      const hpBefore = b.hp;
      for (const m of w.mis) w.misStep(m, 1);
      w.mis = w.mis.filter((m) => !m.done);
      if (b.hp < hpBefore) { hits++; damage += hpBefore - b.hp; }

    }

    return {
      hits,
      damage,
      distMoved: Math.hypot(b.x - x0, (b.y - y0) * 2),
      sawTkADefault, preHitEvade,
      hpMax: b.hpMax, startHp,
      playerHpMax: w.player.hpMax,
      baseHpMax: w.tkChiSo(b.H, false).p.hpMax,
    };
  };

  const base = runScripted(false);
  const evade = runScripted(true);

  assert.equal(base.sawTkADefault, true, 'fire() must default src.tkA to { phe, ref: "" }');
  assert.ok(base.hits > 0 && base.damage > 0, 'baseline without evade must land real hits');
  assert.equal(evade.preHitEvade, true, 'bot must move before first HP loss');
  console.log('Kunlun 121 vs Emei 121 (reactive only vs proactive)', {base, evade});
  assert.ok(evade.distMoved > 10, 'evasion must move bot trajectory');
  assert.ok(evade.hits < base.hits, 'evasion must reduce hit count');
  assert.ok(evade.damage < base.damage, 'evasion must reduce HP loss');
  assert.equal(base.hpMax, Math.max(1, Math.round(base.playerHpMax * 1.5)), 'practice ld bot must have 150% player hpMax');

  assert.equal(base.startHp, base.hpMax);
  const areaBase = runScripted(false, 182, [504, 424], [0]);
  const areaEvade = runScripted(true, 182, [504, 424], [0]);
  console.log('Ngũ Lôi Chánh Pháp', { areaBase, areaEvade });
  assert.ok(areaBase.hits > 0 && areaBase.damage > 0, 'delayed lightning hits without proactive escape');
  assert.equal(areaEvade.preHitEvade, true, 'bot exits before delayed lightning connects');
  assert.equal(areaEvade.hits, 0);

  const { w, b } = setupMatch();
  w.fire(169, 20, { root: 169, x: w.player.x, y: w.player.y, tgt: b, pt: [b.x, b.y] });
  const shot = w.mis[0], ownSide = shot.src.tkA.phe;
  shot.src.tkA.phe = b.tkPhe;
  assert.equal(w.tkLdEvade(b, dt), false, 'ignore friendly shots');
  shot.src.tkA.phe = ownSide;
  shot.hit.set(b, 0);
  assert.equal(w.tkLdEvade(b, dt), false, 'ignore spent single-hit shots');
  shot.hit.clear();
  w.map.clear = w.map.nhayQua = () => false;
  const don = () => {};
  b.don = don;
  assert.equal(w.tkLdEvade(b, dt), false, 'no traversable escape');
  assert.equal(b.don, don, 'unreachable escape does not cancel attack');
  for (let i = 0; i < 12 && !b.B.ldRet; i++) w.misStep(shot, 1);
  assert.ok(b.hp < b.hpMax && b.B.ldRet?.queued && !b.B.ldRet.danger, 'real hit still queues reactive retreat');

  const spectator = setupMatch({ xem: true }).b;
  assert.equal(spectator.hpMax, spectator.p.hpMax);
  const sample = setupMatch({ mauBot: [heroBot(baseP, DX, 'emei', 'f', 121, 44)] }, 0, 0).b;
  assert.equal(sample.hpMax, sample.p.hpMax);
  const pinned = setupMatch({}, 2300).b;
  assert.equal(pinned.hpMax, 2300);
  assert.equal(pinned.hp, 2300);

  w.player.hpMax = 20000;
  w.player.hp = 5000;
  const wounded20k = w.tkTaoBot([2, 'emei-20k', 1, 'emei', 'f', 121, 44, 0, -1], DX, 560, 400);
  assert.equal(wounded20k.hpMax, 30000, '20k wounded player creates 30k bot');
  assert.equal(wounded20k.hp, 30000);
  w.player.hpMax = 5000;
  assert.equal(wounded20k.hpMax, 30000, 'bot hpMax snapshot stays fixed when player hpMax changes');
  assert.equal(wounded20k.hp, 30000);

  for (const [playerMax, expected] of [[1, 2], [3, 5]]) {
    w.player.hpMax = playerMax;
    const rounded = w.tkTaoBot([3, `emei-r-${playerMax}`, 1, 'emei', 'f', 121, 44, 0, -1], DX, 560, 400);
    assert.equal(rounded.hpMax, expected, `player hpMax=${playerMax} rounds to ${expected}`);
  }

  for (const badMax of [0, -100, Number.NaN]) {
    w.player.hpMax = badMax;
    const fallback = w.tkTaoBot([4, 'emei-fallback', 1, 'emei', 'f', 121, 44, 0, -1], DX, 560, 400);
    const fallbackBase = w.tkChiSo(fallback.H, false).p.hpMax;
    assert.equal(fallback.hpMax, Math.round(fallbackBase * 1.25), `invalid player hpMax=${badMax} falls back to +25% HP`);
    assert.equal(fallback.hp, fallback.hpMax);
  }

  for (const mode of [{ loai: 'tk' }, { loai: 'ld', local: false }, { loai: 'ld', local: true, canSuc: false }]) {
    const { w, b } = setupMatch(mode);
    const baseHpMax = w.tkChiSo(b.H, false).p.hpMax;
    assert.equal(b.ldKit ?? null, null, `${mode.loai} local=${mode.local} canSuc=${mode.canSuc} no ldKit`);
    assert.equal(b.hpMax, baseHpMax, `${mode.loai} local=${mode.local} canSuc=${mode.canSuc} no +25% HP`);
    w.fire(85, 20, { root: 85, x: w.player.x, y: w.player.y, tgt: b, pt: [b.x, b.y] });
    for (let frame = 0; frame < 20; frame++) {
      w.time += dt;
      for (const m of w.mis) w.misStep(m, 1);
      w.mis = w.mis.filter((m) => !m.done);
      b.t += dt;
      w.tkNao(b, dt);
    }
    assert.equal(b.B.ldRet ?? null, null, `${mode.loai} local=${mode.local} canSuc=${mode.canSuc} no ldRet`);
    assert.equal(b.jump ?? null, null, `${mode.loai} local=${mode.local} canSuc=${mode.canSuc} no jump`);
  }
});
