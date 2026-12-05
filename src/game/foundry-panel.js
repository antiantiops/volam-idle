export function chonCheTao(tabs) {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.setAttribute('aria-labelledby', 'foundry-title');
    const style = document.createElement('style');
    style.textContent = `
      dialog.foundry-panel { box-sizing:border-box; width:min(680px,calc(100vw - 24px)); max-height:calc(100dvh - 24px); overflow:auto; padding:20px; border:1px solid #92703b; border-radius:12px; background:#171717; color:#f3e5c5; font:16px/1.45 system-ui,sans-serif }
      dialog.foundry-panel::backdrop { background:#000a }
      .foundry-panel * { box-sizing:border-box }
      .foundry-panel h2 { margin:0 0 14px }
      .foundry-tabs,.foundry-fields,.foundry-actions { display:flex; flex-wrap:wrap; gap:8px }
      .foundry-tabs { margin-bottom:14px }
      .foundry-panel button,.foundry-panel select { min-height:42px; max-width:100%; padding:8px 12px; border:1px solid #876b40; border-radius:7px; background:#28231c; color:inherit; font:inherit }
      .foundry-panel button[aria-pressed="true"] { background:#735626; border-color:#d4af68 }
      .foundry-content { display:grid; grid-template-columns:minmax(220px,1fr) minmax(180px,.8fr); gap:18px }
      .foundry-fields { flex-direction:column }
      .foundry-fields fieldset,.foundry-mode { display:flex; flex-direction:column; gap:5px; min-width:0; margin:0; padding:0; border:0 }
      .foundry-help { white-space:pre-wrap }
      .foundry-actions { justify-content:flex-end; margin-top:18px }
      @media(max-width:520px) { .foundry-content { grid-template-columns:1fr } }
    `;
    dialog.className = 'foundry-panel';
    const title = document.createElement('h2');
    title.id = 'foundry-title';
    title.textContent = 'Chế tạo';
    const tabRow = document.createElement('div');
    tabRow.className = 'foundry-tabs';
    tabRow.setAttribute('role', 'group');
    tabRow.setAttribute('aria-label', 'Thao tác chế tạo');
    const content = document.createElement('div');
    content.className = 'foundry-content';
    const left = document.createElement('div');
    const right = document.createElement('div');
    right.className = 'foundry-help';
    const actions = document.createElement('div');
    actions.className = 'foundry-actions';
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = 'Đóng';
    const submit = document.createElement('button');
    submit.type = 'button';
    let tabIndex = 0, modeIndex = 0, settled = false;
    let currentUids = [];
    let selectors = [];
    const finish = (result) => {
      if (settled) return;
      settled = true;
      if (dialog.open) dialog.close();
      dialog.remove();
      style.remove();
      resolve(result);
    };
    const getMode = (tab) => tab.modes[modeIndex];
    const collect = () => {
      const mode = getMode(tabs[tabIndex]);
      const uids = [];
      for (let i = 0; i < mode.fields.length; i++) {
        const field = mode.fields[i];
        const values = selectors[i].map((select) => select.value ? Number(select.value) : null).filter((uid) => uid !== null);
        if (!field.optional && values.length === 0) return null;
        if (field.multiple && (values.length < 1 || values.length > 8)) return null;
        if (new Set(values).size !== values.length || values.some((uid) => !Number.isSafeInteger(uid) || uid <= 0)) return null;
        uids.push(...values);
      }
      return new Set(uids).size === uids.length ? uids : null;
    };
    const render = () => {
      const tab = tabs[tabIndex];
      if (!tabRow.childElementCount) tabs.forEach((item, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = item.label;
        button.addEventListener('click', () => { if (i !== tabIndex) { tabIndex = i; modeIndex = 0; render(); } });
        tabRow.append(button);
      });
      Array.from(tabRow.children).forEach((button, i) => button.setAttribute('aria-pressed', String(i === tabIndex)));
      left.replaceChildren();
      selectors = [];
      modeIndex = Math.min(modeIndex, tab.modes.length - 1);
      if (tab.modes.length > 1) {
        const label = document.createElement('label');
        label.className = 'foundry-mode';
        label.append(document.createTextNode('Chế độ'));
        const select = document.createElement('select');
        tab.modes.forEach((mode, i) => select.add(new Option(mode.label, String(i))));
        select.value = String(modeIndex);
        select.addEventListener('change', () => { modeIndex = Number(select.value); render(); left.querySelector('select').focus(); });
        label.append(select);
        left.append(label);
      }
      const mode = getMode(tab);
      const fieldBox = document.createElement('div');
      fieldBox.className = 'foundry-fields';
      mode.fields.forEach((field) => {
        const label = document.createElement('fieldset');
        const legend = document.createElement('legend');
        legend.textContent = field.label;
        label.append(legend);
        const group = [];
        const count = field.multiple ? 8 : 1;
        for (let i = 0; i < count; i++) {
          const select = document.createElement('select');
          select.setAttribute('aria-label', field.multiple ? `${field.label} ${i + 1}` : field.label);
          select.add(new Option(field.optional || field.multiple ? '— Không chọn —' : '— Chọn —', ''));
          field.options.forEach((option) => select.add(new Option(option.name, String(option.u))));
          select.addEventListener('change', update);
          label.append(select);
          group.push(select);
        }
        selectors.push(group);
        fieldBox.append(label);
      });
      left.append(fieldBox);
      right.replaceChildren();
      const help = document.createElement('p');
      help.textContent = [tab.help, mode.help].filter(Boolean).join('\n\n');
      right.append(help);
      if (typeof mode.describe === 'function') {
        const description = document.createElement('p');
        description.setAttribute('aria-live', 'polite');
        description.className = 'foundry-description';
        right.append(description);
      }
      const note = document.createElement('p');
      note.textContent = 'Máy chủ sẽ tính phí và tỷ lệ trước bước xác nhận cuối.';
      right.append(note);
      submit.textContent = tab.action;
      update();
    };
    const update = () => {
      currentUids = collect();
      submit.disabled = !currentUids;
      const description = right.querySelector('.foundry-description');
      const mode = getMode(tabs[tabIndex]);
      if (description) description.textContent = currentUids ? String(mode.describe(currentUids)) : '';
    };
    close.addEventListener('click', () => finish(null));
    submit.addEventListener('click', () => {
      const uids = collect();
      if (uids) finish({ id: getMode(tabs[tabIndex]).id, uids });
    });
    dialog.addEventListener('cancel', (event) => { event.preventDefault(); finish(null); });
    dialog.addEventListener('close', () => finish(null));
    actions.append(close, submit);
    content.append(left, right);
    dialog.append(title, tabRow, content, actions);
    document.head.append(style);
    document.body.append(dialog);
    render();
    dialog.showModal();
  });
}
