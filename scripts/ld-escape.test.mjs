import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { installTkBot } from '../src/game/tkbot.js';
import { LD_COMBOS } from '../src/game/ld-combo.js';
import { KC_PHI } from '../src/game/vocong.js';

const skillsJson = JSON.parse(readFileSync('assets/web/skill/skills.json', 'utf8'));
const skillDb = skillsJson.skills;

function makeWorld(opts = {}) {
  const map = opts.map ?? {
    walkable: () => true,
    clear: () => true,
    path: (_x, _y, x, y) => [[x, y]],
    nhayQua: () => true,
    vung: () => 0,
  };
  const player = opts.player ?? {
    x: 150,
    y: 100,
    hp: 1000,
    hpMax: 1000,
    radius: 14,
    res: {},
    def: 0,
    tkBua: [],
  };
  const tk = {
    loai: 'ld',
    local: true,
    canSuc: true,
    xem: false,
    hoa: false,
    chu: true,
    phe: 0,
    hs: 1,
    tri: 3,
    bots: new Map(),
    nguoi: new Map(),
    ...opts.tk,
  };

  class FakeWorld {
    constructor() {
      this.time = 10;
      this.player = player;
      this.hero = { series: 0, lvl: 80, name: 'hero' };
      this.tk = tk;
      this.P = { skillDb, vc: { sk: () => ({ anim: 0, form: 0, tpc: 18 }) }, audio: { missile() {} } };
      this.map = map;
      this._stunned = false;
      this.fired = [];
    }
    mobTick() { return this._stunned; }
    mobMod() { return 0; }
    mobSpeedK() { return 1; }
    setAct(e, act) { if (e.act !== act) { e.act = act; e.t = 0; } }
    text() {}
    skMsg() {}
    mobAtkK() { return 1; }
    zoneReach() { return null; }
    skRange() { return 120; }
    vfxAt() {}
    fire(id, lv, fireOpts) { this.fired.push({ id, lv, opts: fireOpts }); }
    skDamage() { return { miss: false, v: 25 }; }
    guard() {}
    hit(_src, target, r) { if (!r.miss && !r.none && r.v > 0) target.hp = Math.max(0, target.hp - r.v); }
    tkThucThe() { return null; }
    phanDon() {}
    follow(e, path, speed, dt) {
      if (!path || !path.length) return true;
      const [tx, ty] = path[0];
      const dx = tx - e.x;
      const dy = (ty - e.y) * 2;
      const d = Math.hypot(dx, dy);
      const step = speed * dt;
      if (d <= step || d < 1e-6) {
        e.x = tx;
        e.y = ty;
        path.shift();
        return path.length === 0;
      }
      e.x += (dx / d) * step;
      e.y += ((dy / d) * step) / 2;
      return false;
    }
    jumpTick(e, dt) {
      const J = e.jump;
      if (!J) return;
      if (e.hp <= 0 || (J.map && J.map !== this.map)) { e.jump = null; return; }
      J.t += dt;
      const k = Math.min(J.t, J.dur);
      e.x = J.x0 + J.ux * J.v * k;
      e.y = J.y0 + J.uy * J.v * k;
      if (J.t >= J.dur) {
        e.jump = null;
        if (e.act === 'jump') this.setAct(e, 'stand');
      }
    }
  }

  installTkBot(FakeWorld);
  return new FakeWorld();
}

function makeBot(w, opts = {}) {
  const openId = LD_COMBOS.shaolin.open[0];
  const followId = LD_COMBOS.shaolin.secondary[0];
  const openSkill = { id: openId, lv: 20, s: skillDb[openId], k: { anim: 0, form: 0, tpc: 18 } };
  const followSkill = { id: followId, lv: 20, s: skillDb[followId], k: { anim: 0, form: 0, tpc: 18 } };
  const e = {
    id: 1,
    alive: true,
    x: 100,
    y: 100,
    hp: 1000,
    hpMax: 1000,
    mp: 500,
    mpMax: 500,
    st: KC_PHI * 2,
    stMax: KC_PHI * 2,
    tkPhe: 1,
    tkb: 1,
    tam: 80,
    xa: false,
    toc: 135,
    act: 'stand',
    t: 0,
    ngua: false,
    coNgua: false,
    p: { cd: {}, atkSpeed: 0, castSpeed: 0, moveSpeed: 0, buffs: new Map() },
    ldKit: opts.ldKit === undefined ? { open: [openSkill], secondary: [followSkill], buff: [] } : opts.ldKit,
    B: {
      muc: w.player,
      mucT: w.time,
      nghiT: w.time + 100,
      phanXaT: 0,
      che: 'di',
      binh: 10,
      binhNl: 10,
      pot: null,
      pot2: null,
      potNl: null,
      potT: 0,
      buoc: null,
      buocT: 0,
      danhN: 0,
      duoiT: 0,
      boQua: new Map(),
      dich: null,
      dichT: 0,
      hoiT: 0,
      hoanT: 0,
      ketT: 0,
      ketD: Infinity,
      luiT: 0,
      lach: false,
      buaHet: {},
      o: null,
      nguaT: -9,
      danhT: w.time,
      luiDen: 0,
      luiVeT: 0,
      ldBuffExpiry: Infinity,
    },
    ...opts,
  };
  if (opts.B) Object.assign(e.B, opts.B);
  w.tk.bots.set(e.tkb, e);
  return e;
}

function step(w, e, dt = 1 / 18) {
  w.time += dt;
  e.t += dt;
  const prevJumpT = e.jump?.t;
  w.tkNao(e, dt);
  if (e.jump && e.jump.t === prevJumpT) w.jumpTick(e, dt);
}

test('direct first small HP loss cancels unlaunched attack, stun delays jump, pays KC_PHI once, blocks attack in retreat, resumes after', () => {
  const w = makeWorld();
  let unlaunchedFired = 0;
  const e = makeBot(w, {
    act: 'attack',
    t: 0.1,
    hitAt: 0.35,
    atkDur: 0.6,
    hitDone: false,
    don: () => { unlaunchedFired++; },
  });
  const stBefore = e.st;
  const x0 = e.x;
  const y0 = e.y;

  w.tkHit(w.player, e, { v: 20, miss: false });
  assert.equal(e.hp, 980);

  w._stunned = true;
  step(w, e);
  assert.equal(unlaunchedFired, 0, 'unlaunched attack must be cancelled');
  assert.notEqual(e.act, 'attack');
  assert.equal(e.jump ?? null, null, 'stun must delay jump');
  assert.equal(e.st, stBefore, 'stamina must not be spent while stunned');

  step(w, e);
  assert.equal(e.jump ?? null, null);
  assert.equal(e.st, stBefore);

  w._stunned = false;
  let sawJump = false;
  let sawAttackInRetreat = false;
  let distMoved = 0;

  for (let i = 0; i < 40; i++) {
    step(w, e);
    if (e.jump || e.act === 'jump') sawJump = true;
    distMoved = Math.hypot(e.x - x0, (e.y - y0) * 2);
    if (sawJump && (e.jump || e.act === 'jump') && (e.act === 'attack' || w.fired.length > 0)) {
      sawAttackInRetreat = true;
    }
  }

  assert.equal(sawJump, true, 'bot must jump after stun clears without losing intention');
  assert.ok(distMoved > 20, 'bot must actually move during jump retreat');
  assert.equal(e.st, stBefore - KC_PHI, 'KC_PHI must be paid exactly once');
  assert.equal(sawAttackInRetreat, false, 'bot must not attack during retreat');

  e.B.nghiT = w.time + 100;
  for (let i = 0; i < 30; i++) {
    step(w, e);
    if (e.act === 'attack' && !e.hitDone && e.t >= e.hitAt && e.don) {
      e.hitDone = true;
      e.don();
    }
  }
  assert.ok(e.act === 'attack' || w.fired.length > 0, 'bot must resume attacking after retreat');
});

test('mounted, low-stamina, and blocked jump fall back immediately to lateral running', () => {
  for (const scenario of ['mounted', 'low-stamina', 'blocked-jump']) {
    const map = scenario === 'blocked-jump'
      ? {
          walkable: (x, y) => Math.hypot(x - 100, (y - 100) * 2) <= 120,
          clear: () => true,
          nhayQua: () => false,
          vung: () => 0,
        }
      : undefined;
    const w = makeWorld({ map });
    const e = makeBot(w, {
      ngua: scenario === 'mounted',
      coNgua: scenario === 'mounted',
      st: scenario === 'low-stamina' ? KC_PHI - 1 : KC_PHI * 2,
      act: 'attack',
      t: 0.1,
      hitAt: 0.35,
      atkDur: 0.6,
      hitDone: false,
      don: () => {},
    });
    const stBefore = e.st;
    const x0 = e.x;
    const y0 = e.y;

    w.tkHit(w.player, e, { v: 20, miss: false });
    step(w, e);

    assert.equal(e.jump ?? null, null, `${scenario}: must not jump`);
    assert.equal(e.st, stBefore, `${scenario}: must not spend stamina`);
    assert.equal(e.act, 'run', `${scenario}: must immediately fall back to running`);

    for (let i = 0; i < 6; i++) step(w, e);
    assert.ok(Math.hypot(e.x - x0, (e.y - y0) * 2) > 5, `${scenario}: lateral run must move bot`);
  }
});

test('misses, poison, and reflection do not trigger escape', () => {
  for (const dmg of [
    { miss: true, v: 50 },
    { poison: true, v: 20 },
    { reflect: true, v: 20 },
  ]) {
    const w = makeWorld();
    let donCalls = 0;
    const e = makeBot(w, {
      act: 'attack',
      t: 0.1,
      hitAt: 0.3,
      atkDur: 0.6,
      hitDone: false,
      don: () => { donCalls++; },
    });
    const stBefore = e.st;

    w.tkHit(w.player, e, dmg);
    for (let i = 0; i < 6; i++) step(w, e);

    assert.equal(e.jump ?? null, null, `dmg=${JSON.stringify(dmg)} must not trigger jump`);
    assert.equal(e.st, stBefore, `dmg=${JSON.stringify(dmg)} must not spend stamina`);
    assert.equal(donCalls, 1, `dmg=${JSON.stringify(dmg)} must not cancel unlaunched attack`);
  }
});

test('out-of-practice and server-style bots are unaffected', () => {
  for (const [label, worldOpts, botOpts] of [
    ['non-practice-tk', { tk: { loai: 'tk', local: true, canSuc: false } }, {}],
    ['server-style-no-ldKit', {}, { ldKit: null }],
  ]) {
    const w = makeWorld(worldOpts);
    let donCalls = 0;
    const e = makeBot(w, {
      ...botOpts,
      act: 'attack',
      t: 0.1,
      hitAt: 0.3,
      atkDur: 0.6,
      hitDone: false,
      don: () => { donCalls++; },
    });
    const stBefore = e.st;

    w.tkHit(w.player, e, { v: 20, miss: false });
    for (let i = 0; i < 6; i++) step(w, e);

    assert.equal(e.jump ?? null, null, `${label}: must not jump`);
    assert.equal(e.st, stBefore, `${label}: must not spend stamina`);
    assert.equal(donCalls, 1, `${label}: must not cancel unlaunched attack`);
  }
});
