const test = require('node:test');
const assert = require('node:assert/strict');
const { hamChieu, lam } = require('../may-chu/do.js');
const hero = () => ({ fac: 11, facKey: 'wuhuntang', lvl: 90, skills: {}, books: [], bag: [] });

async function world() {
  const { installVoCong, VoCongPack } = await import('../src/game/vocong.js');
  class W {}
  installVoCong(W);
  const P = { vc: new VoCongPack('', require('../assets/web/vocong/vocong.json')), skillDb: require('../assets/web/skill/skills.json').skills };
  const noop = () => {};
  return Object.assign(new W(), { P, hero: hero(), player: { hp: 100, buffs: new Map() }, time: 0, vcOpen: true, map: { key: 'test' }, riding: () => false, xoayVong: noop, vongCapNhat: noop, vongKiem: noop, refreshStats: noop, text: noop });
}

test('1976: +2 every 3 seconds, cap 5, death clears rage and timer', async () => {
  const w = await world();
  w.hero.skills[1976] = 1;
  const p = w.player;
  for (const fps of [18, 30, 60, 90, 120]) {
    p.hp = 100;
    for (let frame = 1; frame <= 13 * fps; frame++) {
      w.time += 1 / fps;
      w.vcUpdate(1 / fps);
      assert.equal(p.vhRage, Math.min(5, 2 * Math.floor(frame / (3 * fps))), `${fps} FPS frame ${frame}`);
    }
    p.hp = 0;
    w.vcUpdate(1 / fps);
    assert.equal(p.vhRage, 0);
    assert.equal(p.vhRageT, 0);
  }
});

test('1969 and 1978 collision skills', async () => {
  const w = await world();
  assert.deepEqual([10, 11].map(lv => w.evOf(1969, lv, 'collide')), [0, 1970]);
  assert.equal(w.evOf(1978, 1, 'collide'), 1988);
});

test('hamChieu excludes internal skills', () => {
  const h = hero();
  const hidden = [1966, 1968, 1970, 1973, 1978, 1988, 1989, 1991, 1992];
  for (const id of [...hidden, 1972]) h.skills[id] = 1;
  hamChieu(h);
  assert.equal(h.skills[1972], 1);
  for (const id of hidden) assert.equal(Object.hasOwn(h.skills, id), false, String(id));
});

for (const [book, skill, level] of [[5120, 1967, 90], [5121, 1983, 90], [1125, 1984, 120]]) {
  test(`ms:${book} teaches ${skill} at level ${level}`, () => {
    const item = { k: `ms:${book}`, u: 1, n: 1 };
    const h = { ...hero(), lvl: level - 1, bag: [{ ...item }] };
    const use = () => lam(h, { act: 'dung', u: 1 }, 'qa|0');
    assert.throws(use);
    assert.deepEqual(h.bag, [item]);
    assert.ok(!h.skills[skill]);
    h.lvl = level;
    use();
    assert.equal(h.skills[skill], 1);
    assert.deepEqual(h.bag, []);
  });
}
