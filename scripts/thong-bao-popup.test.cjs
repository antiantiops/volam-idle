const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const admin = require('../volam-admin-account.cjs');

async function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vl-popup-'));
  const origin = 'https://admin.example.test';
  const secret = 'fake-test-proxy-secret-0123456789';
  const secretPath = path.join(root, 'secret');
  fs.writeFileSync(secretPath, secret);
  const email = 'admin@example.test';
  const headers = { 'x-volam-admin-proxy': secret, 'x-userinfo': Buffer.from(JSON.stringify({sub:'test-admin',email,email_verified:true})).toString('base64'), cookie: 'mock-admin=yes' };
  const server = http.createServer((req, res) => {
    if (req.url === '/popup-fixture') return res.setHeader('Content-Type', 'text/html; charset=utf-8').end('<meta charset=utf-8><link rel=stylesheet href=/popup.css><button id=trigger>Game fixture</button><script type=module>import {capNhatThongBao} from "/popup.js";window.syncPopup=capNhatThongBao;</script>');
    if (req.url === '/popup.js' || req.url === '/popup.css') {
      const js = req.url.endsWith('.js');
      res.setHeader('Content-Type', js ? 'text/javascript' : 'text/css');
      return res.end(fs.readFileSync(path.join(__dirname, '..', 'src/game', `thong-bao-popup.${js ? 'js' : 'css'}`)));
    }
    handler(req, res).catch(() => { res.writeHead(500); res.end(); });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    fs.rmSync(root, { recursive: true, force: true });
  });
  const url = `http://127.0.0.1:${server.address().port}`;
  const handler = admin.createHandler({ D: { ROOT: root }, API: { tkPhien: req => req.headers.cookie === headers.cookie ? { admin: true, ten: 'admin' } : null }, allowedEmail: email, allowedOrigin: origin, secretPath });
  const portal = `${url}/admin/tao-tai-khoan?muc=thong-bao`;
  const get = (h = headers) => fetch(portal, {headers: h});
  const post = (params, h = headers, o = origin) => fetch(portal, {method:'POST', headers:{...h, origin:o}, body:new URLSearchParams(params), redirect:'manual'});
  return {root,url,portal,headers,origin,get,post};
}
const revision = html => html.match(/name="rev" value="([^"]+)"/)[1];

test('portal preview, quyền truy cập, lưu, bật/tắt, xung đột và lưu bền', async t => {
  const {root,get,post,headers} = await fixture(t);
  const page = await get();
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /aria-current="page">Thông báo/);
  const {store} = require('../may-chu/thong-bao-popup');
  assert.match(html, /Đang tắt/);
  const rev = revision(html);
  const draft = { rev, title: '<em>Thử</em>', body: 'Hướng dẫn', steps: 'Bước 1\nBước 2' };
  assert.equal((await get({ ...headers, cookie: '' })).status, 403);
  assert.equal((await post({ rev, action:'on' }, { ...headers, cookie: '' })).status, 403);
  assert.equal((await post({ rev, action:'on' }, headers, 'https://wrong.example.test')).status, 403);
  const preview = await post({...draft, action:'preview'});
  assert.equal(preview.status, 200);
  const shown = await preview.text();
  assert.match(shown, /Xem thử — không phát cho người chơi/);
  assert.match(shown, /&lt;em&gt;Thử&lt;\/em&gt;/);
  assert.doesNotMatch(shown, /<em>Thử<\/em>/);
  assert.equal(fs.existsSync(path.join(root, 'thong-bao-popup.json')), false);
  assert.equal(store(root).active(), null);
  assert.equal((await post({...draft, title:'', action:'save'})).status, 400);
  assert.equal((await post([['action','on'],['action','off'],['rev',rev]])).status, 400);
  assert.equal((await post({...draft, action:'save'})).status, 303);
  assert.equal(store(root).active(), null);
  assert.equal((await post({rev, action:'on'})).status, 409);
  const savedRev = revision(await (await get()).text());
  assert.equal((await post({rev:savedRev, action:'on'})).status, 303);
  const first = store(root).active();
  assert.deepEqual(first.steps, ['Bước 1','Bước 2']);
  assert.equal(first.title, draft.title);
  const onRev = revision(await (await get()).text());
  assert.equal((await post({...draft, rev:onRev, action:'save'})).status, 409);
  assert.equal((await post({rev:onRev, action:'off'})).status, 303);
  assert.equal(store(root).active(), null);
  const offRev = revision(await (await get()).text());
  assert.equal((await post({rev:offRev, action:'on'})).status, 303);
  assert.notEqual(store(root).active().id, first.id);
});

test('Chromium: xem thử web admin và popup game trên mobile', {skip:!process.env.POPUP_PLAYWRIGHT}, async t => {
  const { url,portal,headers,origin } = await fixture(t);
  const browserPortal = new URL(new URL(portal).pathname + new URL(portal).search, origin).href;
  const browser = await require(process.env.POPUP_PLAYWRIGHT).chromium.launch();
  try {
    const page = await browser.newPage({ viewport: {width:390,height:720}, hasTouch:true });
    page.setDefaultTimeout(5000);
    await page.route(`${browserPortal}*`, async route => {
      const req = route.request();
      const response = await fetch(portal, {method:req.method(), headers:{...req.headers(), ...headers}, body:req.postData() || undefined});
      await route.fulfill({status:response.status, headers:Object.fromEntries(response.headers), body:await response.text()});
    });
    assert.equal((await page.goto(browserPortal)).status(), 200);
    const previewResponse = page.waitForResponse(r => r.request().method() === 'POST' && r.url() === browserPortal);
    await page.getByRole('button', {name:'Xem thử', exact:true}).tap();
    const response = await previewResponse;
    assert.equal(response.status(), 200, response.status() === 200 ? undefined : (await response.text()).match(/<title>(.*?)<\/title>/)?.[1]);
    await page.getByRole('region', {name:'Bản xem thử'}).waitFor();
    assert.equal(await page.getByRole('heading', {name:'Đã mở Ép Đồ Tím'}).count(),1);
    assert.match(await page.locator('.thong-bao-editor').innerText(), /Đang tắt/);
    if (process.env.POPUP_PREVIEW_PNG) await page.screenshot({path:process.env.POPUP_PREVIEW_PNG,fullPage:true});
    await page.getByRole('button', {name:'Bật bản đã lưu cho người chơi'}).tap();
    await page.getByText('Đang bật', {exact:true}).waitFor();
    await page.getByRole('button', {name:'Tắt thông báo', exact:true}).tap();
    await page.getByText('Đang tắt', {exact:true}).waitFor();
    await page.goto(`${url}/popup-fixture`);
    await page.waitForFunction(() => typeof window.syncPopup === 'function');
    const setPopup = value => page.evaluate(value => window.syncPopup(value, 'char_account'), value);
    const dialog = page.getByRole('dialog');
    const sample = {id:'test-1', title:'Đã mở Ép Đồ Tím', body:'Tại Ba Lăng huyện, chọn lần lượt:',steps:['Thợ rèn','Vật phẩm đúc','Mở cửa sổ Chế tạo']};
    await setPopup(sample);
    await dialog.waitFor();
    const bounds = await dialog.boundingBox();
    assert.ok(bounds.x >= 0 && bounds.x+bounds.width <= 390);
    await dialog.getByRole('button',{name:'Đã hiểu'}).tap();
    await setPopup(sample);
    assert.equal(await dialog.count(),0);
    await page.reload();
    await page.waitForFunction(() => typeof window.syncPopup === 'function');
    await setPopup(sample);
    assert.equal(await dialog.count(),0);
    await setPopup({...sample,id:'test-2'});
    await dialog.waitFor();
    await setPopup(null);
    assert.equal(await dialog.count(),0);
    await setPopup({...sample,id:'test-3'});
    await dialog.waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await dialog.count(),0);
  } finally { await browser.close(); }
});
