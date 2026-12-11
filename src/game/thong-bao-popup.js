let open = null, currentKey;

export function capNhatThongBao(announcement, account) {
  const key = announcement && account ? `vl_thongBao:${account}:${announcement.id}` : null;
  if (key === currentKey) return;
  currentKey = key;
  if (open) { open.close(); open.remove(); open = null; }
  if (!key) return;
  try { if (localStorage.getItem(`vl_thongBao:${account}`) === announcement.id) return; } catch {}
  const dialog = document.createElement('dialog');
  dialog.className = 'thong-bao-popup';
  const add = (tag, text, parent = dialog) => {
    const el = document.createElement(tag);
    el.textContent = text;
    parent.append(el);
    return el;
  };
  add('p', 'TIN MỚI').className = 'thong-bao-kicker';
  add('h2', announcement.title).id = 'thong-bao-popup-title';
  dialog.setAttribute('aria-labelledby', 'thong-bao-popup-title');
  add('p', announcement.body);
  if (announcement.steps.length) {
    const steps = add('ol', '');
    for (const step of announcement.steps) add('li', step, steps);
  }
  const button = add('button', 'Đã hiểu');
  const dismiss = () => {
    try { localStorage.setItem(`vl_thongBao:${account}`, announcement.id); } catch {}
    dialog.close();
    dialog.remove();
    if (open === dialog) open = null;
  };
  button.addEventListener('click', dismiss);
  dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
  document.body.append(dialog);
  dialog.showModal();
  open = dialog;
}
