import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JxChar } from '../src/char/jx-char.js';

const root = new URL('../assets/web/jxchar/', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('wing/manifest.json', root), 'utf8'));
const meta = JSON.parse(await readFile(new URL('jxchar.json', root), 'utf8'));
const wingIds = Object.keys(manifest).map(Number);
const calibrated = { 1: [1, 6], 2: [1, 3], 3: [1, 6], 6: [2, 4], 7: [1, 2], 8: [2, 0], 9: [1, 3], 10: [0, 3], 11: [1, 3], 42: [1, 6], 43: [1, 3], 44: [2, 2], 50: [0, 6], 51: [0, 3] };

function makeChar() {
  const char = new JxChar('', meta);
  const bodyFile = char.partFile({ sex: 'm', parts: { body: 1 } }, 'body', 0);
  char.partFile = (_, part) => part === 'head' ? 2 : part === 'hair' ? 3 : 1;
  char.file = (fi) => fi <= 3 ? ['body', 0, 0, 1] : meta.files[fi - 1];
  char.actIndex = () => 0;
  char.mainPart = () => 'body';
  char.frameAt = () => 0;
  char.row = () => 0;
  char.shadowFile = () => 0;
  char._wingImage = (id) => ({ loaded: { canvas: { id }, entry: manifest[String(id).padStart(2, '0')] ?? manifest[id] } });
  char.order = () => [meta.parts.body.code, meta.parts.head.code];
  char._sheets.set(1, { canvas: { id: 'body' }, rects: [{ x: 3, y: 4, w: 100, h: 120, ox: 20, oy: 30 }] });
  char._sheets.set(2, { ...char._sheets.get(1), canvas: { id: 'head' } });
  char._sheets.set(3, { ...char._sheets.get(1), canvas: { id: 'hair' } });
  return { char, bodyFile };
}

test('manifest wings draw with exact direction, position, depth, and 4x timing', (t) => {
  let sampleCanvas;
  let sampleReads = 0;
  const previousOffscreenCanvas = globalThis.OffscreenCanvas;
  globalThis.OffscreenCanvas = class {
    constructor() { sampleCanvas = this; this.width = 1; this.height = 1; }
    getContext() {
      return {
        clearRect() {},
        drawImage: (...args) => { this.lastSample = args; },
        getImageData: () => {
          sampleReads++;
          const data = new Uint8ClampedArray(this.width * 4);
          for (let x = 40; x <= 54; x++) data[x * 4 + 3] = 255;
          data[90 * 4 + 3] = 255;
          return { data };
        },
      };
    }
  };
  t.after(() => {
    if (previousOffscreenCanvas === undefined) delete globalThis.OffscreenCanvas;
    else globalThis.OffscreenCanvas = previousOffscreenCanvas;
  });
  assert.ok(wingIds.length > 0);
  // Wing06 revision 2532e3da8b05, indexed by direction.
  const wing06XY = [[38, 88], [56, 103], [49, 91], [45, 93], [38, 94], [31, 93], [27, 91], [32, 103]];
  for (const id of wingIds) {
    const entry = manifest[String(id).padStart(2, '0')] ?? manifest[id];
    assert.ok(entry, `manifest entry ${id}`);
    for (let dir = 0; dir < 8; dir++) {
      const { char } = makeChar();
      char.meta.anchor = [68, 80];
      const look = { sex: 'm', wing: id, parts: { body: 1, head: 1 }, key: 'fixture' };
      const draws = [];
      const clips = [];
      let clipped = false;
      const ctx = {
        globalAlpha: 1, imageSmoothingEnabled: false,
        save() {}, beginPath() {}, ellipse: (...args) => clips.push(args),
        clip: () => { clipped = true; }, restore: () => { clipped = false; },
        drawImage: (...args) => draws.push(Object.assign(args, { clipped })),
      };
      const opt = { act: 'fixture', dir, x: 200, y: 300, scale: 2, wingMs: 121 * 4 };
      const readsBefore = sampleReads;
      char.draw(ctx, look, opt);
      const wingDraws = draws.filter((d) => d[0]?.id === id);
      assert.equal(wingDraws.length, 1, `wing ${id}, dir ${dir}`);
      const wd = wingDraws[0];
      const expectedFrame = char._wingFrame(entry, 121 * 4);
      const sampled = id < 50 && (dir === 3 || dir === 5);
      assert.deepEqual(wd.slice(1, 5), [expectedFrame * 160, dir * 140, 160, 140]);
      const shoulderX = sampled ? (dir === 3 ? 53 : 41) : 50 + 5 * Math.sin(dir * Math.PI / 4);
      const shoulderY = 120 * 0.23 - 2 * Math.cos(dir * Math.PI / 4);
      const offsets = id < 50 ? ({ 0: [0, -4], 3: [3, 2], 4: [0, 4], 5: [-3, 2] }[dir] || [0, 0]) : [0, 0];
      const [back, rise] = calibrated[id] || [0, 0];
      const angle = dir * Math.PI / 4;
      const dx = Math.round(back * Math.sin(angle)), dy = Math.round(-back / 2 * Math.cos(angle)) - rise;
      assert.deepEqual(wd.slice(5), id === 6 ? [...wing06XY[dir], 320, 280] : [
        Math.round(200 + (20 - char.meta.anchor[0] + shoulderX - 80 + offsets[0] + dx) * 2),
        Math.round(300 + (30 - char.meta.anchor[1] + shoulderY - 61 + offsets[1] + dy) * 2),
        320, 280,
      ]);
      const bodyIndex = draws.findIndex((d) => d[0]?.id === 'body');
      const wingIndex = draws.indexOf(wd);
      const headIndex = draws.findIndex((d) => d[0]?.id === 'head');
      assert.ok(bodyIndex >= 0 && headIndex > bodyIndex);
      const rear = dir >= 3 && dir <= 5;
      assert.ok(((id === 50 || id === 51) && dir === 4) || (id === 5 && sampled) ? wingIndex === draws.length - 1 :
        id === 5 && (dir === 3 || dir === 5) ? wingIndex > headIndex :
          !rear || (id === 6 && sampled) ? wingIndex < bodyIndex :
            id < 50 ? wingIndex > headIndex : bodyIndex < wingIndex && wingIndex < headIndex,
        `wing ${id}, dir ${dir} depth order`);
      assert.equal(clips.length, 0);
      assert.equal(clipped, false);
      assert.equal(draws.filter((d) => d[0]?.id === 'body').length, 1);
      const angled = [2, 3, 5, 6].includes(dir);
      const expectedReads = id === 6 ? (angled ? 11 : 2) : Number(sampled);
      assert.equal(sampleReads - readsBefore, expectedReads);
      if (expectedReads) {
        const lastRow = id === 6 ? (angled ? 22 : 18) : Math.round(shoulderY);
        assert.deepEqual(sampleCanvas.lastSample.slice(1), [3, 4 + lastRow, 100, 1, 0, 0, 100, 1]);
        char.draw(ctx, look, opt);
        assert.equal(sampleReads - readsBefore, expectedReads, 'same sprite rows must be cached');
      }
      for (let ms = 0; ms <= 120; ms++) {
        const duration = Math.max(entry.durationMs || 0, entry.timesMs.at(-1) + Math.max(1, entry.timesMs.at(-1) - entry.timesMs.at(-2)));
        const phase = ((ms % duration) + duration) % duration;
        const expected = entry.frames === 1 ? 0 : Math.max(0, entry.timesMs.findLastIndex((time) => phase >= time));
        assert.equal(char._wingFrame(entry, ms * 4), expected, `wing ${id} timing ${ms}`);
      }
      for (const staticId of [50, 51]) {
        if (!manifest[String(staticId)]) continue;
        assert.equal(char._wingFrame(manifest[String(staticId)], 0), 0);
        assert.equal(char._wingFrame(manifest[String(staticId)], 4 * 1000), 0);
      }
    }
  }
});

for (const id of [4, 5]) test(`split wing ${id} draws correct layer cells, depth, timing, and shared projection`, () => {
  const { char } = makeChar();
  char.fxOf = {};
  const entry = manifest[`0${id}`];
  const intact = char._wingImage;
  const layers = ['left', 'right'].map(id => ({ canvas: { id } }));
  const sequence = id === 4 ? ['LLRRRRRLL', 'LLLLLLLLL', 'LLLLLLLLL', 'LLLLLLLLL', 'RRLLLLLRR', 'RRRRRRRRR', 'RRRRRRRRR', 'RRRRRRRRR']
    : ['LRRRLLLLL', 'RRRRRRRRR', 'RRRRRRRRR', 'RRRRRRRRR', 'RLLLRRRRR', 'LLLLLLLLL', 'LLLLLLLLL', 'LLLLLLLLL'];
  const deltas = id === 4 ? [[0, -3], [4, -2], [6, 0], [4, 2], [0, 3], [-4, 2], [-6, 0], [-4, -2]]
    : [[0, -1], [1, -1], [2, 0], [1, 1], [0, 1], [-1, 1], [-2, 0], [-1, -1]];
  const look = { sex: 'm', wing: id, parts: { body: 1, head: 1 }, key: 'fixture' };
  for (let dir = 0; dir < 8; dir++) for (let frame = 0; frame < 9; frame++) {
    const draw = (image, parts = look.parts, orderFn) => {
      const calls = [];
      char._wingImage = image;
      const ctx = { globalAlpha: 1, drawImage: (...args) => calls.push(args) };
      char.draw(ctx, { ...look, parts }, { act: 'fixture', dir, orderFn, x: 200, y: 300, scale: 1, wingMs: entry.timesMs[frame] * 4 });
      return calls;
    };
    const baseline = draw(intact).find(([image]) => image.id === id);
    assert.ok(baseline);
    const split = draw(() => ({ loaded: { layers, entry } }));
    const [far, near] = sequence[dir][frame] === 'L' ? ['right', 'left'] : ['left', 'right'];
    const body = ['body', 'head'];
    assert.deepEqual(split.map(([image]) => image.id), dir === 0 ? [far, near, ...body]
      : dir >= 3 && dir <= 5 ? [...body, far, near] : [far, ...body, near], `dir ${dir}, frame ${frame}`);
    if (id === 5 && (dir === 2 || dir === 6)) {
      const img = () => ({ loaded: { layers, entry } });
      const ids = (calls) => calls.map(([image]) => image.id);
      assert.deepEqual(ids(draw(img, { body: 1 })), [far, 'body', near]);
      assert.deepEqual(ids(draw(img, look.parts, () => [meta.parts.body.code, meta.parts.head.code, meta.parts.head.code])),
        [far, 'body', 'head', 'head', near]);
    }
    if (id === 5 && (dir === 3 || dir === 5)) {
      const img = () => ({ loaded: { layers, entry } });
      const ids = (calls) => calls.map(([image]) => image.id);
      assert.deepEqual(ids(draw(img, { body: 1 })), ['body', far, near]);
      const late = ['lhand', 'rhand', 'lweapon', 'rweapon'];
      const partFile = char.partFile;
      const file = char.file;
      char.partFile = (l, part, ai) => late.includes(part) ? 4 + late.indexOf(part) : partFile(l, part, ai);
      char.file = fi => fi >= 4 && fi <= 7 ? file(1) : file(fi);
      late.forEach((part, i) => char._sheets.set(4 + i, { ...char._sheets.get(1), canvas: { id: part } }));
      const parts = Object.fromEntries(['body', 'hair', 'head', ...late].map(part => [part, 1]));
      const order = () => Object.keys(parts).map(part => meta.parts[part].code);
      assert.deepEqual(ids(draw(img, parts, order)), [...Object.keys(parts), far, near]);
      assert.deepEqual(ids(draw(intact, parts, order)), [...Object.keys(parts), id]);
      char.partFile = partFile;
      char.file = file;
    }
    const [dx, dy] = deltas[dir];
    for (const [image, ...rect] of split) {
      if (image.id !== far && image.id !== near) continue;
      assert.deepEqual(rect, [frame * 160, dir * 140, 160, 140, baseline[5] + dx, baseline[6] + dy, 160, 140]);
    }
  }
});
