const art = (name) => `/src/game/foundry-art/${name}.png`;
const nativeTab = (id) => ['lay', 'duc', 'kham'].includes(id);

export function chonCheTao(tabs, onForge) {
  return new Promise((resolve, reject) => {
    const dialog = document.createElement('dialog');
    dialog.setAttribute('aria-labelledby', 'foundry-title');
    const style = document.createElement('style');
    style.textContent = `
      dialog.foundry-panel{box-sizing:border-box;width:min(440px,calc(100vw - 16px));max-height:calc(100dvh - 16px);overflow:auto;padding:12px;border:4px ridge #987345;border-radius:5px;background:linear-gradient(135deg,#493923,#17130f 24%,#211a12 75%,#523e25);color:#ead7aa;font:14px/1.35 system-ui,sans-serif;box-shadow:inset 0 0 0 2px #21180e,0 10px 40px #000b}
      dialog.foundry-panel::backdrop{background:#000b}.foundry-panel *{box-sizing:border-box}.foundry-panel button{min-height:42px;padding:7px 10px;border:1px solid #80633a;border-radius:3px;background:linear-gradient(#383027,#201b16);color:inherit;font:inherit;cursor:pointer}.foundry-panel button:focus-visible{outline:2px solid #e4c06f;outline-offset:2px}.foundry-panel button[aria-pressed=true]{background:linear-gradient(#90703a,#553d1d);border-color:#e6c575;color:#fff1c6}
      dialog.foundry-review{box-sizing:border-box;width:min(440px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:auto;padding:12px;border:3px ridge #987345;background:#211a12;color:#ead7aa;font:14px/1.4 system-ui,sans-serif}.foundry-review-content{max-height:min(60dvh,480px);overflow:auto;overflow-wrap:anywhere}.foundry-review-tooltip{padding:calc(var(--tip-indent) / 2) var(--tip-indent);background:var(--tip-bg);color:#fff;text-align:center;overflow-wrap:anywhere;font:var(--tip-font) / var(--tip-line) var(--tip-family),"VK Sans Serif 13",monospace;text-shadow:1px 0 #000,-1px 0 #000,0 1px #000,0 -1px #000,1px 1px #000,-1px -1px #000,1px -1px #000,-1px 1px #000}.foundry-review-content>p{color:#ffd47a}.foundry-review-actions{display:flex;gap:8px;margin-top:10px}.foundry-review-actions button{flex:1;min-height:44px}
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
      dialog.foundry-panel[data-foundry-tab=lay]{width:min(405px,calc(100vw - 16px));height:min(287px,calc((100vw - 16px) * .708642));max-width:none;container-type:inline-size;padding:0;border:0;border-radius:0;overflow:hidden;background:#1b1d14 url("${art('shell')}") center/100% 100% no-repeat}
      dialog.foundry-panel[data-foundry-tab=tinhLuyen]{width:min(405px,calc(100vw - 16px));height:min(287px,calc((100vw - 16px) * .708642));max-width:none;container-type:inline-size;padding:0;border:0;border-radius:0;overflow:hidden;background:#1b1d14 url("${art('shell')}") center/100% 100% no-repeat}
      [data-foundry-tab=tinhLuyen]>.foundry-title{position:absolute;width:1px;height:1px;clip-path:inset(50%);overflow:hidden}
      [data-foundry-tab=tinhLuyen]>.foundry-tabs{position:absolute;inset:7.2% 4.2% auto;height:7%;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:0;padding:0;border:0;overflow:visible}
      [data-foundry-tab=tinhLuyen]>.foundry-tabs>button{min-height:0;padding:0;border:0;color:transparent;background:none;text-shadow:none}
      [data-foundry-tab=lay]>.foundry-title{position:absolute;width:1px;height:1px;clip-path:inset(50%);overflow:hidden}
      [data-foundry-tab=lay]>.foundry-tabs{position:absolute;inset:7.2% 4.2% auto;height:7%;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:0;padding:0;border:0;overflow:visible}
      [data-foundry-tab=lay]>.foundry-tabs>button{min-height:0;padding:0;border:0;color:transparent;background:none;text-shadow:none}
      [data-foundry-tab=lay]>.foundry-tabs>[data-tab=lay]{grid-column:2}
      :is([data-foundry-tab=lay],[data-foundry-tab=duc],[data-foundry-tab=kham],[data-foundry-tab=tinhLuyen])>.foundry-tabs>[data-tab=tinhLuyen]{grid-column:1;position:relative;color:transparent;text-shadow:none;background:#10190e url("${art('tab-tinh-luyen')}") top/100% 200% no-repeat;font-size:0;white-space:nowrap}
      :is([data-foundry-tab=lay],[data-foundry-tab=duc],[data-foundry-tab=kham],[data-foundry-tab=tinhLuyen])>.foundry-tabs>[data-tab=tinhLuyen][aria-pressed=true]{background-position:0 100%}
      :is([data-foundry-tab=lay],[data-foundry-tab=duc],[data-foundry-tab=kham],[data-foundry-tab=tinhLuyen])>.foundry-tabs>[data-tab=lay]{grid-column:2}
      :is([data-foundry-tab=lay],[data-foundry-tab=duc],[data-foundry-tab=kham],[data-foundry-tab=tinhLuyen])>.foundry-tabs>[data-tab=duc]{grid-column:3}
      :is([data-foundry-tab=lay],[data-foundry-tab=duc],[data-foundry-tab=kham],[data-foundry-tab=tinhLuyen])>.foundry-tabs>[data-tab=kham]{grid-column:4}
      [data-foundry-tab=lay]>.foundry-tabs>[data-tab=duc]{grid-column:3}
      [data-foundry-tab=lay]>.foundry-tabs>[data-tab=kham]{grid-column:4}
      [data-foundry-tab=lay]>.foundry-tabs>button[aria-pressed=true]{box-shadow:inset 0 -1px #d0cfab;background:#dde3b225}
      .foundry-panel[data-foundry-tab=lay]>.foundry-tabs>[data-tab=lay].foundry-tab-art{background-image:url("${art('tab-lay')}");background-size:100% 200%;background-position:0 0}
      .foundry-panel[data-foundry-tab=lay]>.foundry-tabs>[data-tab=lay].foundry-tab-art[aria-pressed=true]{background-image:url("${art('tab-lay')}");background-position:0 100%}
      .foundry-panel[data-foundry-tab=lay]>.foundry-tabs>[data-tab=lay].foundry-tab-art[aria-pressed=true]{color:#f5e8ad;text-shadow:0 1px 2px #000;background-color:#17140fcc;background-image:linear-gradient(#17140fcc,#17140fcc),url("${art('tab-lay')}");background-size:34% 28%,100% 200%;background-position:center,0 100%;background-repeat:no-repeat}
      .foundry-panel[data-foundry-tab=lay] .foundry-tab-art:focus-visible,.foundry-panel[data-foundry-tab=lay] .foundry-action-art:focus-visible{outline:2px solid #ffe28a;outline-offset:2px}
      [data-foundry-tab=lay]>.foundry-content{position:absolute;inset:14% 4.2% 8%;display:block;padding:0;min-height:0;background:var(--foundry-page) center/100% 100% no-repeat}
      [data-foundry-tab=lay] .foundry-chamber,[data-foundry-tab=lay] .foundry-fields,[data-foundry-tab=lay] .foundry-actions{position:absolute;inset:0;display:block;padding:0;margin:0;border:0;background:none;pointer-events:none}
      [data-foundry-tab=lay] .foundry-fields legend,[data-foundry-tab=lay] .foundry-slot>span:last-child,[data-foundry-tab=lay] .foundry-slotbox>span:not(.foundry-count):not(.foundry-empty){display:none}
      [data-foundry-tab=lay] .foundry-fields .foundry-slot{position:absolute;display:block;max-width:none;min-height:0;pointer-events:auto}
      [data-foundry-tab=lay] .foundry-fields fieldset:first-of-type .foundry-slot{left:7.36%;top:18.80%;width:13.71%;height:47.44%}
      [data-foundry-tab=lay] .foundry-fields fieldset:nth-of-type(2) .foundry-slot{left:26.14%;top:53.42%;width:6.85%;height:11.54%}
      [data-foundry-tab=lay] .foundry-fields fieldset:nth-of-type(3) .foundry-slot{left:26.14%;top:20.09%;width:6.60%;height:11.54%}
      [data-foundry-tab=lay] .foundry-fields fieldset:nth-of-type(4) .foundry-slot{left:37.82%;top:54.70%;width:6.60%;height:11.54%}
      [data-foundry-tab=lay] .foundry-fields fieldset:nth-of-type(4)[data-multiple="true"] .foundry-slot{width:6.60%;height:11.54%;left:37.82%;top:20.09%}
      [data-foundry-tab=lay] .foundry-fields fieldset:nth-of-type(4)[data-multiple="true"] .foundry-slot:nth-of-type(even){left:44.92%}
      [data-foundry-tab=lay] .foundry-fields fieldset:nth-of-type(4)[data-multiple="true"] .foundry-slot:nth-of-type(n+3):nth-of-type(-n+4){top:31.62%}
      [data-foundry-tab=lay] .foundry-fields fieldset:nth-of-type(4)[data-multiple="true"] .foundry-slot:nth-of-type(n+5):nth-of-type(-n+6){top:43.16%}
      [data-foundry-tab=lay] .foundry-fields fieldset:nth-of-type(4)[data-multiple="true"] .foundry-slot:nth-of-type(n+7){top:54.70%}
      [data-foundry-tab=lay] .foundry-fields .foundry-slotbox{width:100%;height:100%;border:1px solid #ccbe63;background:rgba(32,65,42,.6);box-shadow:none}
      [data-foundry-tab=lay] .foundry-fields .foundry-slotbox img{display:block;width:auto;height:auto;max-width:100%;max-height:100%;object-fit:contain;margin:auto}
      [data-foundry-tab=lay] .foundry-empty,[data-foundry-tab=lay] .foundry-count{font-size:3cqw;color:#e2d391}
      [data-foundry-tab=lay] .foundry-help{position:absolute;inset:2% 2.5% 15% 60%;min-height:0;padding:0;border:0;overflow:hidden;background:none;color:#c4ee9e;font:600 2.8cqw/1.25 system-ui,sans-serif;text-shadow:1px 1px #000;display:flex;flex-direction:column}
      [data-foundry-tab=lay] .foundry-help>p{flex:1 1 auto;min-height:0;margin:0;overflow:auto;overflow-wrap:anywhere;scrollbar-width:thin}
      [data-foundry-tab=lay] .foundry-help>.foundry-description{flex:0 0 auto;max-height:30%;overflow:auto}
      [data-foundry-tab=lay] .foundry-help>.foundry-mode{flex:0 0 auto;margin-top:3px}
      [data-foundry-tab=tinhLuyen]>.foundry-content{position:absolute;inset:14% 4.2% 8%;display:block;padding:0;min-height:0;background:url("${art('tinh-luyen')}") center/100% 100% no-repeat}
      [data-foundry-tab=tinhLuyen] .foundry-chamber,[data-foundry-tab=tinhLuyen] .foundry-fields,[data-foundry-tab=tinhLuyen] .foundry-actions{position:absolute;inset:0;display:block;padding:0;margin:0;border:0;background:none;pointer-events:none}
      [data-foundry-tab=tinhLuyen] .foundry-fields legend,[data-foundry-tab=tinhLuyen] .foundry-slotbox>span:not(.foundry-count):not(.foundry-empty){display:none}
      [data-foundry-tab=tinhLuyen]>.foundry-mode{position:absolute;z-index:3;top:14%;left:4.2%;max-width:91%;margin:0;padding:2px;border:1px solid #867748;background:#10190e}
      [data-foundry-tab=tinhLuyen]>.foundry-mode{display:grid}
      [data-foundry-tab=tinhLuyen]>.foundry-mode[hidden]{display:none}
      [data-foundry-tab=tinhLuyen]>.foundry-mode button{min-height:28px;padding:2px 7px;border:0;background:none;text-align:left;color:#c6eb9f;font:700 max(11px,3cqw)/1.15 Georgia,serif}
      [data-foundry-tab=tinhLuyen]>.foundry-mode button:is([aria-pressed=true],:hover){background:#263823;color:#e8f8b4}
      [data-foundry-tab=tinhLuyen] .foundry-slot>span:nth-child(2){max-width:100%;overflow:hidden;text-overflow:ellipsis;font-size:2.2cqw;white-space:nowrap;text-shadow:1px 1px #000}
      [data-foundry-tab=tinhLuyen] fieldset[data-multiple] .foundry-slot>span:nth-child(2){display:none}
      [data-foundry-tab=tinhLuyen] .foundry-count{position:absolute;right:0;bottom:0}
      [data-foundry-tab=tinhLuyen] .foundry-fields fieldset{position:static;display:contents}
      [data-foundry-tab=tinhLuyen] .foundry-fields .foundry-slot{position:absolute;width:14.68%;height:23.18%;min-height:0;min-width:0;flex-shrink:1;padding:2px;border:0;border-radius:0;background:transparent!important;pointer-events:auto;justify-content:center;overflow:hidden}
      [data-foundry-tab=tinhLuyen] .foundry-fields:not(:has(fieldset[data-multiple])) fieldset:nth-of-type(1) button,[data-foundry-tab=tinhLuyen] .foundry-fields fieldset[data-multiple] button:nth-of-type(1){left:22.53%;top:9.87%}
      [data-foundry-tab=tinhLuyen] .foundry-fields:not(:has(fieldset[data-multiple])) fieldset:nth-of-type(2) button,[data-foundry-tab=tinhLuyen] .foundry-fields fieldset[data-multiple] button:nth-of-type(2){left:6.58%;top:56.65%}
      [data-foundry-tab=tinhLuyen] .foundry-fields:not(:has(fieldset[data-multiple])) fieldset:nth-of-type(3) button,[data-foundry-tab=tinhLuyen] .foundry-fields fieldset[data-multiple] button:nth-of-type(3){left:37.97%;top:56.65%}
      [data-foundry-tab=tinhLuyen] .foundry-slot .foundry-slotbox{width:100%;height:100%;margin:0;border:0;border-radius:0;background:transparent}
      [data-foundry-tab=tinhLuyen] .foundry-slotbox>img{width:100%;height:100%;object-fit:contain}
      [data-foundry-tab=tinhLuyen] .foundry-help{position:absolute;inset:8% 2% 19% 61.5%;overflow:auto;padding:0;border:0;background:transparent;color:#c4ee9e;font:700 clamp(10px,2.65cqw,3cqw)/1.35 Georgia,serif;text-shadow:1px 1px #000}
      [data-foundry-tab=tinhLuyen] .foundry-help>p{margin:0;white-space:pre-line}
      [data-foundry-tab=tinhLuyen] :is(.foundry-slot,.foundry-tabs>button,.foundry-mode>button,.foundry-actions>button):focus-visible{outline:2px solid #efdf8b;outline-offset:-2px}
      [data-foundry-tab=tinhLuyen] .foundry-actions button{position:absolute;min-height:0;padding:0;pointer-events:auto}
      [data-foundry-tab=tinhLuyen] .foundry-actions button:first-child{inset:92% 37% 1%;color:transparent;border:0;background:none}
      [data-foundry-tab=tinhLuyen] .foundry-actions button:last-child{inset:82% 8% 8% 66%;font-size:2.8cqw}
      [data-foundry-tab=tinhLuyen] .foundry-actions button:last-child{inset:83.63% auto auto 70.29%;width:14.84%;height:6.7%;border:0;background:url("${art('act-tinh-luyen')}") top/100% 300% no-repeat;color:transparent;text-shadow:none}
      [data-foundry-tab=tinhLuyen] .foundry-actions button:last-child:hover:not(:disabled){background-position:0 100%}
      [data-foundry-tab=tinhLuyen] .foundry-actions button:last-child:active:not(:disabled){background-position:0 50%}
      [data-foundry-tab=tinhLuyen] .foundry-actions button:last-child:disabled{opacity:.55}
      [data-foundry-tab=lay] .foundry-actions button{position:absolute;min-height:0;padding:0;pointer-events:auto}
      [data-foundry-tab=lay] .foundry-actions button:first-child{inset:92% 37% 1%;color:transparent;border:0;background:none;text-shadow:none}
      [data-foundry-tab=lay] .foundry-actions button:last-child{inset:83.1% 15% 10% 69%;border:0;background:url("${art('act-lay')}") top/100% 300% no-repeat;color:transparent;text-shadow:none}
      [data-foundry-tab=lay] .foundry-actions button:last-child:disabled{opacity:.55}
      [data-foundry-tab=lay]>.foundry-picker{display:none;position:absolute;z-index:2;inset:14.5% 4.5% 8%;padding:8px;overflow:auto;border:1px solid #8d875a;background:#1b2018}
      [data-foundry-tab=lay][data-picker=open]>.foundry-picker{display:block}
      [data-foundry-tab=tinhLuyen]>.foundry-picker{display:none;position:absolute;z-index:2;inset:14.5% 4.5% 8%;padding:8px;overflow:auto;border:1px solid #8d875a;background:#1b2018}
      [data-foundry-tab=tinhLuyen][data-picker=open]>.foundry-picker{display:block}
      [data-foundry-tab=lay] .foundry-mode{margin-top:5px}
      .foundry-picker-close{margin-top:8px}
      [data-foundry-tab=lay] .foundry-mode button{min-height:22px;padding:1px 4px;font-size:10px}
      .foundry-panel[data-foundry-tab=lay] .foundry-action-art:disabled,.foundry-panel[data-foundry-tab=lay] .foundry-action-art:disabled:hover{background:url("${art('act-lay')}") top/100% 300% no-repeat;opacity:.55}
      .foundry-panel[data-foundry-tab=lay] .foundry-action-art:hover:not(:disabled){background-position:0 100%}
      .foundry-panel[data-foundry-tab=lay] .foundry-action-art:active:not(:disabled){background-position:0 50%}
      dialog.foundry-panel[data-foundry-tab=duc],dialog.foundry-panel[data-foundry-tab=kham]{width:min(405px,calc(100vw - 16px));height:min(287px,calc((100vw - 16px) * .708642));max-width:none;container-type:inline-size;padding:0;border:0;border-radius:0;overflow:hidden;background:#1b1d14 url("${art('shell')}") center/100% 100% no-repeat}
      :is([data-foundry-tab=duc],[data-foundry-tab=kham])>.foundry-title{position:absolute;width:1px;height:1px;clip-path:inset(50%);overflow:hidden}
      :is([data-foundry-tab=duc],[data-foundry-tab=kham])>.foundry-tabs{position:absolute;inset:7.2% 4.2% auto;height:7%;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:0;padding:0;border:0;overflow:visible}
      :is([data-foundry-tab=duc],[data-foundry-tab=kham])>.foundry-tabs>button{min-height:0;padding:0;border:0;color:transparent;background:none;text-shadow:none}
      :is([data-foundry-tab=duc],[data-foundry-tab=kham])>.foundry-tabs>[data-tab=lay]{grid-column:2}
      :is([data-foundry-tab=duc],[data-foundry-tab=kham])>.foundry-tabs>[data-tab=duc]{grid-column:3}
      :is([data-foundry-tab=duc],[data-foundry-tab=kham])>.foundry-tabs>[data-tab=kham]{grid-column:4}
      :is([data-foundry-tab=duc],[data-foundry-tab=kham])>.foundry-tabs>button[aria-pressed=true]{box-shadow:inset 0 -1px #d0cfab;background:#dde3b225}
      [data-foundry-tab=kham]>.foundry-tabs>button[data-tab=kham][aria-pressed=true]{background:url("${art('tab-kham')}") bottom/100% 200% no-repeat;color:transparent;text-shadow:none;box-shadow:none;image-rendering:pixelated}
      [data-foundry-tab=duc]>.foundry-tabs>button[data-tab=duc][aria-pressed=true]{background:url("${art('tab-duc')}") bottom/100% 200% no-repeat;color:transparent;text-shadow:none;box-shadow:none;image-rendering:pixelated}
      :is([data-foundry-tab=duc],[data-foundry-tab=kham])>.foundry-tabs>button:focus-visible{outline:2px solid #efdf8b;outline-offset:1px}
      :is([data-foundry-tab=duc],[data-foundry-tab=kham])>.foundry-content{position:absolute;inset:14% 4.2% 8%;display:block;padding:0;min-height:0;background:var(--foundry-page) center/100% 100% no-repeat}
      :is([data-foundry-tab=duc],[data-foundry-tab=kham])>.foundry-content .foundry-chamber,:is([data-foundry-tab=duc],[data-foundry-tab=kham]) .foundry-fields,:is([data-foundry-tab=duc],[data-foundry-tab=kham]) .foundry-actions{position:absolute;inset:0;display:block;padding:0;margin:0;border:0;background:none;pointer-events:none}
      :is([data-foundry-tab=duc],[data-foundry-tab=kham]) .foundry-fields legend,:is([data-foundry-tab=duc],[data-foundry-tab=kham]) .foundry-slot>span:nth-child(2),:is([data-foundry-tab=duc],[data-foundry-tab=kham]) .foundry-slotbox>span:not(.foundry-count):not(.foundry-empty){display:none}
      :is([data-foundry-tab=duc],[data-foundry-tab=kham]) .foundry-fields .foundry-slot{position:absolute;display:block;max-width:none;min-height:0;pointer-events:auto}
      [data-foundry-tab=duc] .foundry-fields fieldset:first-of-type .foundry-slot{left:20.8%;top:20%;width:14.5%;height:49%}
      [data-foundry-tab=duc] .foundry-fields fieldset:nth-of-type(2) .foundry-slot{left:45.8%;top:3.4%;width:7%;height:12%}
      [data-foundry-tab=kham] .foundry-fields fieldset:first-of-type .foundry-slot{left:7.36%;top:18.8%;width:13.71%;height:47.01%}
      [data-foundry-tab=kham] .foundry-fields fieldset:nth-of-type(2) .foundry-slot{left:26.14%;top:45.73%;width:6.60%;height:11.11%}
      [data-foundry-tab=kham] .foundry-fields fieldset:nth-of-type(3) .foundry-slot{left:26.14%;top:28.21%;width:6.60%;height:11.11%}
      [data-foundry-tab=kham] .foundry-fields fieldset:nth-of-type(4) .foundry-slot{left:37.82%;top:55.13%;width:6.60%;height:11.11%}
      [data-foundry-tab=kham] .foundry-fields fieldset:nth-of-type(5) .foundry-slot{left:44.92%;top:55.13%;width:6.60%;height:11.11%}
      [data-foundry-tab=kham] .foundry-fields fieldset:nth-of-type(4)[data-multiple="true"] .foundry-slot{left:37.82%;top:19.23%;width:6.60%;height:11.11%}
      [data-foundry-tab=kham] .foundry-fields fieldset:nth-of-type(4)[data-multiple="true"] .foundry-slot:nth-of-type(even){left:44.92%}
      [data-foundry-tab=kham] .foundry-fields fieldset:nth-of-type(4)[data-multiple="true"] .foundry-slot:nth-of-type(3),[data-foundry-tab=kham] .foundry-fields fieldset:nth-of-type(4)[data-multiple="true"] .foundry-slot:nth-of-type(4){top:31.20%}
      [data-foundry-tab=kham] .foundry-fields fieldset:nth-of-type(4)[data-multiple="true"] .foundry-slot:nth-of-type(5),[data-foundry-tab=kham] .foundry-fields fieldset:nth-of-type(4)[data-multiple="true"] .foundry-slot:nth-of-type(6){top:43.16%}
      [data-foundry-tab=kham] .foundry-fields fieldset:nth-of-type(4)[data-multiple="true"] .foundry-slot:nth-of-type(7),[data-foundry-tab=kham] .foundry-fields fieldset:nth-of-type(4)[data-multiple="true"] .foundry-slot:nth-of-type(8){top:55.13%}
      :is([data-foundry-tab=duc],[data-foundry-tab=kham]) .foundry-fields .foundry-slotbox{width:100%;height:100%;border:1px solid #ccbe63;background:#20412a;box-shadow:none}
      [data-foundry-tab=kham] .foundry-fields .foundry-slotbox{box-sizing:border-box;background:rgba(32,65,42,.6)}
      [data-foundry-tab=duc] .foundry-fields .foundry-slotbox{box-sizing:border-box;background:rgba(32,65,42,.6)}
      [data-foundry-tab=duc] .foundry-fields .foundry-slotbox{box-sizing:border-box;background:rgba(32,65,42,.6)}
      :is([data-foundry-tab=duc],[data-foundry-tab=kham]) .foundry-fields .foundry-slotbox img{width:100%;height:100%;object-fit:contain}
      [data-foundry-tab=kham] .foundry-fields .foundry-slotbox{position:relative}
      [data-foundry-tab=kham] .foundry-fields .foundry-slotbox img{position:absolute;inset:0;width:100%;height:100%;object-fit:scale-down}
      [data-foundry-tab=kham]>.foundry-picker .foundry-item img{object-fit:scale-down}
      :is([data-foundry-tab=duc],[data-foundry-tab=kham]) .foundry-empty,:is([data-foundry-tab=duc],[data-foundry-tab=kham]) .foundry-count{font-size:3cqw;color:#e2d391}
      :is([data-foundry-tab=duc],[data-foundry-tab=kham]) .foundry-help{position:absolute;inset:2% 2.5% 15% 60%;min-height:0;padding:0;border:0;overflow:auto;background:none;color:#c4ee9e;font:700 3.45cqw/1.05 Georgia,serif;scrollbar-width:thin;text-shadow:1px 1px #000}
      :is([data-foundry-tab=duc],[data-foundry-tab=kham]) .foundry-help p{margin:0;overflow-wrap:anywhere}
      [data-foundry-tab=kham] .foundry-help{display:grid;grid-template-rows:minmax(0,1fr) auto auto;gap:1cqw;overflow:hidden;font:600 2.6cqw/1.2 system-ui,sans-serif}
      [data-foundry-tab=kham] .foundry-help>p:first-child{min-height:0;overflow:auto;scrollbar-width:thin}
      [data-foundry-tab=kham] .foundry-help>.foundry-description{max-height:5.2cqw;overflow:auto;color:#e3d58c;font-size:2.3cqw}
      [data-foundry-tab=duc] .foundry-help{padding:1.5cqw;background:#17140fcc;font:600 2.8cqw/1.25 system-ui,sans-serif}
      [data-foundry-tab=kham] .foundry-mode{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2.2cqw;min-height:6.8cqw}
      [data-foundry-tab=kham] .foundry-mode>button{min-width:0;min-height:6.8cqw;padding:0 .5cqw;border:1px solid #9c8a4f;background:#17231a;color:#e4d18a;font:600 2.3cqw/1.1 system-ui,sans-serif;text-shadow:0 1px #000}
      [data-foundry-tab=kham] .foundry-mode>button[aria-pressed=true]{border-color:#efd878;background:#315437;color:#fff0aa;box-shadow:inset 0 0 0 1px #d1b85e}
      [data-foundry-tab=kham] .foundry-mode>button:focus-visible{outline:2px solid #efdf8b;outline-offset:1px}
      [data-foundry-tab=kham] .foundry-help:has(>.foundry-mode){bottom:19.5%}
      :is([data-foundry-tab=duc],[data-foundry-tab=kham]) .foundry-actions button{position:absolute;min-height:0;padding:0;pointer-events:auto}
      :is([data-foundry-tab=duc],[data-foundry-tab=kham]) .foundry-actions button:first-child{inset:92% 37% 1%;color:transparent;border:0;background:none;text-shadow:none}
      [data-foundry-tab=kham] .foundry-actions button:first-child{inset:91% 36% 1%;border-radius:2px}
      [data-foundry-tab=duc] .foundry-actions button:first-child:focus-visible{outline:2px solid #efdf8b;outline-offset:1px}
      [data-foundry-tab=kham] .foundry-actions button:first-child:hover{background:#e4cf6b22}
      [data-foundry-tab=kham] .foundry-actions button:first-child:focus-visible{outline:2px solid #efdf8b;outline-offset:1px}
      [data-foundry-tab=duc] .foundry-actions button:last-child{top:80%;left:75.7%;right:auto;bottom:auto;width:20cqw;height:6.25cqw;transform:translateX(-50%);border:0;background:url("${art('act-duc')}") top/100% 300% no-repeat;color:transparent;text-shadow:none;opacity:1;image-rendering:pixelated}
      [data-foundry-tab=duc] .foundry-actions button:last-child:not(:disabled):hover,[data-foundry-tab=duc] .foundry-actions button:last-child:not(:disabled):focus-visible{background-position:bottom}
      [data-foundry-tab=duc] .foundry-actions button:last-child:disabled{background-position:center;opacity:1}
      [data-foundry-tab=duc] .foundry-actions button:last-child:focus-visible{outline:2px solid #efdf8b;outline-offset:1px}
      [data-foundry-tab=kham] .foundry-actions button:last-child{top:80%;left:76.3%;right:auto;bottom:auto;width:21cqw;height:6.5625cqw;transform:translateX(-50%);border:0;background:url("${art('act-kham')}") top/100% 300% no-repeat;color:transparent;text-shadow:none;opacity:1;image-rendering:pixelated}
      [data-foundry-tab=kham] .foundry-actions button:last-child:not(:disabled):hover,[data-foundry-tab=kham] .foundry-actions button:last-child:not(:disabled):focus-visible{background-position:bottom}
      [data-foundry-tab=kham] .foundry-actions button:last-child:disabled{background-position:center;opacity:1}
      [data-foundry-tab=kham] .foundry-actions button:last-child:focus-visible{outline:2px solid #efdf8b;outline-offset:1px}
      :is([data-foundry-tab=duc],[data-foundry-tab=kham]) .foundry-actions button:last-child:disabled{opacity:.55}
      [data-foundry-tab=kham] .foundry-actions button:last-child:disabled{opacity:1}
      [data-foundry-tab=duc] .foundry-actions button:last-child:disabled{opacity:1}
      :is([data-foundry-tab=duc],[data-foundry-tab=kham])>.foundry-picker{display:none;position:absolute;z-index:2;inset:14.5% 4.5% 8%;padding:8px;overflow:auto;border:1px solid #8d875a;background:#1b2018}
      :is([data-foundry-tab=duc],[data-foundry-tab=kham])[data-picker=open]>.foundry-picker{display:block}
    `;
    dialog.className = 'foundry-panel';
    const title = document.createElement('h2'); title.id = 'foundry-title'; title.className = 'foundry-title'; title.textContent = 'Chế tạo';
    const tabRow = document.createElement('div'); tabRow.className = 'foundry-tabs'; tabRow.setAttribute('role', 'group'); tabRow.setAttribute('aria-label', 'Thao tác chế tạo');
    const content = document.createElement('div'); content.className = 'foundry-content';
    const left = document.createElement('section'); left.className = 'foundry-chamber'; left.setAttribute('aria-label', 'Nguyên liệu chế tạo');
    const right = document.createElement('section'); right.className = 'foundry-help';
    const picker = document.createElement('section'); picker.className = 'foundry-picker';
    const pickerTitle = document.createElement('h3'); pickerTitle.textContent = 'Túi đồ — chọn vật phẩm';
    const pickerClose = document.createElement('button'); pickerClose.type = 'button'; pickerClose.className = 'foundry-picker-close'; pickerClose.textContent = 'Trở về';
    pickerClose.addEventListener('click', () => { quantityStep.hidden = true; grid.hidden = false; dialog.setAttribute('data-picker', 'closed'); selectors[activeField]?.[activeSlot]?.focus(); });
    const grid = document.createElement('div'); grid.className = 'foundry-grid'; grid.setAttribute('role', 'group'); grid.setAttribute('aria-label', 'Vật phẩm trong túi');
    const quantityStep = document.createElement('div'); quantityStep.hidden = true; quantityStep.className = 'foundry-quantity';
    const quantityLabel = document.createElement('label'); quantityLabel.textContent = 'Số lượng';
    const quantityInput = document.createElement('input'); quantityInput.type = 'number'; quantityInput.min = '1'; quantityInput.step = '1'; quantityLabel.append(quantityInput);
    const quantityConfirm = document.createElement('button'); quantityConfirm.type = 'button'; quantityConfirm.textContent = 'Xác nhận';
    quantityStep.append(quantityLabel, quantityConfirm); picker.append(pickerTitle, grid, quantityStep, pickerClose);
    const actions = document.createElement('div'); actions.className = 'foundry-actions';
    const openReview = (itemButton, details, commit) => {
      const review = document.createElement('dialog');
      review.className = 'foundry-review';
      review.setAttribute('aria-labelledby', 'foundry-review-title');
      const title = document.createElement('h2'); title.id = 'foundry-review-title'; title.textContent = 'Xem trang bị nguồn';
      const content = document.createElement('div'); content.className = 'foundry-review-content';
      if (details?.html) {
        const tooltip = document.createElement('div'); tooltip.className = 'foundry-review-tooltip';
        const B = details.box || { bg: [0, 30, 19], alpha: 0.8, font: 12, line: 13, indent: 6 };
        tooltip.style.setProperty('--tip-bg', `rgba(${B.bg.join(',')},${B.alpha})`);
        tooltip.style.setProperty('--tip-font', `${B.font}px`);
        tooltip.style.setProperty('--tip-family', `"JX ASF ${B.font}"`);
        tooltip.style.setProperty('--tip-line', `${B.line}px`);
        tooltip.style.setProperty('--tip-indent', `${B.indent}px`);
        tooltip.innerHTML = details.html; content.append(tooltip);
        if (!details.hasLines) {
          const warning = document.createElement('p'); warning.textContent = 'Trang bị không có dòng thuộc tính.'; content.append(warning);
        }
      } else content.textContent = 'Không thể hiển thị chi tiết trang bị.';
      const actions = document.createElement('div'); actions.className = 'foundry-review-actions';
      const back = document.createElement('button'); back.type = 'button'; back.textContent = 'Trở về';
      const confirm = document.createElement('button'); confirm.type = 'button'; confirm.textContent = 'Xác nhận'; confirm.disabled = !details?.html;
      const dismiss = () => { review.close(); review.remove(); };
      const cancel = () => { dismiss(); itemButton.focus(); };
      back.addEventListener('click', cancel);
      review.addEventListener('keydown', (event) => { if (event.key === 'Escape') event.stopPropagation(); });
      review.addEventListener('cancel', (event) => { event.preventDefault(); cancel(); });
      confirm.addEventListener('click', () => { if (confirm.disabled || !review.open) return; dismiss(); commit(); });
      actions.append(back, confirm); review.append(title, content, actions);
      dialog.append(review); review.showModal(); back.focus();
    };
    const close = document.createElement('button'); close.type = 'button'; close.textContent = 'Đóng';
    const submit = document.createElement('button'); submit.type = 'button';
    let tabIndex = 0, modeIndex = 0, activeField = 0, activeSlot = 0, settled = false, busy = false, selectors = [];
    const finish = (result, failed = false) => {
      if (settled) return;
      settled = true;
      if (dialog.open) dialog.close();
      dialog.remove();
      style.remove();
      if (failed) reject(result); else resolve(result);
    };
    const getMode = (tab) => tab.modes[modeIndex];
    const confirm = (message, yes, no) => new Promise((resolve, rejectModal) => {
      const nested = document.createElement('dialog'); nested.className = 'foundry-panel foundry-confirm'; nested.setAttribute('aria-label', 'Xác nhận');
      nested.addEventListener('keydown', (event) => event.stopPropagation());
      nested.style.cssText = 'width:min(360px,calc(100vw - 32px));max-height:calc(100dvh - 32px);padding:16px;overflow:auto;line-height:1.5';
      const text = document.createElement('div');
      for (const line of String(message).split('<enter>')) { const p = document.createElement('p'); p.textContent = line; text.append(p); }
      const accept = document.createElement('button'); accept.type = 'button'; accept.textContent = String(yes);
      const reject = document.createElement('button'); reject.type = 'button'; reject.textContent = String(no);
      const controls = document.createElement('div'); controls.className = 'foundry-actions'; controls.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;margin-top:12px'; controls.append(reject, accept); nested.append(text, controls); document.body.append(nested);
      let done = false;
      const finishConfirm = (value) => { if (done) return; done = true; nested.removeEventListener('cancel', cancel); if (nested.open) nested.close(); nested.remove(); resolve(value); };
      const cancel = (event) => { event.preventDefault(); finishConfirm(false); };
      nested.addEventListener('cancel', cancel); nested.addEventListener('close', () => finishConfirm(false), { once: true });
      accept.addEventListener('click', () => finishConfirm(true), { once: true });
      reject.addEventListener('click', () => finishConfirm(false), { once: true });
      try { nested.showModal(); } catch (error) { nested.remove(); rejectModal(error); }
    });
    const unlock = () => { busy = false; dialog.removeAttribute('data-busy'); for (const child of dialog.children) child.inert = false; };
    dialog.addEventListener('keydown', (event) => { if (busy && !event.target.closest?.('.foundry-confirm')) event.stopPropagation(); });
    const iconUrl = (icon) => {
      if (typeof icon !== 'string' || !icon) return '';
      const parts = icon.replaceAll('\\', '/').split('/');
      if (parts.some((part) => !part || part === '.' || part === '..')) return '';
      return `assets/web/icon/${parts.map(encodeURIComponent).join('/')}`;
    };
    const selectionBefore = (fieldIndex) => selectors.slice(0, fieldIndex).map((group) => Number(group.find((button) => button.dataset.uid)?.dataset.uid) || null);
    const slotCount = (field) => field.slots ?? (field.multiple ? 8 : 1);
    const singleUnitMode = (mode) => ['tachDong', 'khamTim', 'thangHuyenTinh'].includes(mode.id);
    const repeatUnits = (field, mode) => field.multiple && singleUnitMode(mode);
    const collect = () => {
      const mode = getMode(tabs[tabIndex]), uids = [], seen = new Set();
      for (const [i, field] of mode.fields.entries()) {
        if (field.when && !field.when(uids)) continue;
        const values = (selectors[i] || []).filter(button => button.dataset.uid).map(button => Number(button.dataset.uid));
        if (field.sameKey ? values.length !== slotCount(field) || new Set(values.map(uid => field.options.find(o => o.u === uid)?.key)).size !== 1 : (!field.optional && !values.length) || values.length > slotCount(field)) return null;
        if (values.some((uid) => field.accepts && !field.accepts(uid, uids))) return null;
        const repeatable = repeatUnits(field, mode);
        if (field.quantity && selectors[i].some((button) => button.dataset.uid && (!Number.isInteger(Number(button.dataset.quantity)) || Number(button.dataset.quantity) < 1 || Number(button.dataset.quantity) > Number(field.options.find((item) => String(item.u) === button.dataset.uid)?.count ?? 1)))) return null;
        const counts = new Map();
        for (const uid of values) {
          if (!Number.isSafeInteger(uid) || uid <= 0 || seen.has(uid)) return null;
          const count = (counts.get(uid) || 0) + 1;
          if (count > (repeatable ? field.options.find(option => option.u === uid)?.count ?? 1 : 1)) return null;
          counts.set(uid, count);
        }
        for (const uid of counts.keys()) seen.add(uid);
        uids.push(...values);
      }
      return uids;
    };
    const update = () => {
      const mode = getMode(tabs[tabIndex]);
      const before = [];
      const fieldsets = left.querySelectorAll?.('.foundry-fields fieldset') || [];
      mode.fields.forEach((field, i) => {
        const slots = selectors[i] || [];
        const active = !field.when || field.when(before);
        slots.forEach((button) => {
          const uid = Number(button.dataset.uid);
          if (!active || (button.dataset.uid && field.accepts && !field.accepts(uid, before))) { delete button.dataset.uid; delete button.dataset.name; delete button.dataset.icon; delete button.dataset.quantity; }
        });
        const value = Number(slots.find((button) => button.dataset.uid)?.dataset.uid);
        before.push(Number.isSafeInteger(value) && value > 0 ? value : null);
        const fieldset = fieldsets[i];
        if (fieldset && field.when) fieldset.style.display = active ? '' : 'none';
      });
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
        const singleUnit = singleUnitMode(getMode(tabs[tabIndex]));
        const repeatable = field.multiple && singleUnit;
        if (option?.count != null || field.quantity || repeatable) {
          const count = document.createElement('span');
          count.className = 'foundry-count';
          count.textContent = field.quantity ? `×${button.dataset.quantity || 1}` : `×${singleUnit ? 1 : option?.count}`;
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
      grid.hidden = false;
      quantityStep.hidden = true;
      quantityConfirm.onclick = null;
      grid.replaceChildren();
      const before = selectionBefore(activeField);
      const options = field?.options.filter(option => !field.accepts || field.accepts(option.u, before));
      if (field) pickerTitle.textContent = `Túi đồ — ${field.label}`;
      if (!options?.length) {
        const empty = document.createElement('p');
        empty.className = 'foundry-emptybag';
        empty.textContent = field ? (field.accepts && !before[0] ? 'Chọn trang bị trước.' : 'Không có vật phẩm phù hợp trong túi.') : 'Không có ô vật phẩm.';
        grid.append(empty);
        return;
      }
      const selected = new Set(selectors[activeField].filter((_, index) => index !== activeSlot).map((slot) => Number(slot.dataset.uid)).filter((uid) => Number.isSafeInteger(uid)));
      const repeatable = repeatUnits(field, mode);
      const key = field.sameKey && field.options.find(o => selected.has(o.u))?.key;
      options.forEach((option) => {
        if (key && option.key !== key) return;
        const uid = Number(option.u);
        const reserved = repeatable ? selectors[activeField].filter((slot, i) => i !== activeSlot && Number(slot.dataset.uid) === uid).length : 0;
        const remaining = Number(option.count ?? 1) - reserved;
        if (repeatable ? remaining < 1 || selectors.some((group, i) => i !== activeField && group.some(slot => Number(slot.dataset.uid) === uid)) : field.multiple && field.optional && selected.has(uid)) return;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'foundry-item';
        button.setAttribute('aria-label', `${option.name}${option.count != null ? `, số lượng ${remaining}` : ''}`);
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
          count.textContent = `×${remaining}`;
          button.append(count);
        }
        button.addEventListener('click', () => {
          const target = selectors[activeField]?.[activeSlot];
          if (!target) return;
          if (field.review) { openReview(button, field.review(option.u), () => commitOption(target, option, field)); return; }
          if (field.quantity && Number(option.count ?? 1) > 1) {
            quantityInput.value = '1'; quantityInput.max = String(option.count);
            grid.hidden = true; quantityStep.hidden = false;
            quantityConfirm.onclick = () => {
              const quantity = Number(quantityInput.value);
              if (!quantityInput.value || !Number.isInteger(quantity) || quantity < 1 || quantity > Number(option.count)) { quantityInput.focus(); return; }
              target.dataset.quantity = String(quantity);
              commitOption(target, option, field);
            };
            quantityInput.focus(); return;
          }
          target.dataset.quantity = '1';
          commitOption(target, option, field);
        });
        grid.append(button);
      });
    };
    const commitOption = (target, option, field) => {
          dialog.setAttribute('data-picker', 'closed');
          quantityStep.hidden = true; grid.hidden = false;
          target.setAttribute('title', String(option.name));
          target.dataset.uid = String(option.u);
          target.dataset.name = String(option.name);
          target.dataset.icon = option.icon || '';
          if (!field.quantity) delete target.dataset.quantity;
          const next = field.multiple ? selectors[activeField].findIndex((slot) => !slot.dataset.uid) : -1;
          setActive(activeField, next < 0 ? activeSlot : next, true);
          update();
    };
    const closeModes = () => {
      const menu = dialog.querySelector(':scope > .foundry-mode');
      if (menu) menu.hidden = true;
      const toggle = tabRow.querySelector('[data-tab=tinhLuyen]');
      toggle.setAttribute('aria-expanded', 'false'); toggle.focus();
    };
    const render = () => {
      const tab = tabs[tabIndex];
      const hasArt = nativeTab(tab.id);
      dialog.setAttribute('data-foundry-tab', tab.id);
      dialog.setAttribute('data-picker', 'closed');
      pickerClose.setAttribute('style', ['duc', 'kham', 'lay', 'tinhLuyen'].includes(tab.id) ? '' : 'display:none');
      content.setAttribute('data-foundry-tab', tab.id);
      content.setAttribute('style', hasArt ? `--foundry-page:url("${art(tab.id)}")` : '');
      submit.className = hasArt ? 'foundry-action-art' : '';
      submit.setAttribute('style', hasArt ? `--button-art:url("${art(`act-${tab.id}`)}")` : '');
      dialog.querySelector(':scope > .foundry-mode')?.remove();
      if (!tabRow.childElementCount) tabs.forEach((item, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('data-tab', item.id);
        button.textContent = item.label;
        if (nativeTab(item.id)) {
          button.className = 'foundry-tab-art';
          button.setAttribute('style', `--button-art:url("${art(`tab-${item.id}`)}")`);
        }
        button.addEventListener('click', () => {
          const toggleModes = item.id === 'tinhLuyen';
          if (i === tabIndex && !toggleModes) return;
          if (i !== tabIndex) {
            tabIndex = i; modeIndex = 0; activeField = 0; activeSlot = 0; selectors = [];
            render();
          }
          if (toggleModes) {
            const menu = dialog.querySelector(':scope > .foundry-mode');
            if (menu) {
              menu.hidden = !menu.hidden; button.setAttribute('aria-expanded', String(!menu.hidden));
              if (!menu.hidden) menu.querySelector('[aria-pressed=true]').focus();
            }
            return;
          }
          button.focus();
        });
        tabRow.append(button);
      });
      Array.from(tabRow.children).forEach((button, i) => {
        button.setAttribute('aria-pressed', String(i === tabIndex));
        if (tabs[i].id === 'tinhLuyen') button.setAttribute('aria-expanded', 'false');
      });
      modeIndex = Math.min(modeIndex, tab.modes.length - 1);
      activeField = Math.min(activeField, getMode(tab).fields.length - 1);
      const mode = getMode(tab);
      selectors = [];
      left.replaceChildren();
      const fields = document.createElement('div');
      fields.className = 'foundry-fields';
      mode.fields.forEach((field, fi) => {
        const fieldset = document.createElement('fieldset');
        if (field.multiple) fieldset.dataset.multiple = 'true';
        const legend = document.createElement('legend');
        legend.textContent = field.label;
        fieldset.append(legend);
        const group = [];
        for (let si = 0; si < slotCount(field); si++) {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'foundry-slot';
          button.setAttribute('aria-label', `${field.label}, ô ${si + 1}: ${field.options.length} vật phẩm khả dụng`);
          const box = document.createElement('span'); box.className = 'foundry-slotbox';
          const empty = document.createElement('span'); empty.className = 'foundry-empty'; empty.textContent = '+'; box.append(empty);
          const label = document.createElement('span'); label.textContent = field.multiple ? `${field.label} ${si + 1}` : field.label;
          button.append(box, label);
          button.addEventListener('click', () => {
            if (button.dataset.uid && !field.review) {
              button.setAttribute('title', field.label);
              delete button.dataset.uid; delete button.dataset.name; delete button.dataset.icon; delete button.dataset.quantity;
              setActive(fi, si);
              update();
            } else setActive(fi, si);
            if (['duc', 'kham', 'lay', 'tinhLuyen'].includes(tab.id)) {
              dialog.setAttribute('data-picker', 'open');
              pickerClose.focus();
            }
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
            if (i !== modeIndex) {
              modeIndex = i; activeField = 0; activeSlot = 0; selectors = [];
              render();
            }
            if (tab.id === 'tinhLuyen') closeModes();
          });
          modes.append(button);
        });
        if (tab.id === 'tinhLuyen') { modes.hidden = true; dialog.append(modes); }
        else right.append(modes);
      }
      submit.textContent = tab.action;
      renderPicker(mode);
      update();
    };
    close.addEventListener('click', () => { if (!busy) finish(null); });
    submit.addEventListener('click', async () => {
      const uids = collect();
      if (!uids || busy) return;
      const result = { id: getMode(tabs[tabIndex]).id, uids };
      const fieldIndex = getMode(tabs[tabIndex]).fields.findIndex((field) => field.quantity);
      if (fieldIndex >= 0) result.quantity = Number(selectors[fieldIndex].find((button) => button.dataset.uid)?.dataset.quantity || 1);
      if (!['duc', 'tach', 'tachDong', 'khamTim', 'luyenHuyenTinh', 'thangHuyenTinh'].includes(result.id) || typeof onForge !== 'function') { finish(result); return; }
      const target = result.id === 'duc' ? selectors[0]?.[0] : selectors.slice(result.id === 'khamTim' ? 2 : 0, 3).flat().filter(button => button.dataset.uid);
      const auxiliary = selectors[3];
      if (result.id !== 'duc' && auxiliary?.some(button => button.dataset.uid)) target.push(auxiliary);
      busy = true; dialog.dataset.busy = 'true';
      for (const child of dialog.children) child.inert = true;
      dialog.tabIndex = -1; dialog.inert = false; dialog.focus();
      try { if (await onForge(result, { confirm, target }) === true) finish(null); }
      catch (error) { finish(error, true); }
      finally { if (!settled) { unlock(); submit.focus(); } }
    });
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      if (busy) return;
      if (dialog.querySelector(':scope > .foundry-mode:not([hidden])')) closeModes();
      else if (dialog.dataset.foundryTab === 'tinhLuyen' && dialog.dataset.picker === 'open') pickerClose.click();
      else finish(null);
    });
    dialog.addEventListener('close', () => finish(null));
    actions.append(close, submit);
    content.append(left, right);
    dialog.append(title, tabRow, content, picker, actions);
    document.head.append(style);
    document.body.append(dialog);
    render();
    tabRow.children[tabIndex].autofocus = true;
    dialog.showModal();
  });
}

export function hieuUngCheTao(tabId, target) {
  if (tabId === 'kham' || (tabId === 'lay' && Array.isArray(target))) return Promise.all((target || []).map(slot => Array.isArray(slot) ? foundryEffect(tabId, slot, 'group') : foundryEffect(tabId, slot, true)));
  return foundryEffect(tabId, target);
}

function foundryEffect(tabId, target, single = false) {
  if (single === 'group') {
    if (!target?.length || target.some(slot => !slot.isConnected)) return;
    const container = target[0].closest('.foundry-fields');
    if (!container || target.some(slot => slot.closest('.foundry-fields') !== container)) return;
    const rects = target.map(slot => slot.getBoundingClientRect());
    const bounds = { left: Math.min(...rects.map(rect => rect.left)), top: Math.min(...rects.map(rect => rect.top)), right: Math.max(...rects.map(rect => rect.right)), bottom: Math.max(...rects.map(rect => rect.bottom)) };
    target = { container, bounds };
  }
  if (!nativeTab(tabId) || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches || !document.body) return;
  const holder = document.createElement('div');
  holder.className = 'foundry-effect';
  holder.setAttribute('aria-hidden', 'true');
  if (single === 'group') {
    const containerRect = target.container.getBoundingClientRect();
    const scale = Math.min(1, (target.bounds.right - target.bounds.left) / 60, (target.bounds.bottom - target.bounds.top) / 125);
    holder.style.cssText = `position:absolute;z-index:2;pointer-events:none;left:${(target.bounds.left + target.bounds.right) / 2 - containerRect.left}px;top:${(target.bounds.top + target.bounds.bottom) / 2 - containerRect.top}px;width:120px;height:200px;transform-origin:0 0;transform:translate(${-57.5 * scale}px,${-101 * scale}px) scale(${scale})`;
  } else if (single && !target?.isConnected) return;
  else if (single && target) {
    const rect = target.getBoundingClientRect();
    const scale = Math.min(1, rect.width / 60, rect.height / 125);
    holder.style.cssText = `position:absolute;z-index:2;pointer-events:none;left:50%;top:50%;width:120px;height:200px;transform-origin:0 0;transform:translate(${-57.5 * scale}px,${-101 * scale}px) scale(${scale})`;
  } else if (target && tabId === 'duc') holder.style.cssText = 'position:absolute;z-index:2;pointer-events:none;left:50%;top:50%;width:120px;height:200px;transform:translate(-50%,-50%)';
  else holder.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;inset:50% auto auto 50%;width:240px;height:200px;transform:translate(-50%,-50%)';
  const positions = single ? [[0, 0]] : tabId === 'duc' ? [target ? [0, 0] : [52, 3]] : [[tabId === 'lay' ? 2 : 0, tabId === 'lay' ? 0 : -2], [120, 0]];
  for (const [x, y] of positions) {
    const sprite = document.createElement('div');
    sprite.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:120px;height:200px;background:url("${art('effect')}") no-repeat`;
    // ponytail: use 60 ms from the SPR header; match client runtime timing once measured.
    sprite.animate([{ backgroundPositionY: '0px' }, { backgroundPositionY: '-5400px' }], { duration: 1620, easing: 'steps(27, end)' });
    holder.append(sprite);
  }
  (single === 'group' ? target.container : target && (single || tabId === 'duc') ? target : document.body).append(holder);
  return new Promise(resolve => setTimeout(() => { holder.remove(); resolve(); }, 1620));
}
