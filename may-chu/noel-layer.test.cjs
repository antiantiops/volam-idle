const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../src/game/world.js'), 'utf8');
const start = source.indexOf('    const objs = !AN.vat');
const end = source.indexOf('    if (noelOn && !AN.fx)', start);
assert.notEqual(start, -1);
assert.notEqual(end, -1);
const drawBlock = source.slice(start, end);

function render(list, objects, bounds, behind = () => true) {
  const events = [];
  const context = {
    list, noelBounds: bounds, noelOn: false, AN: { vat: false }, cam: {}, vw: 100, vh: 100, ctx: {},
    map: { objectsIn: () => objects, oImgs: [], behind, drawObj: (_ctx, o) => events.push(o.name) },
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

test('snow uses Noel gate, honors reduced motion and advances smoothly', () => {
  const gate = source.slice(source.indexOf('    const noelOn ='), source.indexOf(';', source.indexOf('    const noelOn =')) + 1);
  const renderStart = source.indexOf('    if (noelOn && !AN.fx)');
  const render = source.slice(renderStart, source.indexOf('    if (vc && !AN.fx)', renderStart));
  const winter = fs.readFileSync(require.resolve('../src/game/winter.js'), 'utf8').replace(/\bexport\s+/g, '');
  const run = ({ zone = 53, active = true, fx = false, reduced = false, hideObjects = false, time = 1 } = {}) => {
    const moves = [];
    const ctx = {
      save() {}, restore() {}, translate() {}, beginPath() {}, fill() {}, arc() {},
      moveTo(x, y) { moves.push([x, y]); },
      set fillStyle(value) {},
    };
    const script = `${winter}\n${gate}\n${render}`;
    vm.runInNewContext(script, {
      AN: { vat: hideObjects, fx, nen: true }, zone: { id: zone }, noelDecorActive: active,
      time, ctx, cam: { x: 0, y: 0 }, vw: 200, vh: 100,
      matchMedia: () => ({ matches: reduced }),
    });
    return moves;
  };
  const first = run();
  const second = run({ time: 1.1 });
  assert.ok(first.length > 0);
  assert.notDeepEqual(first, second);
  assert.equal(run({ active: false }).length, 0);
  assert.equal(run({ zone: 52 }).length, 0);
  assert.equal(run({ fx: true }).length, 0);
  assert.equal(run({ reduced: true }).length, 0);
  assert.equal(run({ hideObjects: true }).length, 0);
});
