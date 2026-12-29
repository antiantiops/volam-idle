'use strict';
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { once } = require('node:events');
const { mkdtempSync } = require('node:fs');
const http = require('node:http');
const { createRequire } = require('node:module');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
let stage = 'setup', status;

async function main() {
  process.env.VL_DU_LIEU = mkdtempSync(join(tmpdir(), 'mingjiao-http-'));
  const load = createRequire(resolve('may-chu/api.js'));
  const { xuLyApi } = load('./api.js');
  const D = load('./du-lieu.js');
  const TG = load('./the-gioi.js');
  const ten = 'mingqa14', mk = randomBytes(12).toString('hex');
  const tk = D.taoTk(ten, mk, false);
  tk.nv[0] = { name: 'MingJiaoQA', sex: 'm', lvl: 150, series: 1, skills: {}, books: [], attr: {}, bag: [], equip: {} };
  D.ghiTk(tk);
  const server = http.createServer((req, res) => xuLyApi(req, res, req.url));
  let cookie = '';
  async function post(label, path, body, expected) {
    stage = label;
    status = undefined;
    const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
      method: 'POST', redirect: 'error', headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify(body)
    });
    status = response.status;
    const data = await response.json();
    assert.equal(status, expected);
    if (expected !== 200) assert.ok(data.loi);
    if (path === '/api/dang-nhap') {
      const cookies = response.headers.getSetCookie();
      assert.ok(Array.isArray(cookies) && cookies.length);
      cookie = cookies[0].split(';')[0];
      assert.ok(cookie.includes('='));
    }
    console.log(label, status);
    return data;
  }
  const login = label => post(label, '/api/dang-nhap', { ten, mk }, 200);
  const move = (zone, x) => TG.nhip(D.docTk(ten), { o: 0, s: { zone, tr: [[Date.now(), x, 1650, 0]] } });
  const nhap = '/api/ba-lang/nhap', hoc = '/api/ba-lang/hoc', body = { id: 14, o: 0 };
  const books = [1747, 1758, 1759, 1761, 1762];
  function check(h, rank = 1) {
    assert.equal(h.fac, 14);
    assert.equal(h.facKey, 'mingjiao');
    assert.deepEqual([...h.books].sort((a, b) => a - b), books);
    for (const id of books) {
      assert.equal(h.skills[id], id === 1747 ? rank : 1);
      assert.equal(h.skMin[id], 1);
    }
    for (const id of [1756, 1760, 99999]) {
      assert.ok(!Object.hasOwn(h.skills, id) && !Object.hasOwn(h.skMin, id));
    }
  }
  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    await login('login');
    await post('invalid slot', nhap, { ...body, o: D.SLOT_N }, 400);
    await post('invalid id', nhap, { ...body, id: 999 }, 404);
    await post('wrong faction', hoc, { ...body, id: 11 }, 404);
    move(52, 8820);
    await post('wrong zone', nhap, body, 403);
    move(53, 8000);
    await post('too far', nhap, body, 403);
    move(53, 8820);
    const denied = await post('learn before join', hoc, body, 403);
    assert.equal(denied.loi, 'Không phải đệ tử Minh Giáo');
    assert.equal(D.docTk(ten).nv[0].fac, undefined);

    check((await post('join', nhap, body, 200)).hero);
    check(D.docTk(ten).nv[0]);
    const fake = { ...body, skills: { 1747: 99, 1756: 99, 1760: 99, 99999: 99 }, books: [1756, 1760, 99999] };
    for (const label of ['learn', 'repeat learn']) {
      check((await post(label, hoc, fake, 200)).hero);
      check(D.docTk(ten).nv[0]);
    }
    check((await login('login again')).nv[0]);

    stage = 'save rank 7';
    const saved = D.docTk(ten);
    saved.nv[0].skills[1747] = 7;
    D.ghiTk(saved);
    check(D.docTk(ten).nv[0], 7);
    check((await post('repeat learn rank 7', hoc, fake, 200)).hero, 7);
    check(D.docTk(ten).nv[0], 7);
    check((await login('login rank 7')).nv[0], 7);
    check(D.docTk(ten).nv[0], 7);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
  console.log('Mingjiao HTTP PASS');
}
main().then(() => process.exit(0), err => {
  console.error('Mingjiao HTTP FAIL:', stage, err.name, 'status:', status ?? 'none');
  process.exit(1);
});
