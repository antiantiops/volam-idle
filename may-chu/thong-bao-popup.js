"use strict";
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const sample = { title: 'Đã mở Ép Đồ Tím', body: 'Tại Ba Lăng huyện, chọn lần lượt:', steps: ['Thợ rèn', 'Vật phẩm đúc', 'Mở cửa sổ Chế tạo'] };
const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
function content(title, body, steps) {
  if (typeof title !== 'string' || typeof body !== 'string' || !Array.isArray(steps)) fail('Nội dung không hợp lệ.');
  const text = (value, limit) => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= limit && !/[\u0000-\u001f\u007f]/.test(value.trim());
  if (!text(title, 80) || !text(body, 280) || steps.length > 4 || steps.some(s => !text(s, 64))) fail('Tiêu đề tối đa 80 ký tự, nội dung 280 ký tự, tối đa 4 bước (64 ký tự mỗi bước).');
  return { title: title.trim(), body: body.trim(), steps: steps.map(s => s.trim()) };
}

function store(root) {
  const file = path.join(root, 'thong-bao-popup.json');
  let saved;
  function read() {
    if (saved) return saved;
    let raw;
    try { raw = fs.readFileSync(file, 'utf8'); }
    catch (err) { if (err.code === 'ENOENT') return saved = { ...sample, id: null, rev: 'default' }; throw err; }
    const { title, body, steps, id, rev } = JSON.parse(raw);
    if (!(id === null || typeof id === 'string' && /^[a-f0-9-]{36}$/.test(id)) || typeof rev !== 'string' || !/^[a-f0-9-]{36}$/.test(rev)) throw new Error('Sai định dạng thông báo đã lưu.');
    return saved = { ...content(title, body, steps), id, rev };
  }
  function update(action, rev, draft) {
    const prev = read();
    if (prev.rev !== rev) fail('Thông báo đã đổi. Tải lại trang trước khi thao tác.', 409);
    let next;
    if (action === 'save') {
      if (prev.id) fail('Tắt thông báo trước khi sửa bản nháp.', 409);
      next = { ...content(draft.title, draft.body, draft.steps), id: null };
    } else if (action === 'on' || action === 'off') {
      if (Boolean(prev.id) === (action === 'on')) return prev;
      next = { ...prev, id: action === 'on' ? randomUUID() : null };
    } else fail('Thao tác không hợp lệ.');
    next.rev = randomUUID();
    fs.mkdirSync(root, { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(next), { mode: 0o600 });
    fs.renameSync(tmp, file);
    return saved = next;
  }
  return { read, update, active() { const { id, title, body, steps } = read(); return id ? { id, title, body, steps } : null; } };
}

let liveStore;
module.exports = { content, store, live: () => liveStore ??= store(require('./du-lieu').ROOT) };
