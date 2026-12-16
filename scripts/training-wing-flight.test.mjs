import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/game/world.js';

const ctx = {};
function setup({ act = 'stand', sex = 'm', opts = {}, zone = {} } = {}) {
  const draws = [];
  const pending = [];
  const look = { wing: 10, sex, ...opts.look };
  const person = { ...opts.person };
  if (Object.hasOwn(person, 'pt') || Object.hasOwn(person, 'tkb')) { person.kind = 'other'; person.sex = sex; }
  const jx = {
    ensure: (_look, _act) => new Promise((resolve) => pending.push(resolve)),
    draw: (_ctx, _look, options) => { draws.push(options); return { top: -100 }; },
  };
  const p = { kind: 'hero', x: 10, y: 100, dir: 2, t: 0, act, look, target: null, ...person };
  const world = Object.create(World.prototype);
  Object.assign(world, {
    P: { jx }, hero: { sex }, player: p, time: 0, baiTrain: true,
    zone: { chiThuyen: false, ...zone },
    map: { walkable: () => true },
    hoaNpcCua: () => 0,
  });
  return { world, p, draws, pending, look };
}
function draw(s, pass = 0) { World.prototype.drawHeroBody.call(s.world, ctx, s.p, pass); }

test('training wing uses sex/action flight frame, retains one ground shadow, and avoids duplicate Noel pass', async () => {
  for (const [sex, act, frame] of [['m', 'stand', 12], ['m', 'run', 15], ['f', 'stand', 6], ['f', 'run', 9]]) {
    const s = setup({ sex, act, ready: false });
    draw(s);
    s.pending[0](true);
    await Promise.resolve();
    s.draws.length = 0;
    draw(s);
    const flight = s.draws.find((o) => o.act === 'Jump');
    assert.equal(flight.frame, frame);
    assert.equal(flight.y, s.p.y - 12);
    assert.equal(flight.shadow, false);
    assert.equal(s.draws.filter((o) => o.shadowOnly).length, 1);
    assert.equal(s.draws.filter((o) => o.act === 'Jump').length, 1);
    const elevated = s.draws.find((o) => o.shadowOnly);
    assert.equal(elevated.y, s.p.y);
    s.draws.length = 0;
    draw(s, 1);
    assert.equal(s.draws.length, 1);
    assert.equal(s.draws[0].shadowOnly, true);
    assert.equal(s.draws[0].y, s.p.y);
    s.draws.length = 0;
    draw(s, 2);
    assert.equal(s.draws.filter((o) => o.act === 'Jump').length, 1);
    assert.equal(s.draws.filter((o) => o.shadowOnly).length, 0);
  }
});

test('pending Jump readiness resolves once and uses normal render fallback until ready', async () => {
  const s = setup();
  draw(s);
  assert.deepEqual(s.draws.map((o) => o.act), ['NormalStand1']);
  assert.equal(s.pending.length, 1);
  draw(s);
  assert.equal(s.pending.length, 1);
  s.pending[0](true);
  await Promise.resolve();
  s.draws.length = 0;
  draw(s);
  assert.equal(s.draws.filter((o) => o.act === 'Jump').length, 1);
});

test('wing flight is disabled for town, boat, invalid appearance, transforms, and transient actions', () => {
  const cases = [
    Object.assign(setup(), { town: true }),
    setup({ zone: { chiThuyen: true } }),
    setup({ opts: { look: { wing: 0 } } }),
    setup({ opts: { look: { wing: 50 } } }),
    setup({ opts: { look: { riding: true } } }),
    setup({ opts: { look: { ids: { horse: 1 } } } }),
    setup({ opts: { person: { pt: true } } }),
    setup({ opts: { person: { tkb: true } } }),
    setup({ opts: { person: { kind: 'other', hoaNpc: 623 } } }),
    setup({ act: 'attack' }), setup({ act: 'sit' }), setup({ act: 'jump' }),
    setup({ act: 'hurt' }), setup({ act: 'die' }),
  ];
  for (const s of cases) {
    if (s.town) s.world.baiTrain = false;
    s.world.hoaNpcCua = () => s.p.hoaNpc || 0;
    draw(s);
    assert.equal(s.pending.length, 0);
    assert.equal(s.draws.some((o) => o.frame != null), false);
    assert.equal(s.draws.some((o) => o.shadowOnly), false);
  }
});
