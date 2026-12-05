const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

class Element {
  constructor(tag) { this.tag = tag; this.className = ''; this.children = []; this.listeners = {}; this.attrs = {}; this.value = ''; this.open = false; this.disabled = false; }
  setAttribute(k, v) { this.attrs[k] = v; }
  append(...items) { this.children.push(...items); }
  replaceChildren(...items) { this.children = items; }
  add(item) { this.children.push(item); }
  addEventListener(name, fn) { this.listeners[name] = fn; }
  remove() { this.removed = true; }
  showModal() { this.open = true; }
  close() { this.open = false; }
  focus() { this.focused = true; }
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
class Option extends Element { constructor(text, value) { super('option'); this.textContent = text; this.value = value; } }
const document = { head: new Element('head'), body: new Element('body'), createElement: tag => new Element(tag), createTextNode: text => ({ textContent: text }) };
const source = fs.readFileSync('src/game/foundry-panel.js', 'utf8');
const chonCheTao = vm.runInThisContext(`(function (document, Option) { ${source.replace('export function', 'function')}; return chonCheTao; })`)(document, Option);
const buttons = root => { const out = []; const walk = el => { for (const child of el.children || []) { if (child.tag === 'button') out.push(child); walk(child); } }; walk(root); return out; };
const selects = root => { const out = []; const walk = el => { for (const child of el.children || []) { if (child.tag === 'select') out.push(child); walk(child); } }; walk(root); return out; };
const opened = () => document.body.children.at(-1);
const choose = (select, value) => { select.value = String(value); select.listeners.change(); };
const tabs = [
  { label: 'Forge', action: 'Forge', help: '', modes: [
    { id: 'basic', label: 'Basic', fields: [{ label: 'ore', options: [{ name: 'A', u: 11 }] }, { label: 'gem', optional: true, options: [{ name: 'A', u: 11 }, { name: 'B', u: 22 }] }] },
    { id: 'multi', label: 'Multi', fields: [{ label: 'ingredients', multiple: true, options: [{ name: 'A', u: 11 }, { name: 'B', u: 22 }] }] },
  ] },
  { label: 'Mix', action: 'Mix', help: '', modes: [{ id: 'mix', label: 'Mix', fields: [{ label: 'dust', options: [{ name: 'C', u: 33 }] }] }] },
];
(async () => {
  let promise = chonCheTao(tabs); let dlg = opened(); let btn = buttons(dlg); let sels = selects(dlg);
  assert.equal(btn.at(-1).disabled, true, 'required field blocks submit');
  choose(sels[1], 11); assert.equal(btn.at(-1).disabled, false);
  assert.deepEqual(await (btn.at(-1).listeners.click(), promise), { id: 'basic', uids: [11] }, 'optional empty omitted');
  assert.equal(dlg.removed, true);

  promise = chonCheTao(tabs); dlg = opened(); btn = buttons(dlg); sels = selects(dlg);
  choose(sels[1], 11); choose(sels[2], 11); assert.equal(btn.at(-1).disabled, true, 'duplicate across roles rejected');
  btn.at(-2).listeners.click(); assert.equal(await promise, null, 'close cancels'); assert.equal(dlg.removed, true);

  promise = chonCheTao(tabs); dlg = opened(); btn = buttons(dlg); choose(selects(dlg)[1], 11); btn[1].listeners.click();
  assert.equal(buttons(dlg).at(-1).disabled, true);
  sels = selects(dlg); choose(sels[0], 33); assert.equal((await (buttons(dlg).at(-1).listeners.click(), promise)).id, 'mix', 'tab change clears old selections');

  promise = chonCheTao(tabs); dlg = opened(); btn = buttons(dlg); sels = selects(dlg);
  choose(sels[0], 1);
  const stacks = selects(dlg).slice(1);
  assert.equal(stacks.length, 8); choose(stacks[0], 11); choose(stacks[1], 11); assert.equal(buttons(dlg).at(-1).disabled, true, 'duplicate stack selections rejected');
  choose(stacks[1], 22); assert.equal(buttons(dlg).at(-1).disabled, false);
  assert.deepEqual(await (buttons(dlg).at(-1).listeners.click(), promise), { id: 'multi', uids: [11, 22] }, 'multiple preserves UID order');

  promise = chonCheTao(tabs); dlg = opened(); dlg.listeners.cancel({ preventDefault() {} });
  assert.equal(await promise, null, 'dialog cancel returns null'); assert.equal(dlg.removed, true);
  assert.equal(document.head.children.at(-1).removed, true, 'cancel cleans style');
  console.log('foundry-panel: pass');
})().catch(error => { console.error(error); process.exitCode = 1; });
