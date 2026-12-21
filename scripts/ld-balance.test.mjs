import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { World } from '../src/game/world.js';
import { ItemDB } from '../src/game/itemdb.js';
import { heroBot } from '../src/game/tkbot.js';
import { LO } from '../src/game/do-toc-do.js';
import { lvAttrs } from '../src/game/vocong.js';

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
