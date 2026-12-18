import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { lvAttrs, kindOf, installVoCong } from '../src/game/vocong.js';

const vocong = JSON.parse(await readFile(new URL('../assets/web/vocong/vocong.json', import.meta.url), 'utf8'));
const skills = JSON.parse(await readFile(new URL('../assets/web/skill/skills.json', import.meta.url), 'utf8'));
const skill1347 = skills.skills[1347];
const skill1372 = skills.skills[1372];

test('Hoa Sơn 1ClickFull starter skills match runtime acceptance', () => {
  assert.equal(vocong.sk[1347].mis, 412);
  assert.equal(vocong.sk[1372].mis, 427);
  assert.equal(vocong.mi[412].life, 20);
  assert.equal(vocong.mi[427].speed, 20);
  assert.equal(kindOf(skill1347, skills.skills), 'attack');
  assert.equal(kindOf(skill1372, skills.skills), 'attack');
  assert.deepEqual(lvAttrs(skill1347, 1).colddamage_v, [10, 0, 20]);
  assert.deepEqual(lvAttrs(skill1347, 20).colddamage_v, [80, 0, 80]);
  assert.deepEqual(lvAttrs(skill1372, 1).colddamage_v, [10, 0, 20]);
  assert.deepEqual(lvAttrs(skill1372, 20).colddamage_v, [320, 0, 320]);
  assert.equal(lvAttrs(skill1372, 1).skill_cost_v[0], 5);
  assert.equal(lvAttrs(skill1372, 20).skill_cost_v[0], 43);
  assert.equal(lvAttrs(skill1347, 1).skill_cost_v?.[0] ?? 0, 0, 'Web fallback fee; not native parity');
  assert.equal(skills.factions.some((f) => f.key === 'huashan'), false);
});

test('skCan checks learned, riding, MP shortage, and exact MP boundary', () => {
  class World {}
  installVoCong(World);
  const world = Object.create(World.prototype);
  let level = 0;
  let riding = true;
  world.P = { skillDb: skills.skills, vc: { sk: (id) => vocong.sk[id] } };
  world.player = { cd: {}, mp: 43 };
  world.time = 0;
  world.vcOpen = true;
  world.wk = skill1372.eqt;
  world.skLv = () => level;
  world.riding = () => riding;
  assert.match(world.skCan(1372).why, /Chưa học/);
  level = 20;
  assert.equal(world.skCan(1372).horse, 1);
  riding = false;
  world.player.mp = 42;
  assert.equal(world.skCan(1372).mp, true);
  world.player.mp = 43;
  assert.deepEqual(world.skCan(1372), { ok: true });
});
