import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LD_COMBOS, ldComboPick } from '../src/game/ld-combo.js';
import { installTkBot } from '../src/game/tkbot.js';
import { LO } from '../src/game/do-toc-do.js';
import { eqtOk } from '../src/game/vocong.js';

const skillsJson = JSON.parse(readFileSync('assets/web/skill/skills.json', 'utf8'));
const factionsByKey = Object.fromEntries(skillsJson.factions.map((f) => [f.key, f]));
const skillDb = skillsJson.skills;

const stdWk = (fac) => {
  const [t, p] = LO[fac].vk;
  return t === 1 ? 100 + p : (p === 6 ? -1 : p);
};

const eligibleForStdWeapon = (id, wk, riding = false) => {
  const s = skillDb[id];
  if (!s || !eqtOk(s, wk)) return false;
  return riding ? s.horse !== 1 : s.horse !== 2;
};

test('LD_COMBOS covers all 10 LO factions and all ids belong to matching faction catalog', () => {
  assert.deepEqual(Object.keys(LD_COMBOS).sort(), Object.keys(LO).sort());
  for (const [fac, plan] of Object.entries(LD_COMBOS)) {
    const faction = factionsByKey[fac];
    assert.ok(faction, `${fac} missing from skills.json factions`);
    const catalog = new Set(faction.skills);
    for (const group of ['open', 'secondary', 'buff']) {
      assert.ok(Array.isArray(plan[group]) && plan[group].length > 0, `${fac}.${group} empty`);
      for (const id of plan[group]) {
        assert.ok(skillDb[id], `${fac}.${group} skill ${id} missing from skillDb`);
        assert.ok(catalog.has(id), `${fac}.${group} skill ${id} not in ${fac} catalog`);
      }
    }
  }
});

test('LD_COMBOS provides eligible open and distinct follow-up for standard LO weapon', () => {
  for (const [fac, plan] of Object.entries(LD_COMBOS)) {
    const wk = stdWk(fac);
    const openOk = plan.open.filter((id) => eligibleForStdWeapon(id, wk, false));
    const secOk = plan.secondary.filter((id) => eligibleForStdWeapon(id, wk, false));
    assert.ok(openOk.length > 0, `${fac} has no eligible open for wk=${wk}`);
    const openId = openOk[0];
    assert.ok(secOk.some((id) => id !== openId), `${fac} has no distinct eligible secondary for wk=${wk}`);
  }
});

test('ldComboPick opens, waits while pending, confirms distinct follow-up, and falls back on reject or expiry', () => {
  const target = { id: 'm1' };
  const other = { id: 'm2' };

  for (const [fac, plan] of Object.entries(LD_COMBOS)) {
    const wk = stdWk(fac);
    const open = plan.open.filter((id) => eligibleForStdWeapon(id, wk, false)).map((id) => ({ id }));
    const secondary = plan.secondary.filter((id) => eligibleForStdWeapon(id, wk, false)).map((id) => ({ id }));
    const e = { ldKit: { open, secondary }, B: {} };

    const opened = ldComboPick(e, target, 10, () => true);
    assert.equal(opened?.id, open[0].id, `${fac} should open with first eligible open`);

    e.B.ldCombo = { target, until: 15, hit: false };
    assert.equal(ldComboPick(e, target, 12, () => true), null, `${fac} should wait while pending`);

    e.B.ldCombo = { target, until: 15, hit: true };
    const follow = ldComboPick(e, target, 12, (c) => c.id !== opened.id);
    assert.ok(follow && follow.id !== opened.id, `${fac} should pick different eligible follow-up`);

    assert.equal(ldComboPick(e, target, 12, () => false), null, `${fac} should return null when predicate rejects`);
    assert.equal(ldComboPick(e, target, 16, () => true)?.id, open[0].id, `${fac} should fall back to open after expiry`);
    assert.equal(ldComboPick(e, other, 12, () => true)?.id, open[0].id, `${fac} should fall back to open on new target`);
  }

  assert.equal(
    ldComboPick({ ldKit: { open: [{ id: 20 }], secondary: [{ id: 20 }] }, B: {} }, target, 10, () => true),
    null,
  );
});

test('tkRaDon open -> e.don() -> tkTrungMinh confirms only legit hits and unlocks distinct follow-up', () => {
  class FakeWorld {
    constructor(player, fired, dmgRef) {
      this.time = 10;
      this.player = player;
      this.hero = { series: 0, lvl: 80, name: 'hero' };
      this.tk = { loai: 'ld', local: true, canSuc: true, xem: false, hoa: false, phe: 0, hs: 1, bots: new Map(), nguoi: new Map() };
      this.P = { vc: {} };
      this.map = { clear: () => true };
      this._fired = fired;
      this._dmgRef = dmgRef;
    }
    mobAtkK() { return 1; }
    zoneReach() { return null; }
    skRange() { return 300; }
    vfxAt() {}
    fire(id, lv, opts) { this._fired.push({ id, lv, opts }); }
    skDamage() { return { ...this._dmgRef.current }; }
    guard() {}
    hit(_src, target, r) { if (!r.miss && !r.none && r.v > 0) target.hp = Math.max(0, target.hp - r.v); }
    tkThucThe() { return null; }
    phanDon() {}
  }
  installTkBot(FakeWorld);

  const openId = LD_COMBOS.shaolin.open[0];
  const followId = LD_COMBOS.shaolin.secondary[0];
  const openSkill = { id: openId, lv: 20, s: skillDb[openId], k: { anim: 0, form: 0, tpc: 18 } };
  const followSkill = { id: followId, lv: 20, s: skillDb[followId], k: { anim: 0, form: 0, tpc: 18 } };
  const e = {
    x: 100,
    y: 100,
    hp: 1000,
    mp: 500,
    tkPhe: 1,
    tkb: 1,
    B: {},
    p: { cd: {}, atkSpeed: 0, castSpeed: 0 },
    ldKit: { open: [openSkill], secondary: [followSkill] },
  };
  const player = { x: 150, y: 100, hp: 1000, radius: 14, res: {}, def: 0, tkBua: [] };
  const fired = [];
  const dmgRef = { current: { miss: true, v: 0 } };
  const w = new FakeWorld(player, fired, dmgRef);

  w.tkRaDon(e, player, false, openSkill, 'open');
  assert.equal(e.mp, 500, 'combo open should not deduct mana before hit frame');
  assert.equal(e.B.ldCombo, undefined, 'combo state should not be armed before hit frame');
  assert.equal(fired.length, 0);

  e.don();
  assert.ok(e.mp < 500, 'hit frame should deduct skill mana');
  assert.equal(fired.length, 1);
  const { opts } = fired[0];
  assert.equal(opts.root, openId);
  assert.equal(opts.ptA, e);
  assert.equal(opts.tkA.ldCombo, e.B.ldCombo);
  assert.equal(e.B.ldCombo.hit, false);

  const A = {};
  const legitMissile = { src: { root: opts.root, ptA: opts.ptA, tkA: opts.tkA } };

  dmgRef.current = { miss: true, v: 0 };
  w.tkTrungMinh(legitMissile, openSkill.s, A, true, null, opts.tkA);
  assert.equal(player.hp, 1000);
  assert.equal(e.B.ldCombo.hit, false, 'miss must not confirm combo');
  assert.equal(ldComboPick(e, player, w.time, () => true), null);

  dmgRef.current = { miss: false, v: 50 };
  const wrongRootMissile = { src: { root: followId, ptA: opts.ptA, tkA: opts.tkA } };
  w.tkTrungMinh(wrongRootMissile, openSkill.s, A, true, null, opts.tkA);
  assert.equal(player.hp, 950);
  assert.equal(e.B.ldCombo.hit, false, 'wrong skill root must not confirm combo');
  assert.equal(ldComboPick(e, player, w.time, () => true), null);

  w.tkTrungMinh(legitMissile, openSkill.s, A, true, null, opts.tkA);
  assert.equal(player.hp, 900);
  assert.equal(e.B.ldCombo.hit, true, 'legit hit must confirm combo');
  const picked = ldComboPick(e, player, w.time, (c) => c.id !== openId);
  assert.equal(picked?.id, followId, 'confirmed opener should unlock distinct follow-up');

  e.mp = 500;
  const comboState = e.B.ldCombo;
  e.p.cd[openId] = 0;
  w.tkRaDon(e, player, false, openSkill);
  assert.equal(e.mp, 500, 'normal cast should defer mana deduction until hit frame');
  const beforeOutOfRange = fired.length;
  player.x = 1000;
  e.don();
  assert.equal(e.mp, 500, 'out-of-range hit frame should not deduct mana');
  assert.equal(fired.length, beforeOutOfRange, 'out-of-range hit frame should not emit skill');

  player.x = 150;
  e.p.cd[openId] = 0;
  w.tkRaDon(e, player, false, openSkill);
  assert.equal(e.B.ldCombo, comboState, 'cast should preserve combo state identity');
  e.don();
  assert.equal(e.B.ldCombo, comboState, 'emission should preserve combo state identity');
  assert.ok(e.mp < 500, 'in-range hit frame should deduct mana');
  assert.equal(fired.length, beforeOutOfRange + 1, 'in-range hit frame should emit skill');

  e.mp = 500;
  w.tk.canSuc = false;
  w.tkRaDon(e, player, false, openSkill);
  assert.ok(e.mp < 500, 'non-practice cast should retain upfront mana payment');
});
