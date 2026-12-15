import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JxChar } from '../src/char/jx-char.js';

const root = new URL('../assets/web/jxchar/', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('wing/manifest.json', root), 'utf8'));
const meta = JSON.parse(await readFile(new URL('jxchar.json', root), 'utf8'));
const wingIds = Object.keys(manifest).map(Number);

function makeChar() {
  const char = new JxChar('', meta);
  const bodyFile = char.partFile({ sex: 'm', parts: { body: 1 } }, 'body', 0);
  char.partFile = () => 1;
  char.file = (fi) => fi === 1 ? ['body', 0, 0, 1] : meta.files[fi - 1];
  char.actIndex = () => 0;
  char.mainPart = () => 'body';
  char.frameAt = () => 0;
  char.row = () => 0;
  char.shadowFile = () => 0;
  char._wingImage = (id) => ({ loaded: { canvas: { id }, entry: manifest[String(id).padStart(2, '0')] ?? manifest[id] } });
  char.order = () => [meta.parts.body.code];
  char._sheets.set(1, { canvas: { id: 'body' }, rects: [{ x: 3, y: 4, w: 100, h: 120, ox: 20, oy: 30 }] });
  return { char, bodyFile };
}

test('manifest wings draw with exact direction, position, depth, and 4x timing', () => {
  assert.ok(wingIds.length > 0);
  for (const id of wingIds) {
    const entry = manifest[String(id).padStart(2, '0')] ?? manifest[id];
    assert.ok(entry, `manifest entry ${id}`);
    for (let dir = 0; dir < 8; dir++) {
      const { char } = makeChar();
      const look = { sex: 'm', wing: id, parts: { body: 1 }, key: 'fixture' };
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
      char.draw(ctx, look, opt);
      const wingDraws = draws.filter((d) => d[0]?.id === id);
      const joined = (id === 4 || id === 5) && (dir === 3 || dir === 5);
      assert.equal(wingDraws.length, joined ? 2 : 1, `wing ${id}, dir ${dir}`);
      const wd = wingDraws[0];
      const expectedFrame = char._wingFrame(entry, 121 * 4);
      assert.deepEqual(wd.slice(1, 5), [expectedFrame * 160, dir * 140, 160, 140]);
      assert.deepEqual(wd.slice(5), [
        Math.round(200 + (20 - meta.anchor[0] + 100 / 2 - 80 + 5 * Math.sin(dir * Math.PI / 4)) * 2),
        Math.round(300 + (30 - meta.anchor[1] + 120 * 0.23 - 61 - 2 * Math.cos(dir * Math.PI / 4)) * 2),
        320, 280,
      ]);
      const bodyIndex = draws.findIndex((d) => d[0]?.id === 'body');
      const wingIndex = draws.indexOf(wd);
      const afterBody = id === 50 || id === 51 ? dir >= 3 && dir <= 5 : dir === 4;
      assert.ok(afterBody ? wingIndex > bodyIndex : wingIndex < bodyIndex,
        `wing ${id}, dir ${dir} depth order`);
      assert.equal(clips.length, Number(joined));
      assert.equal(clipped, false);
      if (joined) {
        assert.ok(draws.indexOf(wingDraws[1]) > bodyIndex);
        assert.equal(wingDraws[1].clipped, true);
        assert.deepEqual([...wingDraws[1]], [...wd]);
        assert.deepEqual(clips[0].slice(0, 4), [wd[5] + (dir === 3 ? 162 : 158), wd[6] + 122, 8, 10]);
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
