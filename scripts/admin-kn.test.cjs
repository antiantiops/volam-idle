'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');

process.env.VL_DU_LIEU = fs.mkdtempSync(path.join(os.tmpdir(), 'vl-admin-kn-'));
const D = require('../may-chu/du-lieu');
const NK = require('../may-chu/nhat-ky');
const QT = require('../may-chu/quan-tri');

test('tang-kn grants once to the selected character only', async t => {
  const hero = { name: 'QaHero', created: '123', knTang: 0, lvl: 30, mt: 4, skills: { slash: 2 } };
  const tk = { ten: 'qaplayer', admin: false, nv: [{ ...structuredClone(hero), name: 'Other', created: '122' }, hero] };
  t.mock.method(D, 'docTk', ten => ten === tk.ten ? tk : null);
  const save = t.mock.method(D, 'ghiTk', () => {});
  t.mock.method(NK, 'ghi', () => {});
  const body = { ten: 'qaplayer', viec: 'tang-kn', o: 1, tenNv: 'QaHero', created: '123', cu: 0, diem: 20 };
  const grant = async overrides => QT.lam('xu-ly', { admin: true, ten: 'qaadmin' }, { ...body, ...overrides }, {});
  const reject = async overrides => {
    const before = structuredClone(tk);
    const writes = save.mock.callCount();
    await assert.rejects(() => grant(overrides));
    assert.deepEqual(tk, before);
    assert.equal(save.mock.callCount(), writes);
  };

  await reject({ tenNv: 'Wrong' });
  await reject({ created: '124' });
  for (const diem of [0, -1, 1.5, 1001, '20', 'bad', Number.MAX_SAFE_INTEGER]) await reject({ diem });
  tk.admin = true;
  await reject({});
  tk.admin = false;

  const before = structuredClone(tk);
  await grant({});
  assert.equal(save.mock.callCount(), 1);
  assert.deepEqual(tk.nv[0], before.nv[0]);
  const target = tk.nv[1];
  assert.equal(target.knTang, 20);
  for (const key of ['lvl', 'mt', 'skills']) assert.deepEqual(target[key], before.nv[1][key]);
  assert.ok(target.qtTin?.length === 1, 'missing qtTin notification');
  await reject({}); // Replay with stale cu: 0.
});
