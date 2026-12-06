const art = (name) => `/src/game/foundry-art/${name}.png`;
const nativeTab = (id) => ['lay', 'duc', 'kham'].includes(id);

export function chonCheTao(tabs) {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.setAttribute('aria-labelledby', 'foundry-title');
    const style = document.createElement('style');
    style.textContent = `
      dialog.foundry-panel{box-sizing:border-box;width:min(440px,calc(100vw - 16px));max-height:calc(100dvh - 16px);overflow:auto;padding:12px;border:4px ridge #987345;border-radius:5px;background:linear-gradient(135deg,#493923,#17130f 24%,#211a12 75%,#523e25);color:#ead7aa;font:14px/1.35 system-ui,sans-serif;box-shadow:inset 0 0 0 2px #21180e,0 10px 40px #000b}
      dialog.foundry-panel::backdrop{background:#000b}.foundry-panel *{box-sizing:border-box}.foundry-panel button{min-height:42px;padding:7px 10px;border:1px solid #80633a;border-radius:3px;background:linear-gradient(#383027,#201b16);color:inherit;font:inherit;cursor:pointer}.foundry-panel button:focus-visible{outline:2px solid #e4c06f;outline-offset:2px}.foundry-panel button[aria-pressed=true]{background:linear-gradient(#90703a,#553d1d);border-color:#e6c575;color:#fff1c6}
      .foundry-title{margin:0 0 9px;text-align:center;font-size:18px;color:#f2d991;text-shadow:0 1px #000}.foundry-tabs{display:flex;gap:5px;overflow:auto;padding:2px 1px 8px;border-bottom:1px solid #80633a}.foundry-tabs button{white-space:nowrap;min-height:38px}.foundry-content{display:grid;grid-template-columns:minmax(0,1fr) minmax(125px,.7fr);gap:10px;padding:10px 0}.foundry-chamber{position:relative;min-width:0;padding:8px;border:1px solid #987345;background:radial-gradient(ellipse,#47371f 0%,#241c13 72%);overflow:hidden}.foundry-chamber:before{content:"";position:absolute;width:140px;height:140px;border:2px solid #c29a50;border-radius:50%;left:50%;top:48%;transform:translate(-50%,-50%);opacity:.36;pointer-events:none}.foundry-fields{position:relative;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;justify-items:center}.foundry-fields fieldset{display:contents}.foundry-fields legend{grid-column:1/-1;width:100%;text-align:center;color:#dec27d}.foundry-slot{display:flex;flex-direction:column;align-items:center;gap:3px;width:100%;max-width:100px;padding:0!important;border:0!important;background:transparent!important;font-size:12px}.foundry-slot:first-of-type{grid-column:1/-1;max-width:116px}.foundry-slotbox{position:relative;display:grid;place-items:center;width:58px;height:58px;border:2px ridge #aa8245;background:#100e0b;box-shadow:inset 0 0 8px #000}.foundry-slot:first-of-type .foundry-slotbox{width:78px;height:78px}.foundry-slotbox img{max-width:100%;max-height:100%;object-fit:contain}.foundry-slotbox .foundry-count{position:absolute;right:2px;bottom:0;color:#fff;background:#000b;font-size:11px}.foundry-empty{font-size:20px;color:#9b8358}.foundry-help{min-width:0;padding:10px;border:1px solid #6f5835;background:#17140f;color:#bed68e}.foundry-help p{margin:0 0 9px;white-space:pre-wrap}.foundry-help .foundry-description{color:#f0d78e}.foundry-mode{display:flex;flex-wrap:wrap;gap:4px;margin-top:8px}.foundry-mode button{min-height:38px}.foundry-picker{border-top:1px solid #80633a;padding-top:8px}.foundry-picker h3{margin:0 0 6px;font-size:13px;color:#e1c47e}.foundry-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(52px,1fr));gap:5px}.foundry-item{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-width:0!important;min-height:62px!important;padding:4px!important;text-align:center;font-size:11px!important}.foundry-item img{width:34px;height:34px;object-fit:contain}.foundry-item span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.foundry-actions{display:flex;justify-content:space-between;margin-top:7px;padding-top:8px;border-top:2px ridge #987345}.foundry-actions button{flex:1}.foundry-emptybag{color:#ad9a77}
      dialog.foundry-panel{background-image:url("${art('shell')}");background-size:100% auto;background-repeat:no-repeat;background-color:#241810}
      .foundry-panel .foundry-content{min-height:233px;background-image:var(--foundry-page,none);background-size:100% 100%;background-repeat:no-repeat}
      .foundry-panel .foundry-chamber{background:#20140738}.foundry-panel .foundry-chamber:before{display:none}
      .foundry-panel .foundry-help{background:#17140fcc}
      .foundry-panel .foundry-tab-art,.foundry-panel .foundry-tab-art[aria-pressed=true],.foundry-panel .foundry-action-art{background-image:var(--button-art);background-repeat:no-repeat;background-size:100% 200%;text-shadow:0 1px 3px #000,0 -1px 3px #000}
      .foundry-panel .foundry-tab-art[aria-pressed=true]{background-position:0 100%}
      .foundry-panel .foundry-action-art{background-size:100% 300%}.foundry-panel .foundry-action-art:hover:not(:disabled){background-position:0 100%}.foundry-panel .foundry-action-art:active:not(:disabled){background-position:0 50%}
      @media(max-width:480px){
        dialog.foundry-panel{padding:8px;background-image:none}
        .foundry-panel .foundry-content{grid-template-columns:minmax(0,1fr);min-height:0;background-image:none}
        .foundry-panel .foundry-chamber{background-color:#201407dd;background-image:linear-gradient(#201407bb,#201407bb),var(--foundry-page,none);background-size:auto,250% auto;background-position:center,right top;background-repeat:repeat, repeat-y}
        .foundry-panel .foundry-fields{grid-template-columns:repeat(2,minmax(0,1fr))}
        .foundry-panel .foundry-tab-art,.foundry-panel .foundry-tab-art[aria-pressed=true],.foundry-panel .foundry-action-art,.foundry-panel .foundry-action-art:hover:not(:disabled),.foundry-panel .foundry-action-art:active:not(:disabled){background-image:linear-gradient(180deg,#60451f,#38250f);background-size:auto;background-position:center}
        .foundry-panel .foundry-tab-art[aria-pressed=true]{background-image:linear-gradient(180deg,#96702e,#60451f)}
        .foundry-panel .foundry-action-art:disabled{background-image:linear-gradient(180deg,#39332a,#24211c)}
        .foundry-panel .foundry-tab-art:focus-visible,.foundry-panel .foundry-action-art:focus-visible{outline:2px solid #ffe28a;outline-offset:2px}
        .foundry-panel .foundry-slot[aria-pressed=true] .foundry-slotbox{border-color:#d5ad5a}
        .foundry-help{min-height:80px}.foundry-grid{grid-template-columns:repeat(4,minmax(0,1fr))}
      }
    `;
    dialog.className = 'foundry-panel';
    const title = document.createElement('h2'); title.id = 'foundry-title'; title.className = 'foundry-title'; title.textContent = 'Chế tạo';
    const tabRow = document.createElement('div'); tabRow.className = 'foundry-tabs'; tabRow.setAttribute('role', 'group'); tabRow.setAttribute('aria-label', 'Thao tác chế tạo');
    const content = document.createElement('div'); content.className = 'foundry-content';
    const left = document.createElement('section'); left.className = 'foundry-chamber'; left.setAttribute('aria-label', 'Nguyên liệu chế tạo');
    const right = document.createElement('section'); right.className = 'foundry-help';
    const picker = document.createElement('section'); picker.className = 'foundry-picker';
    const pickerTitle = document.createElement('h3'); pickerTitle.textContent = 'Túi đồ — chọn vật phẩm';
    const grid = document.createElement('div'); grid.className = 'foundry-grid'; grid.setAttribute('role', 'group'); grid.setAttribute('aria-label', 'Vật phẩm trong túi'); picker.append(pickerTitle, grid);
    const actions = document.createElement('div'); actions.className = 'foundry-actions';
    const close = document.createElement('button'); close.type = 'button'; close.textContent = 'Đóng';
    const submit = document.createElement('button'); submit.type = 'button';
    let tabIndex = 0, modeIndex = 0, activeField = 0, activeSlot = 0, settled = false, selectors = [];
    const finish = (result) => {
      if (settled) return;
      settled = true;
      if (dialog.open) dialog.close();
      dialog.remove();
      style.remove();
      resolve(result);
    };
    const getMode = (tab) => tab.modes[modeIndex];
    const iconUrl = (icon) => {
      if (typeof icon !== 'string' || !icon) return '';
      const parts = icon.replaceAll('\\', '/').split('/');
      if (parts.some((part) => !part || part === '.' || part === '..')) return '';
      return `assets/web/icon/${parts.map(encodeURIComponent).join('/')}`;
    };
    const collect = () => {
      const mode = getMode(tabs[tabIndex]), uids = [];
      for (let i = 0; i < mode.fields.length; i++) {
        const field = mode.fields[i];
        const values = selectors[i].map((button) => button.dataset.uid ? Number(button.dataset.uid) : null).filter((uid) => uid !== null);
        if (!field.optional && values.length === 0) return null;
        if (field.multiple && (values.length < 1 || values.length > 8)) return null;
        if (new Set(values).size !== values.length || values.some((uid) => !Number.isSafeInteger(uid) || uid <= 0)) return null;
        uids.push(...values);
      }
      return new Set(uids).size === uids.length ? uids : null;
    };
    const update = () => {
      const uids = collect();
      submit.disabled = !uids;
      const description = right.querySelector('.foundry-description');
      if (description) description.textContent = uids ? String(getMode(tabs[tabIndex]).describe(uids)) : '';
      selectors.forEach((group, fieldIndex) => group.forEach((button) => {
        const box = button.querySelector('.foundry-slotbox');
        box.replaceChildren();
        if (!button.dataset.uid) {
          const empty = document.createElement('span');
          empty.className = 'foundry-empty';
          empty.textContent = '+';
          box.append(empty);
          return;
        }
        const field = getMode(tabs[tabIndex]).fields[fieldIndex];
        const option = field.options.find((item) => String(item.u) === button.dataset.uid);
        const name = document.createElement('span');
        name.textContent = option?.name || button.dataset.name || '';
        box.append(name);
        const src = iconUrl(button.dataset.icon);
        if (src) {
          const img = document.createElement('img');
          img.src = src;
          img.alt = '';
          img.onerror = () => img.remove();
          box.prepend(img);
        }
        if (option?.count != null) {
          const count = document.createElement('span');
          count.className = 'foundry-count';
          count.textContent = `×${option.count}`;
          box.append(count);
        }
      }));
      selectors.forEach((group, fi) => group.forEach((button, si) => button.setAttribute('aria-pressed', String(fi === activeField && si === activeSlot))));
    };
    const setActive = (fieldIndex, slotIndex, focus = false) => {
      activeField = fieldIndex;
      activeSlot = slotIndex;
      selectors.forEach((group, fi) => group.forEach((button, si) => button.setAttribute('aria-pressed', String(fi === activeField && si === activeSlot))));
      renderPicker(getMode(tabs[tabIndex]));
      if (focus) selectors[activeField]?.[activeSlot]?.focus();
    };
    const renderPicker = (mode) => {
      const field = mode.fields[activeField];
      grid.replaceChildren();
      if (!field || !field.options.length) {
        const empty = document.createElement('p');
        empty.className = 'foundry-emptybag';
        empty.textContent = field ? 'Không có vật phẩm phù hợp trong túi.' : 'Không có ô vật phẩm.';
        grid.append(empty);
        return;
      }
      pickerTitle.textContent = `Túi đồ — ${field.label}`;
      field.options.forEach((option) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'foundry-item';
        button.setAttribute('aria-label', `${option.name}${option.count != null ? `, số lượng ${option.count}` : ''}`);
        const src = iconUrl(option.icon);
        if (src) {
          const img = document.createElement('img');
          img.src = src;
          img.alt = '';
          img.onerror = () => img.remove();
          button.append(img);
        }
        const name = document.createElement('span');
        name.textContent = option.name;
        button.append(name);
        if (option.count != null) {
          const count = document.createElement('span');
          count.textContent = `×${option.count}`;
          button.append(count);
        }
        button.addEventListener('click', () => {
          const target = selectors[activeField]?.[activeSlot];
          if (!target) return;
          target.dataset.uid = String(option.u);
          target.dataset.name = String(option.name);
          target.dataset.icon = option.icon || '';
          const next = field.multiple ? selectors[activeField].findIndex((slot) => !slot.dataset.uid) : -1;
          setActive(activeField, next < 0 ? activeSlot : next, true);
          update();
        });
        grid.append(button);
      });
    };
    const render = () => {
      const tab = tabs[tabIndex];
      const hasArt = nativeTab(tab.id);
      content.setAttribute('style', hasArt ? `--foundry-page:url("${art(tab.id)}")` : '');
      submit.className = hasArt ? 'foundry-action-art' : '';
      submit.setAttribute('style', hasArt ? `--button-art:url("${art(`act-${tab.id}`)}")` : '');
      if (!tabRow.childElementCount) tabs.forEach((item, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = item.label;
        if (nativeTab(item.id)) {
          button.className = 'foundry-tab-art';
          button.setAttribute('style', `--button-art:url("${art(`tab-${item.id}`)}")`);
        }
        button.addEventListener('click', () => {
          if (i === tabIndex) return;
          tabIndex = i; modeIndex = 0; activeField = 0; activeSlot = 0; selectors = [];
          render();
        });
        tabRow.append(button);
      });
      Array.from(tabRow.children).forEach((button, i) => button.setAttribute('aria-pressed', String(i === tabIndex)));
      modeIndex = Math.min(modeIndex, tab.modes.length - 1);
      activeField = Math.min(activeField, getMode(tab).fields.length - 1);
      const mode = getMode(tab);
      selectors = [];
      left.replaceChildren();
      const fields = document.createElement('div');
      fields.className = 'foundry-fields';
      mode.fields.forEach((field, fi) => {
        const fieldset = document.createElement('fieldset');
        const legend = document.createElement('legend');
        legend.textContent = field.label;
        fieldset.append(legend);
        const group = [];
        for (let si = 0; si < (field.multiple ? 8 : 1); si++) {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'foundry-slot';
          button.setAttribute('aria-label', `${field.label}, ô ${si + 1}: ${field.options.length} vật phẩm khả dụng`);
          const box = document.createElement('span'); box.className = 'foundry-slotbox';
          const empty = document.createElement('span'); empty.className = 'foundry-empty'; empty.textContent = '+'; box.append(empty);
          const label = document.createElement('span'); label.textContent = field.multiple ? `${field.label} ${si + 1}` : field.label;
          button.append(box, label);
          button.addEventListener('click', () => {
            if (button.dataset.uid) {
              delete button.dataset.uid; delete button.dataset.name; delete button.dataset.icon;
              setActive(fi, si);
              update();
            } else setActive(fi, si);
          });
          button.addEventListener('focus', () => setActive(fi, si));
          group.push(button);
          fieldset.append(button);
        }
        selectors.push(group);
        fields.append(fieldset);
      });
      left.append(fields);
      right.replaceChildren();
      const help = document.createElement('p');
      help.textContent = [tab.help, mode.help].filter(Boolean).join('\n\n');
      right.append(help);
      if (typeof mode.describe === 'function') {
        const description = document.createElement('p');
        description.className = 'foundry-description';
        description.setAttribute('aria-live', 'polite');
        right.append(description);
      }
      if (tab.modes.length > 1) {
        const modes = document.createElement('div'); modes.className = 'foundry-mode'; modes.setAttribute('role', 'group'); modes.setAttribute('aria-label', 'Chế độ');
        tab.modes.forEach((item, i) => {
          const button = document.createElement('button'); button.type = 'button'; button.textContent = item.label;
          button.setAttribute('aria-pressed', String(i === modeIndex));
          button.addEventListener('click', () => {
            if (i === modeIndex) return;
            modeIndex = i; activeField = 0; activeSlot = 0; selectors = [];
            render();
          });
          modes.append(button);
        });
        right.append(modes);
      }
      submit.textContent = tab.action;
      renderPicker(mode);
      update();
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
    dialog.append(title, tabRow, content, picker, actions);
    document.head.append(style);
    document.body.append(dialog);
    render();
    dialog.showModal();
  });
}

export function hieuUngCheTao(tabId) {
  if (!nativeTab(tabId) || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches || !document.body) return;
  const holder = document.createElement('div');
  holder.className = 'foundry-effect';
  holder.setAttribute('aria-hidden', 'true');
  holder.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;inset:50% auto auto 50%;width:240px;height:200px;transform:translate(-50%,-50%)';
  const positions = tabId === 'duc' ? [[52, 3]] : [[tabId === 'lay' ? 2 : 0, tabId === 'lay' ? 0 : -2], [120, 0]];
  for (const [x, y] of positions) {
    const sprite = document.createElement('div');
    sprite.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:120px;height:200px;background:url("${art('effect')}") no-repeat`;
    // ponytail: use 60 ms from the SPR header; match client runtime timing once measured.
    sprite.animate([{ backgroundPositionY: '0px' }, { backgroundPositionY: '-5400px' }], { duration: 1620, easing: 'steps(27, end)' });
    holder.append(sprite);
  }
  document.body.append(holder);
  setTimeout(() => holder.remove(), 1620);
}
