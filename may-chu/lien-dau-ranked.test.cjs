const test = require('node:test');
const assert = require('node:assert/strict');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { lich } = require('./lien-dau-lich');
const { taoBang } = require('./lien-dau-xep-hang');

const ms = s => Date.parse(s.replace(' ', 'T') + ':00+07:00');
test('Lịch Việt Nam: ngày thường, cuối tuần và cuối mùa', () => {
  for (const [day, hours] of [['25', [18, 21]], ['26', [18, 21]], ['27', [18, 21]], ['28', [18]], ['29', []]]) {
    const date = `2026-12-${day}`;
    for (const hour of [18, 21]) {
      const start = ms(`${date} ${hour}:00`);
      assert.equal(lich(start - 1).suat, null);
      for (const minute of ['00', '15', '30', '45']) {
        const slot = `${date} ${hour}:${minute}`;
        for (const offset of [0, 899999]) {
          assert.equal(lich(ms(slot) + offset).suat, hours.includes(hour) ? slot : null, slot);
        }
      }
      assert.equal(lich(start + 3600000).suat, null);
    }
  }
  assert.equal(lich(ms('2027-01-01 18:00')).suat, '2027-01-01 18:00');
});

test('Đặt suất, tải lại, chốt thắng/hòa/thua và đổi mùa', t => {
  const tep = join(mkdtempSync(join(tmpdir(), 'lien-dau-')), 'ledger.json');
  let now = ms('2026-12-25 18:00');
  t.mock.method(Date, 'now', () => now);
  const player = { taiKhoan: 'test123', o: 0, ten: 'Test' };
  let bang = taoBang(tep);
  for (const [minute, thang, diem] of [['00', 0, 3], ['15', null, 4], ['30', 1, 4]]) {
    now = ms(`2026-12-25 18:${minute}`);
    const { suat } = lich(now);
    const id = `test-${minute}`;
    assert.equal(bang.datCho({ id, suat, ...player }), true);
    bang = taoBang(tep);
    assert.equal(bang.daDanh(player.taiKhoan, player.o, suat), true);
    assert.equal(bang.datCho({ id: `${id}-dup`, suat, ...player }), false);
    const result = { id, suat, che: 'bot1', doi: [[player], [{ bot: true }]], thang };
    assert.equal(bang.ghi(result), true);
    assert.equal(bang.ghi(result), false);
    assert.equal(bang.ds()[0].diem, diem);
  }
  bang = taoBang(tep);
  assert.deepEqual(bang.ds(), [{ n: 'Test', diem: 4, thang: 1, hoa: 1, thua: 1 }]);
  now = ms('2027-01-01 00:00') - 1;
  assert.equal(bang.ds().length, 1);
  now++;
  assert.deepEqual(bang.ds(), []);
});
