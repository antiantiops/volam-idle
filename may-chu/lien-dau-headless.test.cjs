'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');

test('World instantiates headless on Lien Dau 3397 and advances legal clickGround move', async () => {
  const mapData = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/web/map/map.json'), 'utf8'));
  const chr = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/data/char.json'), 'utf8'));

  const zone = mapData.zones.find((z) => z.id === 3397);
  assert.ok(zone, 'zone 3397 exists');
  const mapRec = mapData.maps && mapData.maps[zone.map];
  const jmoRec = mapData.jmo && mapData.jmo[zone.jmo];
  assert.ok(mapRec, 'map record ld397 exists');
  assert.ok(jmoRec, 'jmo 397 exists');

  const { GameMap } = await import(pathToFileURL(path.join(ROOT, 'src/game/map.js')).href);
  const { World } = await import(pathToFileURL(path.join(ROOT, 'src/game/world.js')).href);

  const gameMap = new GameMap(zone.map, mapRec, jmoRec, null, null);
  const start = [1176, 1344];
  const target = [1512, 1344];

  assert.equal(gameMap.walkable(start[0], start[1]), true, 'start [1176,1344] walkable');
  assert.equal(gameMap.walkable(target[0], target[1]), true, 'target [1512,1344] walkable');
  assert.equal(gameMap.walkable(NaN, 1344), false, 'NaN rejected by walkability');
  assert.equal(gameMap.walkable(1176, Infinity), false, 'Infinity rejected by walkability');
  assert.equal(gameMap.walkable(0, 0), false, 'blocked corner [0,0] rejected by walkability');
  assert.equal(gameMap.walkable(-10, 1344), false, 'out-of-bounds rejected by walkability');

  const P = {
    chr,
    maps: { scale: 0.75, maps: mapData.maps },
    skillDb: {},
    settings: {},
    jx: { look: () => ({}) },
    audio: { missile() {}, play() {}, npc() {} }
  };
  const startStats = chr.start.find((s) => s.series === 0 && s.sex === 0) || chr.start[0];
  const hero = {
    name: 'HeadlessTest',
    sex: 0,
    series: 0,
    lvl: 1,
    start: startStats,
    attr: { str: 0, dex: 0, vit: 0, eng: 0 },
    skills: {},
    equip: {}
  };

  const world = new World(P, gameMap, zone, hero, { at: start });
  assert.equal(world.player.x, start[0]);
  assert.equal(world.player.y, start[1]);
  assert.equal(world.player.alive, true);

  world.clickGround(target[0], target[1]);
  assert.ok(Array.isArray(world.player.path) && world.player.path.length > 0, 'path computed');

  const dt = 1 / 18;
  for (let i = 0; i < 10; i++) world.update(dt);

  assert.ok(world.player.x > start[0], `expected x > ${start[0]}, got ${world.player.x}`);
  assert.ok(world.player.x <= target[0], `expected x <= ${target[0]}, got ${world.player.x}`);
  assert.equal(gameMap.walkable(world.player.x, world.player.y), true, 'moved position remains walkable');
});
