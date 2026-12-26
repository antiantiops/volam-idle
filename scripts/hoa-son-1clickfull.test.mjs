import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { lvAttrs, kindOf, installVoCong } from '../src/game/vocong.js';

const vocong = JSON.parse(await readFile(new URL('../assets/web/vocong/vocong.json', import.meta.url), 'utf8'));
const skills = JSON.parse(await readFile(new URL('../assets/web/skill/skills.json', import.meta.url), 'utf8'));
const skill1347 = skills.skills[1347];
const skill1372 = skills.skills[1372];
const skill1382 = skills.skills[1382];

test('Hoa Sơn 1ClickFull starter skills match runtime acceptance', () => {
  assert.equal(vocong.sk[1347].mis, 412);
  assert.equal(vocong.sk[1372].mis, 427);
  assert.equal(vocong.mi[412].life, 20);
  assert.equal(vocong.mi[427].speed, 20);
  assert.equal(kindOf(skill1347, skills.skills), 'attack');
  assert.equal(kindOf(skill1372, skills.skills), 'attack');
  assert.deepEqual(lvAttrs(skill1347, 1).colddamage_v, [10, 0, 20]);
  assert.deepEqual(lvAttrs(skill1347, 20).colddamage_v, [80, 0, 100]);
  assert.deepEqual(lvAttrs(skill1372, 1).colddamage_v, [10, 0, 20]);
  assert.deepEqual(lvAttrs(skill1372, 20).colddamage_v, [320, 0, 350]);
  assert.equal(lvAttrs(skill1347, 1).skill_cost_v[0], 5);
  assert.equal(lvAttrs(skill1347, 20).skill_cost_v[0], 10);
  assert.equal(lvAttrs(skill1372, 1).skill_cost_v[0], 10);
  assert.equal(lvAttrs(skill1372, 20).skill_cost_v[0], 30);
  assert.equal(skills.factions.some((f) => f.key === 'huashan'), false);
});

test('skill 1382 runtime data and cast match staged Hoa Son behavior', () => {
  class World {}
  installVoCong(World);
  assert.equal(kindOf(skill1382, skills.skills), 'attack');
  for (const [rank, cold] of [[1, [200, 0, 200]], [15, [936, 0, 936]], [20, [1200, 0, 1200]]]) {
    assert.deepEqual(lvAttrs(skill1382, rank).colddamage_v, cold);
  }
  assert.equal(skills.factions.some((f) => f.key === 'huashan'), false);

  const world = new World();
  world.P = { skillDb: skills.skills, vc: { sk: (id) => vocong.sk[id], mi: (id) => vocong.mi[id] } };
  world.map = { key: 'field' };
  world.player = { x: 100, y: 100, mp: 100, cd: {}, cast: { id: 1382, lv: 20, point: [200, 100] } };
  world.castFire();
  assert.equal(world.player.mp, 35);
  assert.equal(world.mis.length, 3);
  assert.deepEqual(world.mis.map((m) => m.src.id), [1382, 1382, 1382]);
  for (const m of world.mis) assert.equal(m.d, vocong.mi[426]);
  assert.deepEqual(world.mis.map((m) => m.t + 0), [0, -5, -10]);
});

test('skCan checks learned, riding, MP shortage, and exact MP boundary', () => {
  class World {}
  installVoCong(World);
  const world = Object.create(World.prototype);
  let level = 0;
  let riding = true;
  world.P = { skillDb: skills.skills, vc: { sk: (id) => vocong.sk[id] } };
  world.player = { cd: {}, mp: 30 };
  world.time = 0;
  world.vcOpen = true;
  world.wk = skill1372.eqt;
  world.skLv = () => level;
  world.riding = () => riding;
  assert.match(world.skCan(1372).why, /Chưa học/);
  level = 20;
  assert.equal(world.skCan(1372).horse, 1);
  riding = false;
  world.player.mp = 29;
  assert.equal(world.skCan(1372).mp, true);
  world.player.mp = 30;
  assert.deepEqual(world.skCan(1372), { ok: true });
});

test('starter cast pays mana and launches the real catalog projectile', () => {
  class World {}
  installVoCong(World);
  for (const [id, lv, mp] of [[1347, 1, 45], [1347, 20, 40], [1372, 1, 40], [1372, 20, 20]]) {
    const world = new World();
    world.P = { skillDb: skills.skills, vc: { sk: (id) => vocong.sk[id], mi: (id) => vocong.mi[id] } };
    world.map = { key: 'field' };
    world.player = { x: 100, y: 100, mp: 50, cd: {}, cast: { id, lv, point: [200, 100] } };
    world.castFire();
    assert.equal(world.player.mp, mp);
    assert.equal(world.mis.length, 1);
    const [m] = world.mis;
    assert.deepEqual([m.src.id, m.src.lv, m.src.enemy], [id, lv, true]);
    assert.equal(m.d, vocong.mi[id === 1347 ? 412 : 427]);
  }
});

test('starter Web projectiles move, call real misHit, and apply skDamage (audio stubbed)', () => {
  class World {}
  installVoCong(World);
  for (const [id, snd] of [[1347, '8de8aac92e'], [1372, 'ac2e1c129c'], [1382, 'ac2e1c129c']]) {
    const world = new World();
    const sounds = [];
    world.P = { skillDb: skills.skills, audio: { play: () => {} }, vc: { ...structuredClone(vocong), M: { spr: {} }, sk: (key) => vocong.sk[key], mi: (key) => vocong.mi[key], sound: (key) => { sounds.push(key); return key; } } };
    world.map = { w: 1000, h: 1000 };
    const target = { x: 120, y: 100, alive: true, hp: 10000, def: 0, series: 0, res: {}, curse: [] };
    world.mobs = [target];
    world.player = { x: 100, y: 100, mp: 100, cd: {}, vsSeries: [], dmg: [0, 0], enh: {}, elem: {}, elemMagic: {}, hoanMagic: {}, cast: { id, lv: 1, point: [200, 100] } };
    world.castFire();
    const [m] = world.mis;
    const startX = m.x;
    const damage = [];
    world.hit = (_attacker, enemy, result) => {
      assert.equal(enemy, target);
      if (result.v > 0) { damage.push(result.v); enemy.hp -= result.v; }
    };
    world.misStep(m, 1);
    assert.notEqual(m.x, startX);
    assert.equal(damage.length, 1, `skill ${id} should apply one damage result`);
    assert.ok(damage[0] > 0, `skill ${id} should deal positive damage`);
    assert.equal(target.hp, 10000 - damage[0]);
    assert.equal(Boolean(m.done), id === 1347 || id === 1372);
    assert.ok(sounds.includes(snd), `skill ${id} should play ${snd}`);
  }
});
