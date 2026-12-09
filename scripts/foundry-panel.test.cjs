const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

class Element {
  constructor(tag) { this.tag = tag; this.className = ''; this.children = []; this.listeners = {}; this.attrs = {}; this.dataset = {}; this.style = {}; this.value = ''; this.open = false; this.disabled = false; }
  setAttribute(k, v) { this.attrs[k] = v; }
  append(...items) { this.children.push(...items); }
  prepend(...items) { this.children.unshift(...items); }
  replaceChildren(...items) { this.children = items; }
  addEventListener(name, fn) { this.listeners[name] = fn; }
  remove() { this.removed = true; }
  showModal() { this.open = true; }
  close() { this.open = false; }
  focus() { this.focused = true; this.listeners.focus?.(); }
  get childElementCount() { return this.children.length; }
  get textContent() { return this._text ?? this.children.map(x => x.textContent || '').join(''); }
  set textContent(v) { this._text = v; }
  get classList() { return { contains: name => this.className.split(/\s+/).includes(name) }; }
  querySelector(selector) {
    const match = el => selector[0] === '.' ? el.classList?.contains(selector.slice(1)) : el.tag === selector;
    const walk = el => { for (const child of el.children || []) { if (match(child)) return child; const found = walk(child); if (found) return found; } return null; };
    return walk(this);
  }
}
const document = { head: new Element('head'), body: new Element('body'), createElement: tag => new Element(tag), createTextNode: text => ({ textContent: text }) };
const source = fs.readFileSync('src/game/foundry-panel.js', 'utf8');
const { chonCheTao } = vm.runInThisContext(`(function (document) { ${source.replaceAll('export function', 'function')} return { chonCheTao, hieuUngCheTao }; })`)(document);
const walk = (root, predicate) => { const out = []; const visit = el => { for (const child of el.children || []) { if (predicate(child)) out.push(child); visit(child); } }; visit(root); return out; };
const byClass = (root, name) => walk(root, el => el.classList?.contains(name));
const opened = () => document.body.children.at(-1);
const click = el => el.listeners.click();
const tabs = [
  { id: 'lay', label: 'Forge', action: 'Forge', help: '', modes: [
    { id: 'basic', label: 'Basic', fields: [{ label: 'ore', options: [{ name: 'A', u: 11, icon: 'ore/a.png', count: 2 }] }, { label: 'gem', optional: true, options: [{ name: 'B', u: 22 }] }] },
    { id: 'multi', label: 'Multi', fields: [{ label: 'ingredients', multiple: true, options: [{ name: 'A', u: 11 }, { name: 'B', u: 22 }, { name: 'C', u: 33 }] }] },
    { id: 'tachDong', label: 'Tách dòng', fields: [{ label: 'ore', options: [{ name: 'Ore', u: 41, count: 6 }] }, { label: 'crystal', options: [{ name: 'Crystal', u: 42, count: 5 }] }] },
  ] },
  { id: 'mix', label: 'Mix', action: 'Mix', help: '', modes: [{ id: 'mix', label: 'Mix', fields: [{ label: 'dust', options: [{ name: 'C', u: 33 }] }] }] },
];
(async () => {
  let promise = chonCheTao(tabs), dlg = opened();
  let submit = walk(dlg, el => el.tag === 'button').at(-1), slots = byClass(dlg, 'foundry-slot');
  assert.equal(submit.disabled, true, 'required field blocks submit');
  assert.equal(slots[0].attrs['aria-pressed'], 'true', 'first slot active initially');
  click(byClass(dlg, 'foundry-item')[0]);
  assert.equal(byClass(dlg, 'foundry-count')[0].textContent, '×2');
  assert.equal(slots[0].dataset.uid, '11');
  assert.equal(byClass(dlg, 'foundry-slotbox')[0].children[0].tag, 'img', 'icon prepended inside slot');
  assert.equal(slots[0].attrs['aria-pressed'], 'true');
  assert.equal(submit.disabled, false);
  click(slots[0]);
  assert.equal(slots[0].dataset.uid, undefined, 'clicking occupied slot removes item');
  assert.equal(slots[0].attrs['aria-pressed'], 'true');
  click(byClass(dlg, 'foundry-item')[0]);
  assert.deepEqual(await (click(submit), promise), { id: 'basic', uids: [11] }, 'optional empty omitted');
  assert.equal(dlg.removed, true);
  assert.equal(document.head.children.at(-1).removed, true, 'submit cleans style');

  promise = chonCheTao(tabs); dlg = opened();
  const tabButtons = byClass(dlg, 'foundry-tabs').length ? walk(byClass(dlg, 'foundry-tabs')[0], el => el.tag === 'button') : [];
  click(byClass(dlg, 'foundry-item')[0]);
  click(tabButtons[1]);
  assert.equal(byClass(dlg, 'foundry-slot')[0].dataset.uid, undefined, 'tab switch resets selections');
  assert.equal(byClass(dlg, 'foundry-slot')[0].attrs['aria-pressed'], 'true', 'tab switch resets active slot');
  click(byClass(dlg, 'foundry-item')[0]);
  assert.deepEqual(await (click(walk(dlg, el => el.tag === 'button').at(-1)), promise), { id: 'mix', uids: [33] });

  promise = chonCheTao(tabs); dlg = opened();
  const modeButtons = walk(byClass(dlg, 'foundry-mode')[0], el => el.tag === 'button');
  click(modeButtons[1]);
  let stack = byClass(dlg, 'foundry-slot');
  assert.equal(stack.length, 8, 'multiple mode provides eight slots');
  assert.equal(stack[0].attrs['aria-pressed'], 'true', 'mode switch resets active slot');
  click(byClass(dlg, 'foundry-item')[0]);
  assert.equal(stack[1].attrs['aria-pressed'], 'true', 'selection advances active slot');
  click(byClass(dlg, 'foundry-item')[0]);
  assert.equal(walk(dlg, el => el.tag === 'button').at(-1).disabled, true, 'duplicate across stack rejected');
  click(stack[1]);
  assert.equal(stack[1].dataset.uid, undefined, 'occupied stack slot removes item');
  click(byClass(dlg, 'foundry-item')[1]);
  assert.deepEqual(await (click(walk(dlg, el => el.tag === 'button').at(-1)), promise), { id: 'multi', uids: [11, 22] }, 'stack preserves UID order');

  promise = chonCheTao(tabs); dlg = opened();
  const splitMode = walk(byClass(dlg, 'foundry-mode')[0], el => el.tag === 'button');
  click(splitMode[2]);
  let item = byClass(dlg, 'foundry-item')[0];
  assert.match(item.textContent, /×6/);
  click(item);
  click(byClass(dlg, 'foundry-slot')[1]);
  item = byClass(dlg, 'foundry-item')[0];
  assert.match(item.textContent, /×5/);
  click(item);
  assert.deepEqual(byClass(dlg, 'foundry-count').map(el => el.textContent), ['×1', '×1']);
  assert.deepEqual(await (click(walk(dlg, el => el.tag === 'button').at(-1)), promise), { id: 'tachDong', uids: [41, 42] });

  promise = chonCheTao(tabs); dlg = opened(); dlg.listeners.cancel({ preventDefault() {} });
  assert.equal(await promise, null, 'dialog cancel returns null');
  assert.equal(dlg.removed, true);
  assert.equal(document.head.children.at(-1).removed, true, 'cancel cleans style');
  console.log('foundry-panel: pass');
})().catch(error => { console.error(error); process.exitCode = 1; });
