import assert from 'node:assert/strict';

const { installVoCong, vhAttrs } = await import('file://' + process.cwd() + '/src/game/vocong.js');
class World {}
installVoCong(World);

const world = new World();
const hero = { fac: 11, facKey: 'wuhuntang', lvl: 150 };
for (const [wk, parent, book] of [[7, 1985, 2005], [8, 1969, 2008]]) {
  const child = wk === 7 ? 1992 : 1970;
  world.wk = wk;
  for (const [level, dao, chance, damage, childDamage, penalty, packed] of [
    [1, 10, 72 * 256 + 30, 11, 5, -1, 126 * 256 + 30],
    [10, 25, 54 * 256 + 40, 47, 17, -15, 108 * 256 + 35],
    [20, 42, 54 * 256 + 50, 87, 30, -30, 90 * 256 + 40],
  ]) {
    world.hero = { ...hero, skills: { [parent]: 150, [book]: level } };
    for (const id of [parent, child]) {
      const expected = { physicsenhance_p: [wk === 7 ? dao : id === parent ? damage : childDamage, 0, 0] };
      if (id === 1985) expected.skill_appendskillrandcomb = [2006, 256 + level, chance];
      if (id === 1970) expected.skill_enhance = [penalty, level, packed];
      assert.deepEqual(vhAttrs(id, level), expected, `vhAttrs ${id}/${level}`);
      assert.deepEqual(world.vhExtra(id), expected, `vhExtra ${id}/${level}`);
    }
    assert.equal(world.vhExtra(1968), null);
  }

  const skills = { [parent]: 1, [book]: 20 };
  function inactive() {
    for (const id of [parent, child]) assert.equal(world.vhExtra(id), null, `inactive ${id}`);
  }
  world.wk = wk === 7 ? 8 : 7;
  inactive();
  world.wk = wk;
  for (const patch of [{ fac: 10 }, { facKey: 'other' }, { lvl: 149 }, { lvl: '150' },
    { lvl: 150.5 }, { skills: undefined }, { skills: { [parent]: 20 } },
    { skills: { [child]: 20, [book]: 20 } }, { skills: { [parent]: 1, [wk === 7 ? 2008 : 2005]: 20 } }]) {
    world.hero = { ...hero, skills, ...patch };
    inactive();
  }
  for (const key of [parent, book]) {
    for (const value of [0, -1, 1.5, '1', NaN, Infinity, key === parent ? 256 : 21]) {
      world.hero = { ...hero, skills: { ...skills, [key]: value } };
      inactive();
    }
  }
}
assert.equal(vhAttrs(1968, 20), null);
assert.equal(vhAttrs(1970, 2).skill_enhance[2], 31774);

world.hero = { ...hero, skills: { 1969: 1, 2008: 20 } };
world.player = {};
world.time = 10;
const attack = { attackspeed_yan_v: [0, 36] };
const neg = { skill_enhance: [-2, 18, 7] };
const apply = target => world.vhApplyNeg(attack, target, world.vhExtra(1970));
const random = Math.random;
try {
  Math.random = () => 0;
  world.wk = 7;
  apply(neg);
  assert.deepEqual(neg, { skill_enhance: [-2, 18, 7] });
  assert.deepEqual(world.player, {});
  world.wk = 8;
  Math.random = () => 0.99;
  apply(neg);
  assert.deepEqual(neg, { skill_enhance: [-2, 18, 7] });
  assert.deepEqual(world.player, {});
  Math.random = () => 0;
  apply(neg);
  assert.deepEqual(neg, { skill_enhance: [-32, 18, 7] });
  assert.equal(world.player.vhProcCd[1970], 15);
  world.time = 14.999;
  apply(neg);
  assert.deepEqual(neg, { skill_enhance: [-32, 18, 7] });
  world.time = 15;
  const fresh = {};
  apply(fresh);
  assert.deepEqual(fresh, { skill_enhance: [-30, 36, 0] });
  assert.equal(world.player.vhProcCd[1970], 20);
} finally {
  Math.random = random;
}
