import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/game/world.js';
import { ldObserve, ldPlan, ldMove } from '../src/game/ld-pk.js';

function makeWorld(tkOverrides = {}) {
  const w = Object.create(World.prototype);
  w.P = { vc: true };
  w.time = 0;
  w.player = { hp: 100, hpMax: 100, x: 80, y: 0, act: 'stand' };
  w.tk = {
    loai: 'ld',
    local: true,
    canSuc: true,
    tri: 3,
    bots: new Map(),
    phe: 0,
    ...tkOverrides,
  };
  w.map = {
    clear: () => true,
    walkable: () => true,
    path: (a, b, x, y) => [[x, y]],
  };
  return w;
}

function makeEntity() {
  return {
    hp: 100,
    hpMax: 100,
    alive: true,
    tkPhe: 1,
    tkb: 1,
    fac: 'tangmen',
    tam: 220,
    xa: true,
    toc: 135,
    x: 0,
    y: 0,
    p: { cd: {}, atkDur: 0.4 },
    act: 'stand',
    t: 0,
    curse: [],
  };
}

test('World.prototype.tkNao holds during stun, escapes laterally, then counter-attacks', () => {
  const w = makeWorld();
  const e = makeEntity();
  w.tkNaoMoi(e);
  Object.assign(e.B, { muc: w.player, nghiT: 100, binh: 0, binhNl: 0, hoanT: 0 });

  let attacks = 0;
  w.tkRaDon = () => {
    attacks += 1;
  };

  ldObserve(e, 0);
  e.hp = 65;
  e.stunUntil = 0.5;

  const dt = 0.05;
  let maxAbsY = 0;
  for (let i = 1; i <= 60; i += 1) {
    w.time = Number((i * dt).toFixed(4));
    e.t = w.time;
    w.tkNao(e, dt);
    if (w.time < 0.5 - 1e-9) {
      assert.equal(e.x, 0, `expected no x movement before 0.5s at t=${w.time}`);
      assert.equal(e.y, 0, `expected no y movement before 0.5s at t=${w.time}`);
    }
    maxAbsY = Math.max(maxAbsY, Math.abs(e.y));
  }

  assert.ok(maxAbsY > 0, 'expected lateral y escape movement after stun');
  assert.ok(attacks > 0, 'expected counter-attacks via tkRaDon');
});

test('T.loai="tk" with local=false does not initialize B.pk', () => {
  for (const mode of [{loai:'tk'}, {local:false}, {canSuc:false}]) {
    const w = makeWorld(mode), e = makeEntity();
    w.tkNaoMoi(e);
    Object.assign(e.B,{muc:w.player, nghiT:100, luiT:100});
    w.tkNao(e,.05);
    assert.equal(e.B.pk, undefined);
    assert.equal(e.act,'attack');
  }
});

test('hit thresholds, reaction delay, expiry and simultaneous hits through tkHit', () => {
  for (const [hits,action] of [[[4,4],'dodge'],[[15],'dodge'],[[30],'retreat'],[[14],null]]) {
    const w = makeWorld(), e = makeEntity();
    w.tkNaoMoi(e);
    w.P.audio = {missile(){}};
    w.text = () => {};
    for (const v of hits) w.tkHit(w.player,e,{v});
    const p = e.B.pk;
    assert.equal(p.emg?.act ?? null, action);
    if (!action) continue;
    assert.ok(p.emg.readyAt >= .15 && p.emg.readyAt <= .35);
    assert.equal(ldPlan(e,w.player,.4),action);
    assert.equal(ldObserve(e,1.4).emg,null);
    e.hp -= 30;
    assert.ok(ldObserve(e,1.5).emg);
    assert.equal(ldObserve(e,3.6).emg,null);
  }
});

test('avoid blocked paths and hazards; chase leads a moving opponent', () => {
  const w = makeWorld(), e = makeEntity();
  w.tkNaoMoi(e);
  const p = ldObserve(e,0);
  p.side = 1;
  w.map.clear = (a,b,x,y) => y < 0;
  assert.ok(ldMove(w,e,w.player,'dodge'));
  assert.ok(e.B.buoc[1] < 0);
  w.tkTrongVung = () => true;
  assert.equal(ldMove(w,e,w.player,'retreat'),false);
  w.tkTrongVung = () => false;
  w.player.x = 400;
  p.vy = -70;
  assert.ok(ldMove(w,e,w.player,'chase'));
  assert.ok(e.B.buoc[0] > 0 && e.B.buoc[1] < 0);
});

test('10 factions: actual cast cycle resumes at low HP after burst, obeying mana and cooldown', () => {
  for (const fac of 'shaolin tianwang tangmen wudu emei cuiyan gaibang tianren wudang kunlun'.split(' ')) {
    const w = makeWorld({chu:true,nguoi:new Map()}), e = makeEntity();
    e.fac = fac;
    e.xa = !['shaolin','tianwang'].includes(fac);
    e.tam = e.xa ? 220 : 65;
    e.mpMax = 100;
    e.chieu = {id:42,lv:1,s:{lv:{skill_cost_v:[[2]]}},k:{tpc:18}};
    w.tkNaoMoi(e);
    Object.assign(e.B,{muc:w.player,binh:0,binhNl:0,hoanT:0});
    w.tk.bots.set(1,e);
    w.player.x = 50;
    let casts = 0, last = -2;
    w.fire = (id,lv,o) => {
      assert.equal(id,42);
      assert.equal(o.tgt,w.player);
      assert.ok(w.time - last >= .999);
      last = w.time;
      casts++;
    };
    ldObserve(e,0);
    e.hp = 18;
    for (let i=1;i<=240;i++) {
      w.time = i/20;
      w.tkCapNhatBot(e,.05);
    }
    assert.ok(casts >= 2, `${fac}: ${casts} casts`);
    assert.ok(e.mp <= 100 - 2*casts);
  }
});

test('visible attacker beyond acquisition range: escape even without target, ignore hidden player', () => {
  for (const hidden of [false,true]) {
    const w = makeWorld(), e = makeEntity();
    w.tkNaoMoi(e);
    w.player.x = 720;
    w.player.hideUntil = hidden ? 2 : 0;
    e.B.nghiT = 2;
    ldObserve(e,0);
    e.hp -= 20;
    ldObserve(e,.01);
    w.time = .4;
    w.tkNao(e,.05);
    assert.equal(e.y === 0,hidden);
  }
});
