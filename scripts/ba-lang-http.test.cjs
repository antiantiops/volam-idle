const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

test('Ba Lang HTTP admission checks session, catalog and NPC; stale saves preserve membership', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ba-lang-http-'));
  const previous = process.env.VL_DU_LIEU;
  process.env.VL_DU_LIEU = root;
  t.after(() => {
    if (previous === undefined) delete process.env.VL_DU_LIEU;
    else process.env.VL_DU_LIEU = previous;
    fs.rmSync(root, { recursive: true, force: true });
  });
  const { factions } = require('../assets/web/skill/skills.json');
  const D = require('../may-chu/du-lieu');
  const TG = require('../may-chu/the-gioi');
  const NG = require('../may-chu/npc-gan');
  const { xuLyApi } = require('../may-chu/api');
  const tk = D.taoTk('balang_test', 'test-pass');
  tk.admin = false;
  function reset(account = tk, series = 3) {
    account.nv[0] = { v: 1, slot: 0, name: 'Tester', sex: 'm', series, lvl: 10, exp: 0, gold: 0, xu: 0, bag: [], equip: {}, attr: {}, skills: {}, fac: null, camp: 0, dpV: 0 };
    D.ghiTk(account);
  }
  reset();
  const server = http.createServer((req, res) => {
    xuLyApi(req, res, req.url).catch(e => {
      if (!res.headersSent) res.statusCode = 500;
      res.end(String(e));
    });
  });
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  let cookie;
  async function request(url, body, method = 'POST') {
    const res = await fetch(base + url, { method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) });
    await res.text();
    return res;
  }
  const join = async id => (await request('/api/ba-lang/nhap', { o: 0, id })).status;
  assert.equal(await join(11), 401);
  const login = await request('/api/dang-nhap', { ten: tk.ten, mk: 'test-pass' });
  assert.equal(login.status, 200);
  cookie = login.headers.get('set-cookie').split(';')[0];
  const cases = [[11, 'wuhuntang', 3], [12, 'xiaoyao', 4], [13, 'yangmen', 0], [14, 'mingjiao', 1]];
  for (const [id] of cases.slice(1)) assert.equal(await join(id), 404, `missing faction ${id}`);
  const realIndex = factions.findIndex(f => f.id === 11);
  assert.ok(realIndex >= 0, 'missing real faction 11');
  const [real] = factions.splice(realIndex, 1);
  const size = factions.length;
  t.after(() => {
    factions.length = size;
    factions.splice(realIndex, 0, real);
  });
  factions.push({ id: 11, skills: [], nhap: 1 });
  assert.equal(await join(11), 404, 'malformed faction 11');
  factions.pop();
  function heartbeat(id) {
    const [npc] = NG.npcCua(53, 'nhap:' + id);
    assert.ok(npc, `missing NPC ${id}`);
    TG.nhip(D.docTk(tk.ten), { o: 0, s: { zone: 53, lvl: 10, tr: [[Date.now(), npc.x, npc.y, 0, 'stand', 0, 1, 0]] } });
  }
  const read = () => D.docTk(tk.ten).nv[0];
  heartbeat(11);
  const underlevel = D.docTk(tk.ten);
  underlevel.nv[0].lvl = 9;
  D.ghiTk(underlevel);
  assert.equal(await join(11), 400, 'wuhuntang below level 10');
  assert.equal(read().fac, null);
  reset(D.docTk(tk.ten));
  heartbeat(11);
  assert.equal(await join(11), 200, 'wuhuntang enrollment only');
  const enrolled = read();
  assert.equal(enrolled.fac, 11);
  assert.equal(enrolled.facKey, 'wuhuntang');
  assert.deepEqual(enrolled.skills, {});
  assert.equal(await join(11), 409, 'rejoin wuhuntang without catalog');
  factions.push(real);
  reset(D.docTk(tk.ten));
  heartbeat(11);
  assert.equal(await join(11), 200, 'real wuhuntang enrollment');
  const hero = structuredClone(read());
  assert.deepEqual(hero.bag.map(item => item.k).sort(), ['meleeweapon:71', 'meleeweapon:81']);
  assert.equal(new Set(hero.bag.map(item => item.u)).size, 2);
  assert.ok(hero.bag.every(item => item.s === 3));
  assert.equal(await join(11), 409);
  assert.deepEqual(read().bag, hero.bag);
  assert.deepEqual(hero.skills, {});
  hero.skills = { 1972: 1, 1974: 1 };
  assert.equal((await request('/api/nv/0', { hero }, 'PUT')).status, 200);
  assert.deepEqual(read().skills, { 1972: 1, 1974: 1 });
  assert.deepEqual(read().bag, hero.bag);
  hero.gold = 2600;
  const buyWeapon = num => require('../may-chu/do.js').lam(hero, { act: 'mua', k: 'meleeweapon:' + num, n: 1 }, 'qa|0');
  for (const num of [71, 72, 81, 82]) buyWeapon(num);
  assert.equal(hero.gold, 0);
  assert.equal(hero.bag.length, 6);
  const fullBag = structuredClone(hero.bag);
  assert.throws(() => buyWeapon(71), { code: 400, message: 'Ngân lượng không đủ' });
  assert.equal(hero.gold, 0);
  assert.deepEqual(hero.bag, fullBag);
  factions.pop();
  for (const [id, key, series] of cases) {
    factions.push({ id, key, series, minLevel: 10, sex: 'both', camp: 3, rank: 90, nhap: 1, skills: [4] });
  }
  for (const [id, key, series] of cases) {
    const wrong = (series + 1) % 5;
    reset(D.docTk(tk.ten), wrong);
    heartbeat(id === 14 ? 13 : id + 1);
    assert.equal(await join(id), 403, `wrong NPC for ${key}`);
    assert.equal(read().fac, null);
    heartbeat(id);
    assert.equal(await join(id), 400, `wrong series for ${key}`);
    assert.equal(read().fac, null);
    assert.equal(read().series, wrong);
    reset(D.docTk(tk.ten), series);
    const stale = structuredClone(read());
    heartbeat(id);
    assert.equal(await join(id), 200, key);
    function checkMembership(expectedSkills = {}) {
      const hero = read();
      assert.equal(hero.fac, id);
      assert.equal(hero.facKey, key);
      assert.equal(hero.series, series);
      assert.equal(hero.camp, 3);
      assert.equal(hero.rank, 90);
      assert.equal(hero.dpV, stale.dpV + 1);
      assert.deepEqual(hero.skills, expectedSkills);
    }
    checkMembership();
    assert.equal(await join(id), 409, `rejoin ${key}`);
    assert.equal((await request('/api/nv/0', { hero: stale }, 'PUT')).status, 200);
    checkMembership();
    const fresh = structuredClone(read());
    fresh.skills[4] = 1;
    assert.equal((await request('/api/nv/0', { hero: fresh }, 'PUT')).status, 200);
    checkMembership({ 4: 1 });
    assert.equal((await request('/api/nv/0', { hero: stale }, 'PUT')).status, 200);
    checkMembership({ 4: 1 });
  }
});
