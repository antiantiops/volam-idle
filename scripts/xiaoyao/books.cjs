const fs = require('node:fs'), assert = require('node:assert/strict');
const file = 'assets/data/ky-tran-cac.json', target = `overlay/${file}`;
const original = fs.readFileSync(`baseline/${file}`), raw = original.toString();
const data = JSON.parse(raw), sample = data.items['ms:5120'];
assert.equal(sample.dung.loai, 'sach');
const added = {};
for (const [key, n, chieu] of [['ms:5217', 'Kiếm Quyết Phù Vân', 1891], ['ms:5218', 'Cao Sơn Lưu Thủy', 1910]]) {
  assert.ok(!Object.hasOwn(data.items, key) && !raw.includes(JSON.stringify(key)), key);
  assert.ok(!Object.values(data.items).some(item => item.dung?.chieu === chieu), n);
  added[key] = {...sample, n, intro: `Dùng để học chiêu ${n} của phái Tiêu Dao khi đạt cấp 90.`,
    dung: {loai: 'sach', chieu, lv: 1, phai: 12, cap: 90}};
}
const marker = '"items":{';
assert.equal(raw.split(marker).length, 2);
const insert = JSON.stringify(added).slice(1, -1) + ',';
const output = raw.replace(marker, marker + insert);
assert.deepEqual(JSON.parse(output), {...data, items: {...data.items, ...added}});
fs.mkdirSync('overlay/assets/data', {recursive: true});
if (!fs.existsSync(target)) fs.writeFileSync(target, output, {flag: 'wx'});
const saved = fs.readFileSync(target, 'utf8');
assert.ok(saved === output, 'overlay conflict');
assert.ok(Buffer.from(saved.replace(insert, '')).equals(original), 'inverse mismatch');
console.log('Verified: no conflict, no sales, inverse byte-identical', Buffer.byteLength(insert), added);
