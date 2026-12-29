import assert from 'node:assert/strict';
import { installVoCong } from '../../src/game/vocong.js';

class Game {}
installVoCong(Game);
const game = Game.prototype.misArea ? new Game() : Game;
const targets = [{ alive: true, x: 0, y: 0 }, { alive: true, x: 1, y: 0 }];
const impact = { spr: 'impact' };
const d = { dmgR: 100, move: 0, a: [,,, impact] };
const hits = [], effects = [];
Object.assign(game, {
  vcDich: () => targets,
  misHit: (_, e) => hits.push(e),
  vfxAt: (key, an, e, h) => effects.push([key, an, e, h]),
});
for (const id of [1972, 1979, 1981, 1983, 1985, 1]) {
  for (let cast = 0; cast < 60; cast++) {
    const src = { id, root: id };
    hits.length = effects.length = 0;
    for (let i = 0; i < 3; i++) game.misArea({ src, d, t: 1, hit: new Map() }, 0, 0);
    assert.deepEqual(hits, [...targets, ...targets, ...targets], `hits ${id}/${cast}`);
    assert.deepEqual(effects, id === 1 ? [] : targets.map(e => ['impact', impact, e, 0]), `FX ${id}/${cast}`);
  }
}

const draws = [];
game.P = { vc: { draw: (_, key, frame) => draws.push([key, frame]) } };
const spr = '34a8676b08';
const missile = { src: { id: 1974 }, life: 15, x: 0, y: 0, d: { h: 0, a: [{ spr, n: 96, interval: 1 }] } };
game.mis = [missile];
function layer(ground) {
  draws.length = 0;
  game.vcDraw(null, null, ground);
  return draws.slice();
}
const directions = new Set();
for (let i = 0; i < 8; i++) {
  missile.a = i * Math.PI / 4;
  missile.t = 0;
  const start = layer(false)[0]?.[1];
  assert.equal(start % 12, 0);
  assert.equal(start, ((i + 6) % 8) * 12);
  assert.ok(start >= 0 && start < 96);
  directions.add(start);
  for (let t = 0; t < 15; t++) {
    missile.t = t;
    assert.deepEqual(layer(true), []);
    assert.deepEqual(layer(false), [[spr, start + Math.min(t, 11)]]);
  }
}
assert.equal(directions.size, 8);
missile.d.a[0] = { spr: '37737f61aa', n: 24, interval: 1 };
missile.t = 0;
assert.deepEqual(layer(true), [['37737f61aa', 0]]);
assert.deepEqual(layer(false), []);
