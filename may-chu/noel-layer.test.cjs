const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../src/game/world.js'), 'utf8');
const start = source.indexOf('    const objs = !AN.vat');
const end = source.indexOf('    if (vc && !AN.fx)', start);
assert.notEqual(start, -1);
assert.notEqual(end, -1);
const drawBlock = source.slice(start, end);

function render(list, objects, bounds, behind = () => true) {
  const events = [];
  const context = {
    list, noelBounds: bounds, AN: { vat: false }, cam: {}, vw: 100, vh: 100, ctx: {},
    map: { objectsIn: () => objects, behind, drawObj: (_ctx, o) => events.push(o.name) },
    body: (e) => events.push(e.name),
  };
  vm.runInNewContext(drawBlock, context);
  return events;
}

test('draws Noel after non-overlapping gate parts, before Santa only when overlapping', () => {
  const santa = { name: 'Santa', kind: 'noelDecor', x: 10, y: 10 };
  const bounds = new Map([[santa, { left: 10, top: 10, right: 30, bottom: 30 }]]);
  const rightGate = { name: 'right', x: 30, y: 0, w: 10, h: 40 };
  const leftGate = { name: 'left', x: 0, y: 0, w: 9, h: 40 };
  assert.deepEqual(render([santa], [rightGate, leftGate], bounds), ['right', 'left', 'Santa']);
  const overlapping = { name: 'overlap', x: 20, y: 0, w: 15, h: 40 };
  assert.deepEqual(render([santa], [overlapping], bounds), ['Santa', 'overlap']);
});

test('preserves ordinary NPC sorting without Noel bounds', () => {
  const npc = { name: 'NPC', kind: 'npc', y: 10 };
  assert.deepEqual(render([npc], [{ name: 'tree', x: 0, y: 0, w: 1, h: 1 }], new Map()), ['NPC', 'tree']);
});
