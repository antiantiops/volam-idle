import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const { GameMap } = await import(pathToFileURL(resolve('src/game/map.js')));
const map = Object.assign(Object.create(GameMap.prototype), {
  gw: 100, gh: 100, cw: 24, ch: 12, grid: new Uint8Array(10000).fill(1),
});

function bothWays(a, b, expected) {
  assert.equal(map.clear(...a, ...b), expected, `${a} to ${b}`);
  assert.equal(map.clear(...b, ...a), expected, `${b} to ${a}`);
}

bothWays([12, 6], [12, 1200], false);
bothWays([36, 18], [84, 18], true);
bothWays([36, 18], [60, 30], true);
map.grid[1 * map.gw + 2] = 0;
bothWays([36, 18], [84, 18], false);
bothWays([36, 18], [60, 30], false);

// Exact replay needs row 112: floor(1344 / 12).
map.gh = 113;
map.grid = new Uint8Array(map.gw * map.gh).fill(1);
bothWays([1182.767473970511, 1342.8720876715815], [1176, 1344], true);
