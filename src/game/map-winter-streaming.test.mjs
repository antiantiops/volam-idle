import assert from "node:assert/strict";
import { GameMap } from "./map.js";

const idle = globalThis.requestIdleCallback, Img = globalThis.Image, doc = globalThis.document;
const jobs = [];
globalThis.requestIdleCallback = (fn) => jobs.push(fn);
globalThis.document = { createElement: () => {
  let width, height;
  return { set width(v) { width = v; }, set height(v) { height = v; }, get width() { return width; }, get height() { return height; }, getContext: () => ({ drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(width * height * 4) }), putImageData() {} }) };
} };
globalThis.Image = class { constructor() { this.complete = true; this.naturalWidth = 10; this.width = 10; this.height = 10; } set src(v) { this.url = v; } };
try {
  const map = Object.create(GameMap.prototype);
  map.w = 2304; map.h = 768; map.tiles = { size: 768, nx: 3, ny: 1, base: "", dir: "", cache: new Map() };
  const draws = [];
  map.drawBg({ drawImage: (im, x) => draws.push([im, x]) }, { x: 0, y: 0 }, 768, 768, true);
  assert.equal(draws.length, 2);
  assert.equal(jobs.length, 1, "adjacent tile snow preparation scheduled");
  const adjacent = map.tiles.cache.get("2_0");
  assert.equal(adjacent.complete, true, "base remains drawable while snow work waits");
  while (jobs.length) jobs.shift()();
  draws.length = 0;
  map.drawBg({ drawImage: (im, x) => draws.push([im, x]) }, { x: 768, y: 0 }, 768, 768, true);
  assert.equal(draws.length, 2);
  draws.length = 0;
  jobs.length = 0;
  const plain = Object.create(GameMap.prototype);
  plain.w = 2304; plain.h = 768; plain.tiles = { size: 768, nx: 3, ny: 1, base: "", dir: "", cache: new Map() };
  plain.drawBg({ drawImage: (im, x) => draws.push([im, x]) }, { x: 0, y: 0 }, 768, 768, false);
  assert.equal(jobs.length, 0, "nonwinter does not enqueue snow");

  const streamed = Object.create(GameMap.prototype);
  streamed.w = 2304; streamed.h = 2304; streamed.tiles = { size: 768, nx: 3, ny: 3, base: "", dir: "", cache: new Map() }; streamed.objectsIn = () => [];
  const visibleWait = streamed.warm({ x: 768, y: 768 }, 768, 768, true);
  assert.equal(visibleWait.length, 4, "only four visible tiles enter loading wait");
  assert.equal(streamed.tiles.cache.size, 9, "visible tile plus clipped ring requested");
  assert.equal(streamed.tiles.cache.get("0_0").fetchPriority, "low");
  const first = streamed.tiles.cache.get("1_1");
  streamed.warm({ x: 768, y: 768 }, 768, 768, true);
  assert.equal(streamed.tiles.cache.size, 9, "repeated warm deduplicates requests");
  assert.equal(streamed.tiles.cache.get("1_1"), first, "visible image reused");
  streamed.warm({ x: 0, y: 0 }, 768, 768);
  assert.equal(streamed.tiles.cache.get("0_0").fetchPriority, "auto", "ring tile promoted when visible");
  assert.equal(streamed.warm({ x: 0, y: 0 }, 768, 768).length, 4, "default warm waits only visible tiles");
} finally { globalThis.requestIdleCallback = idle; globalThis.Image = Img; globalThis.document = doc; }
