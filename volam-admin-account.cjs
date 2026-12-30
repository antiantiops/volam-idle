'use strict';

const fs = require('node:fs');
const crypto = require('node:crypto');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

const POPUP = require('./may-chu/thong-bao-popup');
const MU_WING_ITEMS = require('./src/game/mu-wing-items.json');
const MU_WING_ITEMS_BY_KEY = new Map(MU_WING_ITEMS.filter((item) => item && /^wing:\d+$/.test(item.k)).map((item) => [item.k, item]));
const PHI_PHONG_ITEMS = require('./src/game/phi-phong-items.json');
const PHI_PHONG_ITEMS_BY_KEY = new Map(PHI_PHONG_ITEMS.filter((item) => item && !item.test && typeof item.k === 'string').map((item) => [item.k, item]));
const { platinumLevelZero } = require('./src/game/phi-phong-platinum.js');
const ROUTE_PATH = '/admin/tao-tai-khoan';
const DEFAULT_SECRET_PATH = '/run/secrets/volam-admin-proxy';

function parseAdminConfig(config = {}, kong = false) {
  const emailRaw = config.allowedEmail !== undefined ? config.allowedEmail : process.env.VL_ADMIN_EMAIL;
  const originRaw = config.allowedOrigin !== undefined ? config.allowedOrigin : process.env.VL_ADMIN_ORIGIN;
  const email = typeof emailRaw === 'string' ? emailRaw.trim() : '';
  const originInput = typeof originRaw === 'string' ? originRaw.trim() : '';
  if ((!kong && !email) || !originInput) return null;
  let originUrl;
  try {
    originUrl = new URL(originInput);
  } catch {
    return null;
  }
  if (originUrl.protocol !== 'https:' || originUrl.origin !== originInput) return null;
  return { allowedEmail: email, allowedOrigin: originUrl.origin };
}
const MAX_USERINFO_BYTES = 4096;
const MAX_BODY_BYTES = 4096;
const MAX_LEVEL = 200;
const MAX_XU_GRANT = 1000000;
const MAX_XU_BALANCE = 2147483647;
const MAX_CARRIED_GOLD = 2000000000;
const MAX_TIEN_VAN = Math.floor(MAX_CARRIED_GOLD / 10000);
const XU_TOKEN_TTL_MS = 15 * 60 * 1000;
const MAX_XU_TOKENS = 1024;
const DN_SLOT_SENTINEL = -1;
const DN_EXPECTED_KS = ['hk:148', 'hk:149', 'hk:150', 'hk:151', 'hk:152', 'hk:153'];
const DN_SET_CHOICE = 'set:dinhNghiep';
const HK_BUNDLE_GROUP_LABEL = 'Bộ Hoàng Kim (nhận trọn bộ)';
const HK_CLASSIC_SETS = Object.freeze([
  Object.freeze({
    choice: 'set:anBang',
    label: 'Bộ An Bang (4 món)',
    ks: Object.freeze(['hk:217', 'hk:218', 'hk:219', 'hk:220']),
  }),
  Object.freeze({
    choice: 'set:dinhQuoc',
    label: 'Bộ Định Quốc (5 món)',
    ks: Object.freeze(['hk:399', 'hk:400', 'hk:401', 'hk:402', 'hk:403']),
  }),
  Object.freeze({
    choice: 'set:docCoCauBai',
    label: 'Độc Cô Cầu Bại (2 món)',
    ks: Object.freeze(['hk:4135', 'hk:4136']),
  }),
  Object.freeze({
    choice: 'set:hiepCot',
    label: 'Bộ Hiệp Cốt (4 món)',
    ks: Object.freeze(['hk:187', 'hk:188', 'hk:189', 'hk:190']),
  }),
  Object.freeze({
    choice: 'set:nhuTinh',
    label: 'Bộ Nhu Tình (4 món)',
    ks: Object.freeze(['hk:191', 'hk:192', 'hk:193', 'hk:194']),
  }),
  Object.freeze({
    choice: 'set:nhuTinhCucPham',
    label: 'Bộ Nhu Tình [Cực phẩm] (4 món)',
    ks: Object.freeze(['hk:417', 'hk:418', 'hk:419', 'hk:420']),
  }),
  Object.freeze({ choice: 'set:thienHoangLong', label: 'Bộ Thiên Hoàng Long (9 món)', ks: Object.freeze(['hk:169', 'hk:170', 'hk:171', 'hk:172', 'hk:173', 'hk:174', 'hk:175', 'hk:176', 'hk:177']) }),
  Object.freeze({ choice: 'set:kimPhong', label: 'Bộ Kim Phong (9 món)', ks: Object.freeze(['hk:178', 'hk:179', 'hk:180', 'hk:181', 'hk:182', 'hk:183', 'hk:184', 'hk:185', 'hk:186']) }),
  Object.freeze({ choice: 'set:hongAnh', label: 'Bộ Hồng Ảnh (4 món)', ks: Object.freeze(['hk:205', 'hk:206', 'hk:207', 'hk:208']) }),
]);
const HK_NEW_CP_SETS = Object.freeze([
  Object.freeze({ choice: 'set:anBangCucPham', label: 'Bộ An Bang [Cực phẩm] (4 món)', ks: Object.freeze(['hk:409', 'hk:410', 'hk:411', 'hk:412']) }),
  Object.freeze({ choice: 'set:dinhQuocCucPham', label: 'Bộ Định Quốc [Cực phẩm] (5 món)', ks: Object.freeze(['hk:404', 'hk:405', 'hk:406', 'hk:407', 'hk:408']) }),
  Object.freeze({ choice: 'set:hiepCotCucPham', label: 'Bộ Hiệp Cốt [Cực phẩm] (4 món)', ks: Object.freeze(['hk:413', 'hk:414', 'hk:415', 'hk:416']) }),
]);
const HK_BUNDLE_SETS = Object.freeze(HK_CLASSIC_SETS.concat(HK_NEW_CP_SETS));
const HK_BUNDLE_BY_CHOICE = new Map(HK_BUNDLE_SETS.map((b) => [b.choice, b]));
const HK_KEY_RE = /^hk:\d+$/;
const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
const INT_RE = /^\d+$/;
const PIN6_RE = /^\d{6}$/;
const XU_TOKEN_RE = /^[A-Za-z0-9_-]{16,64}$/;
const CONTROL_CHAR_RE = /[\x00-\x1f\x7f]/;

const MENU_ITEMS = [
  { id: 'thong-bao', label: 'Thông báo' },
  { id: 'tao', label: 'Tạo tài khoản' },
  { id: 'cap', label: 'Tăng cấp' },
  { id: 'xu', label: 'Cộng Xu' },
  { id: 'tien', label: 'Cộng tiền vạn' },
  { id: 'kn', label: 'Tặng điểm võ công' },
  { id: 'hoang-kim', label: 'Cấp đồ Hoàng Kim' },
  { id: 'phi-phong', label: 'Cấp Phi Phong' },
  { id: 'cap-canh', label: 'Cấp cánh' },
  { id: 'nguoi-choi', label: 'Quản lý người chơi' },
];
const DEFAULT_MUC = 'tao';
const ALLOWED_MUC = new Set(MENU_ITEMS.map((m) => m.id));
const VIEW_TITLES = {
  'thong-bao': 'Thông báo trong game',
  tao: 'Tạo tài khoản Võ Lâm',
  cap: 'Tăng cấp nhân vật Võ Lâm',
  xu: 'Cộng Xu nhân vật Võ Lâm',
  tien: 'Cộng tiền vạn nhân vật Võ Lâm',
  kn: 'Tặng điểm võ công',
  'hoang-kim': 'Cấp Hoàng Kim Võ Lâm',
  'phi-phong': 'Cấp Phi Phong Võ Lâm',
  'cap-canh': 'Cấp cánh Võ Lâm',
  'nguoi-choi': 'Quản lý người chơi Võ Lâm',
};

function parseActiveMuc(reqUrl) {
  if (typeof reqUrl !== 'string') return DEFAULT_MUC;
  const qIdx = reqUrl.indexOf('?');
  if (qIdx < 0) return DEFAULT_MUC;
  const muc = new URLSearchParams(reqUrl.slice(qIdx + 1)).get('muc');
  return muc && ALLOWED_MUC.has(muc) ? muc : DEFAULT_MUC;
}

const ADMIN_CSS =
  ".thong-bao-popup{width:min(38rem,calc(100% - 1.5rem));max-height:85dvh;box-sizing:border-box;overflow:auto;margin:1rem auto;padding:1.5rem;color:#f4e7d4;background:#19141f;border:2px solid #a48251;border-radius:.65rem;text-align:center;overflow-wrap:anywhere}.thong-bao-popup h2{color:#dfaee9;margin:.4rem 0}.thong-bao-popup .thong-bao-kicker{color:#dbbe90;letter-spacing:.2em;font-size:.8rem;font-weight:bold}.thong-bao-popup ol{display:flex;flex-wrap:wrap;justify-content:center;gap:.5rem;padding:0;list-style:none;counter-reset:step}.thong-bao-popup li{padding:.45rem .7rem;background:#302438;border:1px solid #735674;border-radius:.3rem;counter-increment:step}.thong-bao-popup li::before{content:counter(step) '. ';color:#dbbe90}.thong-bao-popup button,.thong-bao-popup .thong-bao-ok{display:inline-block;padding:.5rem 1rem;background:#403047;border:1px solid #ac8397;border-radius:.3rem;color:#fff0d8;font-weight:bold}" +
  ".thong-bao-popup.thong-bao-top1{background:radial-gradient(ellipse at 50% 12%,#304b68 0%,#1b2439 38%,#171321 80%);border:2px solid #e0b96b;box-shadow:0 0 32px #d5a14a44,inset 0 0 22px #d5a14a22;padding:clamp(1rem,4vw,1.8rem)}.thong-bao-top1 h2{color:#ffe099;font-size:clamp(1.1rem,4vw,1.6rem);text-shadow:0 2px 10px #d6a24966}.thong-bao-top1 .thong-bao-cape{display:block;width:135px;height:auto;max-width:100%;object-fit:contain;margin:0 auto;filter:drop-shadow(0 0 9px #e6ba5977)}.thong-bao-top1 li{background:#242d40;border-color:#ab8a54}.thong-bao-top1 button,.thong-bao-top1 .thong-bao-ok{background:linear-gradient(#e6c67c,#b68c42);color:#20180e;border-color:#fbe3a4}" +
  '.thong-bao-editor label{display:grid;gap:.25rem;margin:.7rem 0}.thong-bao-editor textarea{width:100%;font:inherit;color:inherit;background:var(--box);border:1px solid var(--line);border-radius:6px;padding:.5rem}.thong-bao-editor form+form{margin-top:.75rem}' +
  ':root{color-scheme:dark;--bg:#0b111a;--panel:#131d2c;--card:#0f1724;--box:#0c131e;--line:#25364e;--line-strong:#354c6b;--text:#eef2f7;--muted:#a8b8cd;--jade:#176652;--jade-hi:#1f7e66;--jade-line:#2e9a7e;--gold:#d4a84f;--gold-hi:#e2bb67;--gold-ink:#0b111a;--err-bg:#2a1318;--err-line:#cf565f;--err-text:#ffd8dc;--ok-bg:#102922;--ok-line:#2ea080;--ok-text:#cef6e8}' +
  '*,*::before,*::after{box-sizing:border-box}' +
  'html,body{margin:0;padding:0;background:var(--bg);color:var(--text);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;line-height:1.5;overflow-x:hidden}' +
  'body{padding:.75rem}' +
  '.shell{max-width:1120px;margin:0 auto;display:grid;gap:.875rem}' +
  '.brand-header{background:linear-gradient(135deg,#131d2c 0%,#0f1826 70%,#172438 100%);border:1px solid var(--line);border-top:3px solid var(--gold);border-radius:12px;padding:1rem 1.15rem}' +
  '.brand-kicker{margin:0 0 .2rem;font-size:.75rem;letter-spacing:.08em;text-transform:uppercase;color:var(--gold);font-weight:700}' +
  '.brand-title{margin:0;font-size:1.25rem;line-height:1.25;color:var(--text)}' +
  '.brand-sub{margin:.25rem 0 0;font-size:.875rem;color:var(--muted)}' +
  '.portal-layout{display:grid;grid-template-columns:minmax(0,1fr);gap:.875rem;align-items:start}' +
  '.portal-nav{min-width:0;background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:.55rem}' +
  '.nav-list{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.45rem}' +
  '.nav-gear{grid-column:1/-1}.nav-gear>details>summary{display:list-item;cursor:pointer;list-style:disclosure-closed inside}.nav-gear>details[open]>summary{list-style:disclosure-open inside}.nav-gear>details>.nav-list{grid-template-columns:repeat(2,minmax(0,1fr))}' +
  '.nav-link{display:flex;align-items:center;justify-content:center;text-align:center;min-height:44px;padding:.5rem .7rem;border-radius:8px;border:1px solid var(--line);background:var(--card);color:var(--muted);text-decoration:none;font-size:.875rem;font-weight:700;line-height:1.25}' +
  '.nav-link:hover{border-color:var(--line-strong);color:var(--text);background:#152132}' +
  '.nav-list>li:last-child:nth-child(odd){grid-column:1/-1}' +
  '.nav-link[aria-current="page"]{background:#142824;border-color:var(--jade-line);color:#fff;box-shadow:inset 0 0 0 1px rgba(46,154,126,.35)}' +
  '.portal-content{min-width:0;display:grid;gap:.875rem}' +
  '.banner{margin:0;padding:.8rem .95rem;border-radius:10px;border:1px solid transparent;font-size:.9375rem;overflow-wrap:anywhere}' +
  '.banner-error{background:var(--err-bg);border-color:var(--err-line);color:var(--err-text)}' +
  '.banner-ok{background:var(--ok-bg);border-color:var(--ok-line);color:var(--ok-text)}' +
  '.banner-actions{margin:.55rem 0 0;display:flex;flex-wrap:wrap;gap:.5rem}' +
  '.banner-link{display:inline-flex;align-items:center;min-height:38px;padding:.35rem .75rem;border-radius:8px;border:1px solid var(--err-line);background:#1b1116;color:#fff;text-decoration:none;font-size:.875rem;font-weight:700}' +
  '.panel{min-width:0;background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:.9rem;display:grid;gap:.85rem}' +
  '.panel-head{display:grid;gap:.25rem;padding-bottom:.65rem;border-bottom:1px solid var(--line)}' +
  '.panel-head h2{margin:0;font-size:1.1rem;color:var(--text)}' +
  '.panel-head p{margin:0;font-size:.875rem;color:var(--muted)}' +
  '.form-stack{display:grid;gap:.75rem;min-width:0}' +
  '.field{display:grid;gap:.3rem;min-width:0}' +
  'label{font-size:.875rem;font-weight:600;color:var(--text)}' +
  'small{font-size:.8rem;color:var(--muted);overflow-wrap:anywhere}' +
  'input,select,button{font:inherit;min-height:44px;border-radius:8px;max-width:100%;width:100%}' +
  'input,select{background:#090f18;color:var(--text);border:1px solid var(--line-strong);padding:.55rem .7rem;font-size:1rem}' +
  'button{cursor:pointer;font-weight:700;border:1px solid transparent;padding:.6rem .95rem;font-size:.9375rem}' +
  '.btn-jade{background:var(--jade);border-color:var(--jade-line);color:#fff}' +
  '.btn-jade:hover{background:var(--jade-hi)}' +
  '.btn-gold{background:var(--gold);border-color:var(--gold-hi);color:var(--gold-ink)}' +
  '.btn-gold:hover{background:var(--gold-hi)}' +
  'a:focus-visible,input:focus-visible,select:focus-visible,button:focus-visible,summary:focus-visible{outline:2px solid var(--gold-hi);outline-offset:2px}' +
  '.lookup-form{display:grid;gap:.75rem;min-width:0}' +
  '.player-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:.35rem .75rem;align-items:center;padding:.55rem 0;border-bottom:1px solid var(--line);min-width:0}.player-row-main{min-width:0}.player-row a{min-height:44px;display:flex;align-items:center;overflow-wrap:anywhere}.player-meta{color:var(--muted);overflow-wrap:anywhere}.player-nav{display:flex;justify-content:space-between;gap:.75rem}.player-nav a,.player-nav span{min-width:44px;min-height:44px;display:flex;align-items:center}' +
  '.char-list{display:grid;gap:.85rem;min-width:0}' +
  '.char-card{min-width:0;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:.85rem;display:grid;gap:.75rem}' +
  '.char-head{display:grid;gap:.4rem;min-width:0}' +
  '.char-title-row{display:flex;flex-wrap:wrap;align-items:center;gap:.45rem;min-width:0}' +
  '.slot-badge{display:inline-flex;align-items:center;padding:.15rem .5rem;border-radius:999px;background:#19273b;border:1px solid var(--line-strong);color:var(--gold-hi);font-size:.75rem;font-weight:700;white-space:nowrap}' +
  '.char-title{margin:0;font-size:1rem;color:var(--text);overflow-wrap:anywhere}' +
  '.char-meta{font-weight:500;color:var(--muted)}' +
  '.xu-badge{display:inline-flex;align-items:center;gap:.35rem;width:fit-content;max-width:100%;padding:.25rem .6rem;border-radius:8px;background:#161b12;border:1px solid #6b5627;color:var(--gold-hi);font-size:.875rem;overflow-wrap:anywhere}' +
  '.char-actions{display:grid;grid-template-columns:minmax(0,1fr);gap:.75rem;min-width:0}' +
  '.action-box{min-width:0;background:var(--box);border:1px solid var(--line);border-radius:8px;padding:.25rem .7rem .7rem}' +
  '.action-box summary{min-height:44px;display:flex;align-items:center;gap:.5rem;cursor:pointer;font-weight:700;font-size:.9375rem;color:var(--text);list-style:none}' +
  '.action-box summary::-webkit-details-marker{display:none}' +
  '.action-box summary::after{content:"▾";margin-left:auto;color:var(--muted);font-size:.85rem}' +
  '.action-box[open]>summary::after{content:"▴"}' +
  '.action-level summary{color:#7cdcc2}' +
  '.action-xu summary{color:var(--gold-hi)}' +
  '.panel-dn{border-color:#5b4a24}' +
  '.dn-note{margin:0;font-size:.875rem;color:var(--muted)}' +
  '.equip-detail summary{min-height:44px;display:flex;align-items:center;gap:.65rem;cursor:pointer;overflow-wrap:anywhere;list-style:none}.equip-detail summary::-webkit-details-marker{display:none}.equip-detail summary::marker{content:""}.equip-detail summary::before{content:"›";flex:none;color:var(--muted);font-size:1.2rem;line-height:1}.equip-detail[open]>summary::before{content:"⌄"}.equip-detail summary .slot-badge,.equip-detail summary img{flex:none}.equip-detail summary img{width:32px;height:32px;object-fit:contain}.equip-detail summary:hover,.equip-detail[open]>summary{background:#152132;border-radius:6px}.equip-detail ul{padding-left:1.5rem;overflow-wrap:anywhere}' +
  '.action-form{display:grid;gap:.65rem;padding-top:.4rem;min-width:0}' +
  '.max-note{margin:.35rem 0 0;font-size:.875rem;color:var(--muted)}' +
  '.empty-note{margin:0;padding:.8rem;border-radius:8px;background:var(--card);border:1px dashed var(--line-strong);color:var(--muted);font-size:.9rem}' +
  '[hidden]{display:none!important}' +
  '.hk-preview{display:grid;gap:.65rem;padding:.85rem;border-radius:10px;background:var(--card);border:1px solid #5b4a24;min-width:0}' +
  '.hk-preview-head{display:grid;gap:.2rem}' +
  '.hk-preview-title{margin:0;font-size:.95rem;color:var(--gold-hi)}' +
  '.hk-preview-sub{margin:0;font-size:.8125rem;color:var(--muted)}' +
  '.hk-preview-card{display:grid;gap:.6rem;min-width:0}' +
  '.hk-item-head{display:flex;align-items:center;gap:.65rem;min-width:0}' +
  '.hk-icon{flex:0 0 auto;width:36px;height:36px;object-fit:contain;border-radius:6px;background:#101722;border:1px solid var(--line);padding:2px}' +
  '.hk-icon-sm{width:28px;height:28px}' +
  '.hk-icon-empty{flex:0 0 auto;width:36px;height:36px;display:inline-flex;align-items:center;justify-content:center;border-radius:6px;background:#101722;border:1px dashed var(--line-strong);color:var(--muted);font-size:.75rem;font-weight:700}' +
  '.hk-icon-empty.hk-icon-sm{width:28px;height:28px;font-size:.7rem}' +
  '.hk-item-title-wrap{min-width:0;display:grid;gap:.1rem}' +
  '.hk-item-name,.hk-bundle-name{margin:0;font-size:.9375rem;color:var(--gold-hi);overflow-wrap:anywhere}' +
  '.hk-item-code,.hk-bundle-meta,.hk-note{margin:0;font-size:.8125rem;color:var(--muted);overflow-wrap:anywhere}' +
  '.hk-bundle-head{display:grid;gap:.2rem}' +
  '.hk-bundle-list{display:grid;gap:.5rem;min-width:0}' +
  '.hk-bundle-item{min-width:0;background:var(--box);border:1px solid var(--line);border-radius:8px;padding:.15rem .65rem}' +
  '.hk-bundle-item[open]{padding-bottom:.65rem}' +
  '.hk-bundle-summary{min-height:44px;display:flex;align-items:center;gap:.55rem;cursor:pointer;font-weight:700;font-size:.875rem;color:var(--text);list-style:none}' +
  '.hk-bundle-summary::-webkit-details-marker{display:none}' +
  '.hk-bundle-summary::after{content:"▾";margin-left:.35rem;color:var(--muted);font-size:.85rem;flex:0 0 auto}' +
  '.hk-bundle-item[open]>.hk-bundle-summary::after{content:"▴"}' +
  '.hk-bundle-item-name{flex:1 1 auto;min-width:0;overflow-wrap:anywhere}' +
  '.hk-bundle-item-key{font-size:.75rem;font-weight:500;color:var(--muted);white-space:nowrap}' +
  '.hk-bundle-body{display:grid;gap:.55rem;padding-top:.45rem;border-top:1px solid var(--line);min-width:0}' +
  '.hk-attr-group{display:grid;gap:.25rem;min-width:0}' +
  '.hk-attr-label{margin:0;font-size:.8125rem;font-weight:700;color:var(--text)}' +
  '.hk-attr-gold{color:var(--gold-hi)}' +
  '.hk-attr-ext{color:#7cdcc2}' +
  '.hk-attr-list{margin:0;padding-left:1.15rem;display:grid;gap:.18rem;font-size:.84rem;color:var(--text);overflow-wrap:anywhere}' +
  '.hk-attr-gold-list{color:var(--gold-hi)}' +
  '.hk-attr-ext-list{color:#a8ead7}' +
  '.hk-missing{margin:0;font-size:.84rem;color:#f3a8a8;overflow-wrap:anywhere}' +
  '.pp-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,232px),1fr));gap:.7rem}.pp-card{display:grid;gap:.35rem;padding:.5rem;border:1px solid var(--line);border-radius:.6rem;cursor:pointer}.pp-card:has(input:checked){border-color:var(--gold);box-shadow:0 0 0 2px var(--gold)}.pp-card img{width:100%;height:auto}.pp-card input{width:max-content}.pp-card:not(:has(input)){cursor:default}.pp-slot-picker{margin-top:1rem}.pp-static{margin-top:1rem}.pp-static h3,.pp-slot-picker h3{margin:.5rem 0}.pp-card{min-width:0}.wing-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,125px),1fr));gap:.7rem}.wing-card{min-width:0;align-content:start;justify-items:center}.wing-card:focus-within{outline:2px solid var(--gold);outline-offset:2px}.wing-card img{width:160px;height:140px;max-width:100%;object-fit:contain;background:#18232f}@media(min-width:400px){.wing-grid{grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr))}}@media(max-width:374px){.wing-grid{grid-template-columns:1fr}}@media(max-width:399px){.wing-card img{zoom:.75}}fieldset{min-inline-size:0}' +
  '@media (min-width:600px){body{padding:1.25rem}.nav-list{grid-template-columns:repeat(5,minmax(0,1fr))}.nav-list>li:last-child:nth-child(odd):not(.nav-gear){grid-column:auto}.panel{padding:1.15rem}.lookup-form{grid-template-columns:minmax(0,1fr) auto;align-items:end}.lookup-form .btn-jade{width:auto;min-width:140px}}' +
  '@media (min-width:900px){.portal-layout{grid-template-columns:220px minmax(0,1fr);gap:1.1rem}.portal-nav{position:sticky;top:1rem;padding:.7rem}.nav-list{grid-template-columns:minmax(0,1fr);gap:.45rem}.nav-gear{grid-column:auto}.nav-gear>details>.nav-list{grid-template-columns:minmax(0,1fr)}.nav-link{justify-content:flex-start;text-align:left;padding:.6rem .85rem}.nav-link[aria-current="page"]{border-left:3px solid var(--gold)}.char-actions{grid-template-columns:repeat(2,minmax(0,1fr))}}';

const ADMIN_CSS_HASH = crypto.createHash('sha256').update(ADMIN_CSS, 'utf8').digest('base64');
const HK_PREVIEW_SCRIPT =
  "(function(){var s=document.getElementById('dn-item'),p=document.getElementById('hk-preview');" +
  "if(!s||!p)return;var bs=p.querySelectorAll('[data-hk-choice]');" +
  "function sync(){var v=s.value;for(var i=0;i<bs.length;i++){bs[i].hidden=bs[i].getAttribute('data-hk-choice')!==v;}}" +
  "s.addEventListener('change',sync);sync();})();";
const HK_PREVIEW_SCRIPT_TAG = `<script>${HK_PREVIEW_SCRIPT}</script>`;
const HK_PREVIEW_SCRIPT_HASH = crypto.createHash('sha256').update(HK_PREVIEW_SCRIPT, 'utf8').digest('base64');
const CSP_HEADER = `default-src 'none'; style-src 'sha256-${ADMIN_CSS_HASH}'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'`;
const CSP_PLAYERS_HEADER = `${CSP_HEADER}; img-src 'self'`;
const PLAYER_HEADERS = { 'Content-Security-Policy': CSP_PLAYERS_HEADER };
const CSP_PREVIEW_HEADER = `default-src 'none'; style-src 'sha256-${ADMIN_CSS_HASH}'; img-src 'self'; script-src 'sha256-${HK_PREVIEW_SCRIPT_HASH}'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'`;

function formatViInt(n) {
  return String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function constantTimeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// ponytail: read proxy secret per request without caching; add TTL secret cache only if request rate requires it.
function readExpectedSecret(secretPath) {
  try {
    const secret = fs.readFileSync(secretPath, 'utf8').trim();
    return secret.length > 0 ? secret : null;
  } catch {
    return null;
  }
}

function parseVerifiedUserInfo(headerVal, allowedEmail) {
  if (typeof allowedEmail !== 'string' || allowedEmail.length === 0) {
    return null;
  }
  if (typeof headerVal !== 'string' || headerVal.length === 0 || headerVal.length > MAX_USERINFO_BYTES) {
    return null;
  }
  if (headerVal.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(headerVal)) {
    return null;
  }
  const decoded = Buffer.from(headerVal, 'base64');
  if (decoded.toString('base64') !== headerVal) {
    return null;
  }
  let info;
  try {
    info = JSON.parse(decoded.toString('utf8'));
  } catch {
    return null;
  }
  if (!info || typeof info !== 'object' || Array.isArray(info)) {
    return null;
  }
  if (info.email_verified !== true) return null;
  if (typeof info.sub !== 'string' || info.sub.trim().length === 0) return null;
  if (info.email !== allowedEmail) return null;
  return info.email;
}

function isUrlEncodedContentType(headerVal) {
  if (typeof headerVal !== 'string') return false;
  const firstSemi = headerVal.indexOf(';');
  const mediaType = (firstSemi < 0 ? headerVal : headerVal.slice(0, firstSemi)).trim().toLowerCase();
  if (mediaType !== 'application/x-www-form-urlencoded') return false;
  if (firstSemi < 0) return true;

  // RFC 9110 MIME parameter syntax (token=token | token="quoted-string"): allow charset=utf-8 / "utf-8", reject non-UTF-8 or malformed params.
  let rest = headerVal.slice(firstSemi + 1);
  let seenCharset = false;
  while (rest.length > 0) {
    const match = rest.match(/^[ \t]*([!#$%&'*+\-.^_`|~0-9A-Za-z]+)[ \t]*=[ \t]*(?:"((?:[^"\\\r\n]|\\.)*)"|([!#$%&'*+\-.^_`|~0-9A-Za-z]+))[ \t]*(?:;(.*))?$/);
    if (!match) {
      if (/^[ \t]*(?:;|$)/.test(rest)) {
        const nextSemi = rest.indexOf(';');
        if (nextSemi < 0) break;
        rest = rest.slice(nextSemi + 1);
        continue;
      }
      return false;
    }
    const name = match[1].toLowerCase();
    const rawVal = match[2] !== undefined ? match[2].replace(/\\(.)/g, '$1') : match[3];
    if (name !== 'charset' || seenCharset) return false;
    if (rawVal.toLowerCase() !== 'utf-8') return false;
    seenCharset = true;
    if (match[4] === undefined) break;
    rest = match[4];
  }
  return true;
}

function readBoundedBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const contentLength = req.headers['content-length'];
    if (contentLength !== undefined) {
      if (typeof contentLength !== 'string' || !/^\d+$/.test(contentLength)) {
        const err = new Error('Invalid Content-Length');
        err.statusCode = 400;
        reject(err);
        return;
      }
      if (Number(contentLength) > maxBytes) {
        const err = new Error('Payload too large');
        err.statusCode = 413;
        reject(err);
        return;
      }
    }

    const chunks = [];
    let total = 0;
    let settled = false;

    req.on('data', (chunk) => {
      if (settled) return;
      total += chunk.length;
      if (total > maxBytes) {
        settled = true;
        const err = new Error('Payload too large');
        err.statusCode = 413;
        req.destroy();
        reject(err);
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks).toString('utf8'));
    });

    req.on('error', (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });

    req.on('close', () => {
      if (settled) return;
      if (!req.complete) {
        settled = true;
        const err = new Error('Request aborted');
        err.statusCode = 400;
        reject(err);
      }
    });
  });
}

function checkFormKeys(params, allowedKeys) {
  const allowed = new Set(allowedKeys);
  for (const key of params.keys()) {
    if (!allowed.has(key)) return 'Dữ liệu biểu mẫu chứa trường không hợp lệ.';
    if (params.getAll(key).length > 1) return 'Dữ liệu biểu mẫu có trường bị trùng lặp.';
  }
  return null;
}

function validateFormBody(params) {
  const keyErr = checkFormKeys(params, ['ten', 'mk', 'chu']);
  if (keyErr) return { error: keyErr };

  const ten = params.get('ten') ?? '';
  const mk = params.get('mk') ?? '';
  const chu = (params.get('chu') ?? '').trim();

  if (!USERNAME_RE.test(ten)) {
    return {
      error: 'Tên tài khoản phải dài 3–20 ký tự, chỉ gồm chữ thường (a-z), số (0-9) và dấu gạch dưới (_).',
      ten,
      chu,
    };
  }
  if (mk.length < 12 || mk.length > 128 || CONTROL_CHAR_RE.test(mk)) {
    return {
      error: 'Mật khẩu tạm phải dài 12–128 ký tự và không chứa ký tự điều khiển.',
      ten,
      chu,
    };
  }
  if (chu.length > 40 || CONTROL_CHAR_RE.test(chu)) {
    return {
      error: 'Tên chủ sở hữu tối đa 40 ký tự hợp lệ.',
      ten,
      chu,
    };
  }

  return { ten, mk, chu };
}

function sendHtml(res, statusCode, title, bodyHtml, extraHeaders) {
  const hasPreviewScript = typeof bodyHtml === 'string' && bodyHtml.includes(HK_PREVIEW_SCRIPT_TAG);
  const headers = Object.assign(
    {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Pragma': 'no-cache',
      'Content-Security-Policy': hasPreviewScript ? CSP_PREVIEW_HEADER : CSP_HEADER,
      'X-Frame-Options': 'DENY',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'same-origin',
    },
    extraHeaders || {}
  );

  const html =
    '<!DOCTYPE html>\n' +
    '<html lang="vi">\n' +
    '<head>\n' +
    '  <meta charset="utf-8">\n' +
    '  <meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    `  <title>${escapeHtml(title)}</title>\n` +
    `  <style>${ADMIN_CSS}</style>\n` +
    '</head>\n' +
    '<body>\n' +
    '  <main class="shell">\n' +
    `    ${bodyHtml}\n` +
    '  </main>\n' +
    '</body>\n' +
    '</html>\n';

  res.writeHead(statusCode, headers);
  res.end(html);
}

function getGameAdmin(API, req) {
  const admin = API && typeof API.tkPhien === 'function' ? API.tkPhien(req) : null;
  if (!admin || typeof admin !== 'object' || !admin.ten || !admin.admin || admin.batDoiMk) {
    return null;
  }
  return admin;
}

function getCookieValue(cookieHeader, name) {
  if (typeof cookieHeader !== 'string' || !cookieHeader) return '';
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    if (part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim();
  }
  return '';
}

function getAdminSessionHash(admin, req) {
  const rawPhien = admin && admin.phien != null
    ? String(admin.phien)
    : getCookieValue(req && req.headers && req.headers.cookie, 'phien');
  return crypto.createHash('sha256')
    .update(String(admin.ten))
    .update('\0')
    .update(rawPhien)
    .digest('hex');
}

function getOrdinaryAccountNames(D) {
  const list = D && typeof D.dsTk === 'function' ? D.dsTk() : [];
  if (!Array.isArray(list)) return [];
  const names = new Set();
  for (const t of list) {
    if (!t || typeof t !== 'object' || t.admin) continue;
    if (typeof t.ten !== 'string' || t.ten.trim().length === 0 || CONTROL_CHAR_RE.test(t.ten)) continue;
    names.add(t.ten);
  }
  return Array.from(names).sort();
}

function readOwnAdminChars(D, admin) {
  if (!admin || !admin.ten || !admin.admin || admin.batDoiMk || !D || typeof D.docTk !== 'function') {
    return null;
  }
  const tk = D.docTk(admin.ten);
  if (!tk || typeof tk !== 'object' || !tk.admin) return null;
  const slotN = Number.isInteger(D.SLOT_N) && D.SLOT_N > 0 ? D.SLOT_N : 3;
  const chars = [];
  for (let o = 0; o < slotN; o += 1) {
    const s = Array.isArray(tk.nv) ? tk.nv[o] : null;
    if (!s || typeof s !== 'object' || typeof s.name !== 'string' || !s.name.trim()) continue;
    const lvl = s.lvl == null ? 1 : s.lvl;
    const validLvl = Number.isInteger(lvl) && lvl >= 1 ? lvl : null;
    chars.push({ o, name: s.name, lvl: validLvl });
  }
  return { slotN, chars };
}

function readHoangKimItems(hkData) {
  const rawItems = hkData && (Array.isArray(hkData.items) ? hkData.items : (hkData.items && typeof hkData.items === 'object' ? Object.values(hkData.items) : null));
  if (!Array.isArray(rawItems)) return null;
  const items = [];
  const seen = new Set();
  for (const m of rawItems) {
    if (!m || typeof m !== 'object') return null;
    if (typeof m.k !== 'string' || !HK_KEY_RE.test(m.k) || seen.has(m.k)) return null;
    if (!Number.isInteger(m.s) || m.s < 0 || m.s > 4) return null;
    const rawName = typeof m.n === 'string' && m.n.trim() ? m.n.trim() : (typeof m.name === 'string' && m.name.trim() ? m.name.trim() : m.k);
    if (CONTROL_CHAR_RE.test(rawName)) return null;
    seen.add(m.k);
    items.push({ k: m.k, name: rawName, s: m.s, bo: m.bo });
  }
  return items;
}

function buildDinhNghiepMon(hkData) {
  const items = readHoangKimItems(hkData);
  if (!items) return null;
  const byKey = new Map();
  for (const m of items) {
    if (m.bo !== 'dinhNghiep') continue;
    byKey.set(m.k, { k: m.k, he: m.s, dong: 0 });
  }
  if (byKey.size !== DN_EXPECTED_KS.length) return null;
  const mon = [];
  for (const k of DN_EXPECTED_KS) {
    if (!byKey.has(k)) return null;
    mon.push(byKey.get(k));
  }
  return mon;
}

function buildBundleHoangKimMon(hkData, bundle) {
  if (!bundle || !Array.isArray(bundle.ks) || bundle.ks.length === 0) return { error: 'Bộ trang bị Hoàng Kim không hợp lệ.' };
  const items = readHoangKimItems(hkData);
  if (!items) return { unavailable: true };
  const byKey = new Map(items.map((m) => [m.k, m]));
  const mon = [];
  const missing = [];
  for (const k of bundle.ks) {
    const found = byKey.get(k);
    if (!found) missing.push(k);
    else mon.push({ k: found.k, he: found.s, dong: 0 });
  }
  if (missing.length > 0) return { missing };
  return { mon };
}

function buildSingleHoangKimMon(hkData, itemKey) {
  if (typeof itemKey !== 'string' || !HK_KEY_RE.test(itemKey)) return { error: 'Mã trang bị Hoàng Kim không hợp lệ.' };
  const items = readHoangKimItems(hkData);
  if (!items) return { unavailable: true };
  const found = items.find((m) => m.k === itemKey);
  if (!found) return { error: 'Trang bị Hoàng Kim được chọn không tồn tại trong danh mục máy chủ.' };
  return { item: found, mon: [{ k: found.k, he: found.s, dong: 0 }] };
}

const SAFE_ICON_SEGMENT_RE = /^[A-Za-z0-9._-]+$/;
const HK_SERIES_NAMES = ['Kim', 'Mộc', 'Thủy', 'Hỏa', 'Thổ'];
const HK_GOLD_TPL = {
  energy_v: 'Nội công: #d1+ điểm',
  lifemax_yan_v: 'Sinh lực tối đa: #d1+ điểm',
  manamax_yan_v: 'Nội lực tối đa: +#d1-',
  lightingres_yan_p: 'Kháng lôi: +#d1-%',
  physicsres_yan_p: 'Phòng thủ vật lý: +#d1-%',
  sorbdamage_yan_p: 'Triệt tiêu sát thương: #d1+ điểm',
  stuntimereduce_p: 'Thời gian choáng: #d1~%',
};
const HK_REQ_FALLBACK_TPL = {
  requirelevel: 'Đẳng cấp yêu cầu: #d1-',
  requirestr: 'Sức mạnh yêu cầu: #d1-',
  requiredex: 'Thân pháp yêu cầu: #d1-',
  requirevit: 'Sinh khí yêu cầu: #d1-',
  requireeng: 'Nội công yêu cầu: #d1-',
  requiresex: 'Giới tính yêu cầu: #x1',
  require_translife: 'Trùng sinh yêu cầu: #d1-',
};

function sanitizeHoangKimIconPath(ic) {
  if (typeof ic !== 'string') return '';
  const trimmed = ic.trim();
  if (!trimmed || trimmed.startsWith('/') || trimmed.includes('\\') || trimmed.includes('..')) return '';
  const segments = trimmed.split('/');
  if (segments.length < 1) return '';
  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..' || !SAFE_ICON_SEGMENT_RE.test(seg)) return '';
  }
  if (!/\.(?:png|webp|jpe?g|gif)$/i.test(segments[segments.length - 1])) return '';
  return `/assets/web/icon/${segments.join('/')}`;
}

function loadTipMagic() {
  try {
    const tip = require('./assets/web/skill/tip.json');
    return tip && typeof tip.magic === 'object' && tip.magic !== null ? tip.magic : {};
  } catch {
    return {};
  }
}

function formatHkTemplate(k, v, tpl, magic) {
  const rawTpl = tpl || (magic && typeof magic[k] === 'string' ? magic[k] : '') || `${k}: #d1-`;
  return String(rawTpl)
    .replace(/#([dsxm])1([+\-~]?)/g, (_m, t, sg) => {
      if (t === 's') return HK_SERIES_NAMES[v] ?? String(v ?? '');
      if (t === 'x') return v ? 'Nữ' : 'Nam';
      if (t === 'm') return String(v ?? '');
      const num = Number(v);
      if (!Number.isFinite(num)) return String(v ?? '');
      if (sg === '+') return num > 0 ? `+${num}` : (num < 0 ? `-${Math.abs(num)}` : '0');
      if (sg === '~') return num > 0 ? `-${num}` : String(-num || 0);
      return String(num);
    })
    .replace(/#[a-zA-Z]\d[+\-~]?/g, '')
    .replace(/<\/?color(?:=[^>]*)?>/gi, '')
    .replace(/[\x00-\x1f\x7f]/g, '')
    .trim();
}

function formatHkGoldValue(k, v, s, magic) {
  if (k === 'block_rate') {
    const num = Number(v);
    const signed = Number.isFinite(num) ? (num > 0 ? `+${num}` : String(num)) : String(v ?? '');
    return `Tỉ lệ đỡ đòn: ${signed}%`;
  }
  if (k === 'skill_enhance') {
    const num = Number(v);
    const signed = Number.isFinite(num) ? (num > 0 ? `+${num}` : String(num)) : String(v ?? '');
    return `Tăng sát thương kỹ năng: ${signed}%`;
  }
  if (k === 'allskill_v') {
    const val = v | 0;
    const signed = val > 0 ? `+${val}` : String(val);
    const sid = Number.isInteger(s) ? Math.abs(s) : 0;
    if (sid > 0) return `Kỹ năng #${sid}: ${signed} cấp (chỉ cộng nếu đã học)`;
    return `Tất cả kỹ năng: ${signed} cấp`;
  }
  const yanKey = (k.endsWith('_yan_v') || k.endsWith('_yan_p')) ? k.replace('_yan_', '_') : '';
  const tpl = (magic && magic[k]) || (yanKey && magic && magic[yanKey]) || HK_GOLD_TPL[k];
  return formatHkTemplate(k, v, tpl, magic);
}

function formatHkGoldRange(k, lo, hi, s, magic) {
  const a = formatHkGoldValue(k, lo, s, magic);
  if (hi == null || lo === hi) return a;
  const b = formatHkGoldValue(k, hi, s, magic);
  if (a === b) return a;
  let p = 0;
  let sufLen = 0;
  while (p < a.length && p < b.length && a[p] === b[p]) p++;
  while (p > 0 && /\d/.test(a[p - 1])) p--;
  if (p > 0 && (a[p - 1] === '+' || a[p - 1] === '-')) p--;
  while (a.length - sufLen > p && b.length - sufLen > p && a[a.length - 1 - sufLen] === b[b.length - 1 - sufLen]) sufLen++;
  while (sufLen > 0 && /\d/.test(a[a.length - sufLen])) sufLen--;
  const suf = sufLen ? a.slice(-sufLen) : '';
  return `${a.slice(0, p)}${a.slice(p, a.length - sufLen)} ~ ${b.slice(p, b.length - sufLen)}${suf}`;
}

function buildHkPreviewData(baseObj, magic) {
  if (!baseObj || typeof baseObj !== 'object') {
    return { hasBase: false, reqLines: [], goldLines: [], goldIsRange: false, extGoldLines: [] };
  }
  const reqLines = [];
  if (Array.isArray(baseObj.req)) {
    for (const entry of baseObj.req) {
      if (!Array.isArray(entry) || typeof entry[0] !== 'string' || CONTROL_CHAR_RE.test(entry[0])) continue;
      const [k, v] = entry;
      if (k === 'requireseries' || k === 'requiremenpai') continue;
      const tpl = (magic && magic[k]) || HK_REQ_FALLBACK_TPL[k];
      reqLines.push(formatHkTemplate(k, v, tpl, magic));
    }
  }
  const rawGoldRanges = Array.isArray(baseObj.goldRanges) && baseObj.goldRanges.length > 0 ? baseObj.goldRanges : null;
  const rawGold = Array.isArray(baseObj.gold) ? baseObj.gold : [];
  const goldLines = [];
  let goldIsRange = false;
  if (rawGoldRanges) {
    for (let i = 0; i < rawGoldRanges.length; i++) {
      const entry = rawGoldRanges[i];
      if (!Array.isArray(entry) || typeof entry[0] !== 'string' || CONTROL_CHAR_RE.test(entry[0])) continue;
      const [k, lo, hi, sRaw] = entry;
      let sid = sRaw;
      if (!Number.isInteger(sid) && k === 'allskill_v') {
        const matchSameIdx = rawGold[i];
        if (Array.isArray(matchSameIdx) && matchSameIdx[0] === k && Number.isInteger(matchSameIdx[2])) sid = matchSameIdx[2];
      }
      if (hi != null && lo !== hi) goldIsRange = true;
      goldLines.push(formatHkGoldRange(k, lo, hi, sid, magic));
    }
  } else {
    for (const entry of rawGold) {
      if (!Array.isArray(entry) || typeof entry[0] !== 'string' || CONTROL_CHAR_RE.test(entry[0])) continue;
      const [k, v, s] = entry;
      goldLines.push(formatHkGoldValue(k, v, s, magic));
    }
  }
  const extGoldLines = [];
  if (Array.isArray(baseObj.extGold)) {
    for (const entry of baseObj.extGold) {
      if (!Array.isArray(entry) || typeof entry[0] !== 'string' || CONTROL_CHAR_RE.test(entry[0])) continue;
      const [k, v, s] = entry;
      extGoldLines.push(formatHkGoldValue(k, v, s, magic));
    }
  }
  return { hasBase: true, reqLines, goldLines, goldIsRange, extGoldLines };
}

function listHoangKimCatalogOptions(loadHoangKim) {
  try {
    const hkData = typeof loadHoangKim === 'function' ? loadHoangKim() : null;
    const items = readHoangKimItems(hkData);
    if (!items) return [];
    const rawItems = hkData && (Array.isArray(hkData.items) ? hkData.items : (hkData.items && typeof hkData.items === 'object' ? Object.values(hkData.items) : []));
    const rawByKey = new Map();
    for (const raw of rawItems) {
      if (raw && typeof raw === 'object' && typeof raw.k === 'string') rawByKey.set(raw.k, raw);
    }
    const baseMap = hkData && hkData.base && typeof hkData.base === 'object' ? hkData.base : null;
    const magic = loadTipMagic();
    return items.map((m) => {
      const raw = rawByKey.get(m.k);
      const baseObj = baseMap && baseMap[m.k];
      return {
        k: m.k,
        name: m.name,
        iconUrl: sanitizeHoangKimIconPath(raw && raw.ic),
        preview: buildHkPreviewData(baseObj, magic),
      };
    });
  } catch {
    return [];
  }
}

function renderHkItemIcon(iconUrl, small) {
  const size = small ? 28 : 36;
  const smClass = small ? ' hk-icon-sm' : '';
  if (iconUrl) {
    return `<img class="hk-icon${smClass}" src="${escapeHtml(iconUrl)}" alt="" width="${size}" height="${size}" loading="lazy" decoding="async">`;
  }
  return `<span class="hk-icon-empty${smClass}" aria-hidden="true">HK</span>`;
}

function renderHkItemBody(item, missingKey) {
  if (!item) {
    return `<p class="hk-missing">Trang bị ${escapeHtml(missingKey)} hiện không có trong danh mục máy chủ nên không thể xem trước chi tiết.</p>`;
  }
  const p = item.preview;
  if (!p || !p.hasBase) {
    return '<p class="hk-note">Chưa có dữ liệu thuộc tính chi tiết cho vật phẩm này trong danh mục.</p>';
  }
  const sections = [];
  if (p.reqLines.length > 0) {
    sections.push(
      '<div class="hk-attr-group"><p class="hk-attr-label">Yêu cầu trang bị</p>' +
      `<ul class="hk-attr-list">${p.reqLines.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}</ul></div>`
    );
  }
  if (p.goldLines.length > 0) {
    const goldTitle = p.goldIsRange
      ? 'Thuộc tính Hoàng Kim (dải tham khảo, chưa áp dụng khi cấp)'
      : 'Thuộc tính Hoàng Kim (chỉ số cố định)';
    sections.push(
      `<div class="hk-attr-group"><p class="hk-attr-label hk-attr-gold">${escapeHtml(goldTitle)}</p>` +
      `<ul class="hk-attr-list hk-attr-gold-list">${p.goldLines.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}</ul></div>`
    );
  }
  if (p.extGoldLines.length > 0) {
    sections.push(
      '<div class="hk-attr-group"><p class="hk-attr-label hk-attr-ext">Thuộc tính Hoàng Kim mở rộng (kích hoạt có điều kiện, chưa kích hoạt sẵn)</p>' +
      `<ul class="hk-attr-list hk-attr-ext-list">${p.extGoldLines.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}</ul></div>`
    );
  }
  if (sections.length === 0) {
    return '<p class="hk-note">Trang bị không có yêu cầu hoặc thuộc tính Hoàng Kim bổ sung.</p>';
  }
  return sections.join('');
}

function renderHkPreview(hkOptions, activeChoice) {
  const safeOptions = Array.isArray(hkOptions) ? hkOptions : [];
  const byKey = new Map(safeOptions.map((item) => [item.k, item]));
  const bundles = [
    { choice: DN_SET_CHOICE, label: 'Bộ Định Nghiệp (6 món)', ks: DN_EXPECTED_KS },
    ...HK_BUNDLE_SETS,
  ];
  const knownChoices = new Set(bundles.map((b) => b.choice));
  for (const item of safeOptions) knownChoices.add(item.k);
  const visibleChoice = knownChoices.has(activeChoice) ? activeChoice : DN_SET_CHOICE;

  const bundleBlocks = bundles.map((bundle) => {
    const hiddenAttr = bundle.choice === visibleChoice ? '' : ' hidden';
    const membersHtml = bundle.ks.map((k) => {
      const item = byKey.get(k) || null;
      const summaryIcon = item ? renderHkItemIcon(item.iconUrl, true) : '<span class="hk-icon-empty hk-icon-sm" aria-hidden="true">?</span>';
      const summaryName = item ? item.name : 'Không có trong danh mục máy chủ';
      const missingClass = item ? '' : ' hk-bundle-missing';
      return (
        `<details class="hk-bundle-item${missingClass}">` +
        `<summary class="hk-bundle-summary">${summaryIcon}<span class="hk-bundle-item-name">${escapeHtml(summaryName)}</span><span class="hk-bundle-item-key">${escapeHtml(k)}</span></summary>` +
        `<div class="hk-bundle-body">${renderHkItemBody(item, k)}</div>` +
        '</details>'
      );
    }).join('');
    return (
      `<div class="hk-preview-card" data-hk-choice="${escapeHtml(bundle.choice)}"${hiddenAttr}>` +
      `<div class="hk-bundle-head"><h4 class="hk-bundle-name">${escapeHtml(bundle.label)}</h4>` +
      '<p class="hk-bundle-meta">Chọn từng món để mở rộng xem yêu cầu và thuộc tính Hoàng Kim.</p></div>' +
      `<div class="hk-bundle-list">${membersHtml}</div>` +
      '</div>'
    );
  });

  const singleBlocks = safeOptions.map((item) => {
    const hiddenAttr = item.k === visibleChoice ? '' : ' hidden';
    return (
      `<div class="hk-preview-card" data-hk-choice="${escapeHtml(item.k)}"${hiddenAttr}>` +
      `<div class="hk-item-head">${renderHkItemIcon(item.iconUrl, false)}` +
      `<div class="hk-item-title-wrap"><h4 class="hk-item-name">${escapeHtml(item.name)}</h4><p class="hk-item-code">Mã: ${escapeHtml(item.k)}</p></div></div>` +
      `${renderHkItemBody(item, item.k)}` +
      '</div>'
    );
  });

  return (
    '<section id="hk-preview" class="hk-preview" aria-labelledby="hk-preview-heading" aria-live="polite">\n' +
    '            <div class="hk-preview-head"><h3 id="hk-preview-heading" class="hk-preview-title">Xem trước</h3><p class="hk-preview-sub">Thông số tham khảo từ danh mục máy chủ (chưa quay chỉ số hay kích hoạt sẵn).</p></div>\n' +
    `            ${bundleBlocks.join('')}${singleBlocks.join('')}\n` +
    '          </section>'
  );
}

const knIdentity = (c) => JSON.stringify([c.name, c.created ?? '', c.knTang]);

function renderPlayerCharCards({ mode, lookupTen, chars, issueXuToken }) {
  if (!Array.isArray(chars) || chars.length === 0) return '';
  const formAction = `${ROUTE_PATH}?muc=${mode}`;
  return '<div class="char-list">\n' +
    chars.map((c) => {
      let actionBox;
      if (mode === 'cap') {
        actionBox = c.lvl < MAX_LEVEL
          ? '          <details open class="action-box action-level">\n' +
            '            <summary>Tăng cấp nhân vật</summary>\n' +
            `            <form class="action-form" method="post" action="${formAction}" enctype="application/x-www-form-urlencoded">\n` +
            `              <input type="hidden" name="action" value="cap"><input type="hidden" name="ten" value="${escapeHtml(lookupTen)}"><input type="hidden" name="o" value="${c.o}"><input type="hidden" name="tenNv" value="${escapeHtml(c.name)}"><input type="hidden" name="lvHienTai" value="${c.lvl}">\n` +
            `              <div class="field"><label for="lv-${c.o}">Cấp mới (${c.lvl + 1}–${MAX_LEVEL})</label><input id="lv-${c.o}" name="lv" type="number" required min="${c.lvl + 1}" max="${MAX_LEVEL}" value="${c.lvl + 1}"></div>\n` +
            `              <div class="field"><label for="mk2-${c.o}">Mã khóa 2 (6 chữ số)</label><input id="mk2-${c.o}" name="mk2" type="password" inputmode="numeric" pattern="[0-9]{6}" minlength="6" maxlength="6" required autocomplete="off"></div>\n` +
            '              <button class="btn-jade" type="submit">Tăng cấp</button>\n' +
            '            </form>\n' +
            '          </details>'
          : '          <details open class="action-box action-level">\n' +
            '            <summary>Tăng cấp nhân vật</summary>\n' +
            `            <p class="max-note">Đã đạt cấp tối đa (${MAX_LEVEL}).</p>\n` +
            '          </details>';
      } else if (mode === 'kn') {
        const token = typeof issueXuToken === 'function' ? issueXuToken(c.o, 'kn', knIdentity(c)) : '';
        actionBox = '          <details open class="action-box action-xu">\n' +
          '            <summary>Tặng điểm võ công</summary>\n' +
          `            <p>Đã tặng tổng cộng: <strong>${formatViInt(c.knTang)} điểm</strong>.</p>\n` +
          `            <form class="action-form" method="post" action="${formAction}" enctype="application/x-www-form-urlencoded">\n` +
          `              <input type="hidden" name="action" value="kn"><input type="hidden" name="ten" value="${escapeHtml(lookupTen)}"><input type="hidden" name="o" value="${c.o}"><input type="hidden" name="tenNv" value="${escapeHtml(c.name)}"><input type="hidden" name="knToken" value="${escapeHtml(token)}">\n` +
          `              <div class="field"><label for="kn-${c.o}">Số điểm tặng (1–1000)</label><input id="kn-${c.o}" name="diem" type="number" required min="1" max="1000" step="1" placeholder="Ví dụ: 20"></div>\n` +
          `              <div class="field"><label for="kn-mk2-${c.o}">Mã khóa 2 (6 chữ số)</label><input id="kn-mk2-${c.o}" name="mk2" type="password" inputmode="numeric" pattern="[0-9]{6}" minlength="6" maxlength="6" required autocomplete="off"></div>\n` +
          '              <button class="btn-gold" type="submit">Tặng điểm võ công</button>\n' +
          '            </form>\n' +
          '          </details>';
      } else if (mode === 'tien') {
        const token = typeof issueXuToken === 'function' ? issueXuToken(c.o, 'tien') : '';
        actionBox = '          <details open class="action-box action-xu">\n' +
          '            <summary>Cộng tiền vạn</summary>\n' +
          `            <p>Tiền mang theo: <strong>${formatViInt(c.gold)} lượng</strong>. 1 vạn = 10.000 lượng.</p>\n` +
          `            <form class="action-form" method="post" action="${formAction}" enctype="application/x-www-form-urlencoded">\n` +
          `              <input type="hidden" name="action" value="tien"><input type="hidden" name="ten" value="${escapeHtml(lookupTen)}"><input type="hidden" name="o" value="${c.o}"><input type="hidden" name="tenNv" value="${escapeHtml(c.name)}"><input type="hidden" name="goldHienTai" value="${c.gold}"><input type="hidden" name="tienToken" value="${escapeHtml(token)}">\n` +
          `              <div class="field"><label for="tien-${c.o}">Số vạn cộng (1–${MAX_TIEN_VAN})</label><input id="tien-${c.o}" name="van" type="number" required min="1" max="${MAX_TIEN_VAN}" step="1" placeholder="Ví dụ: 3"></div>\n` +
          `              <div class="field"><label for="tien-mk2-${c.o}">Mã khóa 2 (6 chữ số)</label><input id="tien-mk2-${c.o}" name="mk2" type="password" inputmode="numeric" pattern="[0-9]{6}" minlength="6" maxlength="6" required autocomplete="off"></div>\n` +
          '              <button class="btn-gold" type="submit">Cộng tiền vạn</button>\n' +
          '            </form>\n' +
          '          </details>';
      } else {
        const xuToken = typeof issueXuToken === 'function' ? issueXuToken(c.o) : '';
        actionBox =
          '          <details open class="action-box action-xu">\n' +
          '            <summary>Cộng Xu</summary>\n' +
          `            <form class="action-form" method="post" action="${formAction}" enctype="application/x-www-form-urlencoded">\n` +
          `              <input type="hidden" name="action" value="xu"><input type="hidden" name="ten" value="${escapeHtml(lookupTen)}"><input type="hidden" name="o" value="${c.o}"><input type="hidden" name="tenNv" value="${escapeHtml(c.name)}"><input type="hidden" name="xuHienTai" value="${c.xu}"><input type="hidden" name="xuToken" value="${escapeHtml(xuToken)}">\n` +
          `              <div class="field"><label for="xu-${c.o}">Số Xu cộng (1–1.000.000)</label><input id="xu-${c.o}" name="xu" type="number" inputmode="numeric" required min="1" max="${MAX_XU_GRANT}" step="1" placeholder="Ví dụ: 500"></div>\n` +
          `              <div class="field"><label for="xu-mk2-${c.o}">Mã khóa 2 (6 chữ số)</label><input id="xu-mk2-${c.o}" name="mk2" type="password" inputmode="numeric" pattern="[0-9]{6}" minlength="6" maxlength="6" required autocomplete="off"></div>\n` +
          '              <button class="btn-gold" type="submit">Cộng Xu</button>\n' +
          '            </form>\n' +
          '          </details>';
      }

      return (
        '      <article class="char-card">\n' +
        '        <div class="char-head">\n' +
        '          <div class="char-title-row">\n' +
        `            <span class="slot-badge">Ô ${c.o + 1}</span>\n` +
        `            <h3 class="char-title"><strong>${escapeHtml(c.name)}</strong> <span class="char-meta">· Cấp ${c.lvl}</span></h3>\n` +
        '          </div>\n' +
        (mode === 'kn' ? '' : `          <div class="xu-badge">Xu hiện có: <strong>${formatViInt(c.xu)} Xu</strong></div>\n`) +
        '        </div>\n' +
        '        <div class="char-actions">\n' +
        `${actionBox}\n` +
        '        </div>\n' +
        '      </article>'
      );
    }).join('\n') +
    '\n    </div>';
}

function renderPlayerLookupPanel({ mode, accountNames, lookupTen, chars, issueXuToken }) {
  const isCap = mode === 'cap';
  const isTien = mode === 'tien';
  const headingId = mode === 'kn' ? 'heading-kn' : isCap ? 'heading-cap' : (isTien ? 'heading-tien' : 'heading-xu');
  const headingText = mode === 'kn' ? VIEW_TITLES.kn : isCap ? 'Tăng cấp nhân vật' : (isTien ? 'Cộng tiền vạn nhân vật' : 'Cộng Xu nhân vật');
  const descText = mode === 'kn' ? 'Tặng điểm kỹ năng để người chơi tự cộng trong bảng Võ công. Không tăng cấp nhân vật hay chiêu thức.' : isCap
    ? 'Chọn tài khoản người chơi, tải nhân vật và tăng cấp (tối đa 200) bằng mã khóa 2.'
    : (isTien ? 'Chọn tài khoản người chơi, tải nhân vật và cộng tiền vạn theo từng ô bằng mã khóa 2.' : 'Chọn tài khoản người chơi, tải nhân vật và cộng Xu theo từng ô bằng mã khóa 2.');
  let body;
  if (Array.isArray(accountNames)) {
    const optionsHtml = accountNames
      .map((acc) => `<option value="${escapeHtml(acc)}"${acc === lookupTen ? ' selected' : ''}>${escapeHtml(acc)}</option>`)
      .join('');
    const placeholder = accountNames.length > 0 ? '-- Chọn tài khoản --' : '-- Chưa có tài khoản người chơi --';
    const charCards = renderPlayerCharCards({ mode, lookupTen, chars, issueXuToken });
    body =
      `    <form class="lookup-form" method="post" action="${ROUTE_PATH}?muc=${mode}" enctype="application/x-www-form-urlencoded">\n` +
      '      <input type="hidden" name="action" value="tim">\n' +
      `      <div class="field"><label for="lookup-ten">Tài khoản người chơi</label><select id="lookup-ten" name="ten" required><option value="">${placeholder}</option>${optionsHtml}</select></div>\n` +
      '      <button class="btn-jade" type="submit">Tải nhân vật</button>\n' +
      '    </form>' +
      (charCards ? `\n${charCards}` : '');
  } else {
    body =
      `    <p class="empty-note">Cần mở đăng nhập game trong cùng trình duyệt bằng tài khoản quản trị hợp lệ (và hoàn tất đổi mật khẩu nếu được yêu cầu) để xem danh sách tài khoản và ${isCap ? 'tăng cấp' : 'cộng Xu'} nhân vật.</p>`;
  }

  return (
    `      <section class="panel panel-player panel-${mode}" aria-labelledby="${headingId}">\n` +
    '        <div class="panel-head">\n' +
    `          <h2 id="${headingId}">${headingText}</h2>\n` +
    `          <p>${descText}</p>\n` +
    '        </div>\n' +
    `${body}\n` +
    '      </section>'
  );
}

function renderPhiPhongPanel({ accounts, ten = '', slot = null, token = '', statusText = '', slotOptions = '', mode = 'phi-phong' } = {}) {
  const wings = mode === 'cap-canh';
  const title = wings ? 'Cấp cánh' : 'Cấp Phi Phong';
  const purpose = wings ? 'cap-canh' : 'phi-phong';
  const catalog = wings ? Array.from(MU_WING_ITEMS_BY_KEY.values()) : null;
  const options = (accounts || []).map((n) => `<option value="${escapeHtml(n)}"${n === ten ? ' selected' : ''}>${escapeHtml(n)}</option>`).join('');
  const lookup = `<form class="lookup-form" method="post" action="${ROUTE_PATH}?muc=${purpose}"><input type="hidden" name="action" value="tim"><div class="field"><label for="pp-ten">Tài khoản người chơi</label><select id="pp-ten" name="ten" required><option value="">-- Chọn tài khoản --</option>${options}</select></div><button class="btn-jade" type="submit">Tải nhân vật</button></form>`;
  const phiGallery = ['normal', 'gold', 'platinum'].map((quality) => {
    const heading = { normal: 'Thường', gold: 'Hoàng Kim', platinum: 'Bạch Kim' }[quality];
    const rows = PHI_PHONG_ITEMS.filter((item) => !item.test && item.quality === quality).map((item) => {
      const id = item.id == null ? null : String(item.id).padStart(2, '0');
      const radio = slot && item.enabled === true ? `<input type="radio" name="model" value="${escapeHtml(item.k)}" required>` : '';
      const labels = { 30: 'né tránh', 31: 'độ bền', 58: 'bỏ qua né tránh %', 85: 'HP', 89: 'MP', 139: '+ cấp kỹ năng', 233: 'Sinh lực Dương', 234: 'Sinh lực Dương %', 235: 'Nội lực Dương', 236: 'Nội lực Dương %', 243: 'công kích kỹ năng %', 227: 'xác suất trọng kích %' };
      const derived = quality === 'platinum' ? platinumLevelZero(item) : null;
      const tuples = [...(item.base || []), ...(Array.isArray(derived) ? derived : [])];
      const stats = tuples.map(([code, min, max]) => labels[code] && Number.isFinite(min) && Number.isFinite(max) ? `${labels[code]} ${min}${min === max ? '' : `–${max}`}` : null).filter(Boolean);
      const note = stats.length ? `${stats.join(' · ')}${derived?.length ? ' · Cấp 0' : ''}` : item.magic?.length ? 'Có dữ liệu gốc, chưa xác minh hoặc không có trị số hiển thị' : 'Chưa có trị số gốc';
      return `<article class="pp-card">${id ? `<img src="/assets/web/jxchar/preview/cape-${escapeHtml(id)}.png" width="232" height="95" alt="${escapeHtml(item.n)}">` : ''}<strong>${escapeHtml(item.n || '')}</strong><p>${escapeHtml(note)}</p>${radio}</article>`;
    }).join('');
    return `<details class="pp-quality"><summary>${heading}</summary><div class="pp-grid">${rows}</div></details>`;
  }).join('');
  const gallery = wings ? catalog.map((item) => { const id = /^wing:(\d{2})$/.exec(item.k)?.[1]; if (!id) return ''; const radio = slot ? `<input type="radio" name="model" value="${escapeHtml(item.k)}" required>` : ''; return `<label class="pp-card wing-card">${radio}<img src="/assets/web/jxchar/preview/wing-${id}.png" width="160" height="140" alt="${escapeHtml(item.n)}"><span>${escapeHtml(item.n)}</span></label>`; }).join('') : Array.from({ length: 11 }, (_, i) => {
    const id = String(i + 1).padStart(2, '0');
    const radio = slot ? `<input type="radio" name="model" value="${id}" required>` : '';
    return `<label class="pp-card">${radio}<img src="/assets/web/jxchar/preview/cape-${id}.png" width="232" height="95" alt="Phi Phong ${id}, Nam bên trái, Nữ bên phải"><span>Phi Phong ${id}</span></label>`;
  }).join('');
  const grant = slot ? `<form class="form-stack" method="post" action="${ROUTE_PATH}?muc=${purpose}"><input type="hidden" name="action" value="cap"><input type="hidden" name="ten" value="${escapeHtml(ten)}"><input type="hidden" name="o" value="${slot.o}"><input type="hidden" name="token" value="${escapeHtml(token)}"><p>Nhân vật: <strong>${escapeHtml(slot.name)}</strong> · Ô ${slot.o + 1}</p><fieldset><legend>Chọn một mẫu ${title}</legend>${wings ? `<div class="wing-grid">${gallery}</div>` : `<p class="dn-note">Ảnh hiển thị Nam bên trái, Nữ bên phải.</p><div class="pp-grid">${gallery}</div>`}</fieldset><div class="field"><label for="pp-pin">Mã khóa 2 (6 chữ số)</label><input id="pp-pin" name="mk2" type="password" inputmode="numeric" pattern="[0-9]{6}" minlength="6" maxlength="6" required autocomplete="off"></div><button class="btn-gold" type="submit">Cấp vào túi đồ</button><p class="dn-note">Cấp đúng một món vào túi đồ, không tự trang bị.${wings ? '' : ' Phi Phong 09 ở đây là món cấp lẻ; phần thưởng Top-1 giữ nguyên.'}</p></form>` : '';
  const chooser = slot ? '' : `<div class="pp-slot-picker"><h3>Chọn nhân vật để cấp</h3><form class="lookup-form" method="get" action="${ROUTE_PATH}"><input type="hidden" name="muc" value="${purpose}"><input type="hidden" name="ten" value="${escapeHtml(ten)}"><div class="field"><label for="pp-slot">${ten ? 'Ô nhân vật' : 'Ô nhân vật — chọn tài khoản trước'}</label><select id="pp-slot" name="slot" required${ten ? '' : ' disabled'}><option value="">-- Chọn nhân vật --</option>${slotOptions}</select></div><button class="btn-jade" type="submit"${ten ? '' : ' disabled'}>Chọn nhân vật</button></form></div>`;
  return `<section class="panel panel-player" aria-labelledby="heading-pp"><div class="panel-head"><h2 id="heading-pp">${title}</h2><p>Chọn tài khoản, nhân vật và một mẫu. Mỗi lượt cấp một món vào túi đồ.</p></div>${statusText ? `<p class="empty-note" role="status">${escapeHtml(statusText)}</p>` : ''}${lookup}${chooser}${slot ? '' : wings ? `<div class="pp-static"><h3>Danh mục cánh</h3><div class="wing-grid">${gallery}</div></div>` : `<div class="pp-static"><h3>Danh mục Phi Phong</h3>${phiGallery}</div>`}${grant}</section>`;
}

function renderCreatePanel({ ten, chu }) {
  return (
    '      <section class="panel panel-create" aria-labelledby="heading-create">\n' +
    '        <div class="panel-head">\n' +
    '          <h2 id="heading-create">Tạo tài khoản game Võ Lâm</h2>\n' +
    '          <p>Chỉ tạo tài khoản người chơi thông thường và bắt buộc đổi mật khẩu ở lần đăng nhập đầu tiên.</p>\n' +
    '        </div>\n' +
    `        <form class="form-stack" method="post" action="${ROUTE_PATH}?muc=tao" enctype="application/x-www-form-urlencoded">\n` +
    '          <div class="field">\n' +
    '            <label for="ten">Tên tài khoản</label>\n' +
    `            <input id="ten" name="ten" type="text" required minlength="3" maxlength="20" pattern="[a-z0-9_]{3,20}" autocomplete="off" autocapitalize="none" spellcheck="false" aria-describedby="ten-help" value="${escapeHtml(ten)}">\n` +
    '            <small id="ten-help">3–20 ký tự, chỉ dùng chữ thường a-z, số 0-9 và gạch dưới (_).</small>\n' +
    '          </div>\n' +
    '          <div class="field">\n' +
    '            <label for="mk">Mật khẩu tạm</label>\n' +
    '            <input id="mk" name="mk" type="password" required minlength="12" maxlength="128" autocomplete="new-password" aria-describedby="mk-help">\n' +
    '            <small id="mk-help">12–128 ký tự. Không hiển thị lại sau khi gửi.</small>\n' +
    '          </div>\n' +
    '          <div class="field">\n' +
    '            <label for="chu">Chủ sở hữu (tùy chọn)</label>\n' +
    `            <input id="chu" name="chu" type="text" maxlength="40" autocomplete="off" aria-describedby="chu-help" value="${escapeHtml(chu)}">\n` +
    '            <small id="chu-help">Tối đa 40 ký tự.</small>\n' +
    '          </div>\n' +
    '          <button class="btn-jade" type="submit">Tạo tài khoản</button>\n' +
    '        </form>\n' +
    '      </section>'
  );
}

function renderHoangKimPanel({ adminTen, ownChars, dnToken, selectedDnSlot, hkOptions, selectedHkChoice }) {
  let dnSectionBody;
  if (Array.isArray(ownChars)) {
    if (ownChars.length > 0) {
      const slotOptions = ownChars
        .map((c) => {
          const label = c.lvl != null ? `Ô ${c.o + 1}: ${c.name} (Cấp ${c.lvl})` : `Ô ${c.o + 1}: ${c.name}`;
          const sel = String(c.o) === String(selectedDnSlot) ? ' selected' : '';
          return `<option value="${c.o}"${sel}>${escapeHtml(label)}</option>`;
        })
        .join('');
      const activeChoice = selectedHkChoice || DN_SET_CHOICE;
      const bundleHkOptions = (sets) => sets
        .map((bundle) => {
          const sel = bundle.choice === activeChoice ? ' selected' : '';
          return `<option value="${escapeHtml(bundle.choice)}"${sel}>${escapeHtml(bundle.label)}</option>`;
        })
        .join('');
      const singleHkOptions = Array.isArray(hkOptions)
        ? hkOptions
            .map((item) => {
              const sel = item.k === activeChoice ? ' selected' : '';
              return `<option value="${escapeHtml(item.k)}"${sel}>${escapeHtml(`${item.name} (${item.k})`)}</option>`;
            })
            .join('')
        : '';
      const setSel = activeChoice === DN_SET_CHOICE ? ' selected' : '';
      const bundleSelectGroup = `<optgroup label="${escapeHtml(HK_BUNDLE_GROUP_LABEL)}">${bundleHkOptions(HK_CLASSIC_SETS)}</optgroup>`
        + `<optgroup label="Bộ Hoàng Kim [Cực phẩm] (nhận trọn bộ)">${bundleHkOptions(HK_NEW_CP_SETS)}</optgroup>`;
      const hkSelectGroup = singleHkOptions
        ? `<optgroup label="Trang bị Hoàng Kim (1 món)">${singleHkOptions}</optgroup>`
        : '';
      dnSectionBody =
        '        <p class="dn-note">Cấp trọn bộ Định Nghiệp (6 món), trọn bộ Hoàng Kim (1 lượt cả bộ) hoặc 1 trang bị Hoàng Kim từ danh mục máy chủ (không khóa) thẳng vào túi đồ nhân vật của chính tài khoản quản trị đang đăng nhập; hãy đảm bảo túi đồ còn đủ chỗ trống cho toàn bộ số món.</p>\n' +
        `        <form class="form-stack" method="post" action="${ROUTE_PATH}?muc=hoang-kim" enctype="application/x-www-form-urlencoded">\n` +
        `          <input type="hidden" name="action" value="dinh-nghiep"><input type="hidden" name="dnToken" value="${escapeHtml(dnToken)}">\n` +
        `          <div class="field"><label for="dn-slot">Nhân vật của bạn (${escapeHtml(adminTen)})</label><select id="dn-slot" name="o" required><option value="">-- Chọn nhân vật --</option>${slotOptions}</select></div>\n` +
        `          <div class="field"><label for="dn-item">Trang bị Hoàng Kim</label><select id="dn-item" name="hkChoice" required><option value="${DN_SET_CHOICE}"${setSel}>Bộ Định Nghiệp (6 món)</option>${bundleSelectGroup}${hkSelectGroup}</select></div>\n` +
        `          ${renderHkPreview(hkOptions, activeChoice)}\n` +
        `          ${HK_PREVIEW_SCRIPT_TAG}\n` +
        '          <div class="field"><label for="dn-mk2">Mã khóa 2 (6 chữ số)</label><input id="dn-mk2" name="mk2" type="password" inputmode="numeric" pattern="[0-9]{6}" minlength="6" maxlength="6" required autocomplete="off"></div>\n' +
        '          <button class="btn-gold" type="submit">Cấp trang bị Hoàng Kim</button>\n' +
        '        </form>';
    } else {
      dnSectionBody =
        `        <p class="empty-note">Tài khoản quản trị ${escapeHtml(adminTen)} chưa có nhân vật ở các ô hiện có.</p>`;
    }
  } else {
    dnSectionBody =
      '        <p class="empty-note">Cần mở đăng nhập game trong cùng trình duyệt bằng tài khoản quản trị hợp lệ (và hoàn tất đổi mật khẩu nếu được yêu cầu) để tự cấp trang bị Hoàng Kim.</p>';
  }

  return (
    '      <section class="panel panel-dn" aria-labelledby="heading-dn">\n' +
    '        <div class="panel-head">\n' +
    '          <h2 id="heading-dn">Cấp Hoàng Kim</h2>\n' +
    '          <p>Cấp bộ Định Nghiệp, trọn bộ Hoàng Kim (1 lượt) hoặc 1 trang bị Hoàng Kim cho nhân vật thuộc chính tài khoản quản trị đang đăng nhập (cần đủ chỗ trống túi đồ).</p>\n' +
    '        </div>\n' +
    `${dnSectionBody}\n` +
    '      </section>'
  );
}

const EQUIP_SLOT_LABELS = Object.freeze({ Weapon: 'Vũ khí', Cloth: 'Áo', Ring1: 'Nhẫn 1', Ring2: 'Nhẫn 2', Necklace: 'Dây chuyền', Shoes: 'Giày', Sash: 'Thắt lưng', Cap: 'Mũ', Bangle: 'Hộ uyển', Pendant: 'Bội', Horse: 'Ngựa', Mask: 'Mặt nạ' });
const PLAYER_DATE_FORMATTER = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'medium', timeStyle: 'short' });

async function readPlayerLogout(root, username, now) {
  const today = new Date(now + 7 * 3600e3).toISOString().slice(0, 10);
  const dates = [];
  for (let i = 0; i < 61; i += 1) {
    const d = new Date(`${today}T00:00:00.000Z`); d.setUTCDate(d.getUTCDate() - i);
    dates.push(d.toISOString().slice(0, 10));
  }
  for (const date of dates) {
    const file = path.join(root, 'nhat-ky-tk', date, `${username}.jsonl`);
    let handle;
    try {
      handle = await fs.promises.open(file, 'r');
      const st = await handle.stat();
      const size = Math.min(st.size, 128 * 1024);
      const buf = Buffer.alloc(size);
      const { bytesRead } = await handle.read(buf, 0, size, st.size - size);
      let text = buf.subarray(0, bytesRead).toString('utf8');
      if (st.size > size) { const boundary = text.indexOf('\n'); text = boundary < 0 ? '' : text.slice(boundary + 1); }
      let latest = null;
      for (const line of text.split(/\r?\n/).filter(Boolean)) {
        try {
          const e = JSON.parse(line);
          if (e && e.tk === username && (e.l === 'roi' || e.l === 'thoat') && Number.isFinite(e.t) && Number.isFinite(new Date(e.t).getTime()) && (!latest || e.t > latest.t)) latest = e;
        } catch {}
      }
      if (latest) return { label: latest.l === 'roi' ? 'Rời game' : 'Đăng xuất', time: PLAYER_DATE_FORMATTER.format(new Date(latest.t)) };
    } catch (e) { if (e.code !== 'ENOENT' && e.code !== 'ENOTDIR') throw e; }
    finally { if (handle) await handle.close(); }
  }
  return null;
}

function renderPlayerManagement({ page, totalPages, rows, accountNames, lookupTen, chars, logout }) {
  if (lookupTen !== undefined) {
    const options = accountNames.map((n) => `<option value="${escapeHtml(n)}"${n === lookupTen ? ' selected' : ''}>${escapeHtml(n)}</option>`).join('');
    const cards = chars.map((c) => renderDetail([c])).join('');
    return `<section class="panel panel-player"><div class="panel-head"><h2>Quản lý người chơi</h2><p>Tra cứu chỉ đọc; trang bị lấy từ ô đang mặc, không gồm túi đồ/kho.</p></div><form class="lookup-form" method="get" action="${ROUTE_PATH}"><input type="hidden" name="muc" value="nguoi-choi"><div class="field"><label for="lookup-ten">Tài khoản người chơi</label><select id="lookup-ten" name="ten" required><option value="">-- Chọn tài khoản --</option>${options}</select></div><button class="btn-jade" type="submit">Tra cứu</button></form>${lookupTen ? (cards || '<p class="empty-note">Chưa có nhân vật.</p>') + `<p class="dn-note">Mốc thoát gần nhất: ${logout ? `${logout.label} · ${logout.time}` : 'Chưa có mốc thoát ghi nhận'}. Nhật ký tối đa 61 ngày, 128 KiB/ngày; heartbeat có thể bị bỏ lỡ.</p>` : ''}</section>`;
  }
  const urlFor = (p) => `${ROUTE_PATH}?muc=nguoi-choi&page=${p}`;
  const cards = rows.map((r) => `<div class="player-row"><div class="player-row-main"><span class="player-meta">${escapeHtml(r.ten)}</span>${r.char ? `<a href="${escapeHtml(`${urlFor(page)}&ten=${encodeURIComponent(r.ten)}&slot=${r.slot}`)}">${escapeHtml(r.char.name)}</a>` : '<span>Chưa có nhân vật</span>'}</div>${r.char ? `<span class="player-meta">Cấp ${escapeHtml(r.char.lvl)}</span>` : '<span></span>'}</div>`).join('');
  return `<section class="panel panel-player"><div class="panel-head"><h2>Quản lý người chơi</h2><p>Danh sách nhân vật; cấp giảm dần.</p></div>${cards || '<p class="empty-note">Chưa có người chơi.</p>'}<p class="dn-note">Trang ${page}/${totalPages}</p><nav class="player-nav" aria-label="Phân trang">${page > 1 ? `<a href="${urlFor(page - 1)}">Trước</a>` : '<span></span>'}${page < totalPages ? `<a href="${urlFor(page + 1)}">Sau</a>` : '<span></span>'}</nav></section>`;
}

function renderDetail(chars) {
  const c = chars[0];
  return `<article class="char-card"><div class="char-head"><h3 class="char-title">${escapeHtml(c.name)} <span class="char-meta">· Cấp ${escapeHtml(c.lvl)}</span></h3></div><div class="dn-note">${c.equip.length ? c.equip.map((e) => `<details class="equip-detail"><summary><span class="slot-badge">${escapeHtml(e.slot)}</span> ${e.icon ? `<img src="${escapeHtml(e.icon)}" alt="" width="32" height="32"> ` : ''}${escapeHtml(e.name)}</summary><ul>${(e.stats.length ? e.stats : ['Không có thông tin chỉ số.']).map((line) => `<li>${escapeHtml(line)}</li>`).join('')}</ul></details>`).join('') : 'Không có trang bị đang mặc.'}</div></article>`;
}

const POPUP_ROUTE = `${ROUTE_PATH}?muc=thong-bao`;
function renderPopupPanel(saved, draft = saved, preview = false) {
  const e = escapeHtml;
  const active = Boolean(saved.id);
  const top1 = draft.title === 'THIÊN HẠ ĐỆ NHẤT — PHI PHONG VINH DANH';
  return `<section class="panel thong-bao-editor"><h2>Thông báo</h2>
    <p>Trạng thái: <strong>${active ? 'Đang bật' : 'Đang tắt'}</strong></p>
    <p>${active ? 'Tắt thông báo trước khi lưu bản nháp mới.' : 'Lưu bản nháp không phát cho người chơi.'}</p>
    <form method="post" action="${POPUP_ROUTE}">
      <input type="hidden" name="rev" value="${e(saved.rev)}">
      <label>Tiêu đề<input name="title" required maxlength="80" value="${e(draft.title)}"></label>
      <label>Nội dung<input name="body" required maxlength="280" value="${e(draft.body)}"></label>
      <label>Các bước (mỗi dòng một bước)<textarea name="steps" rows="4" maxlength="259">${e(draft.steps.join('\n'))}</textarea></label>
      <button type="submit" name="action" value="preview">Xem thử</button>
      <button type="submit" name="action" value="save" class="btn-jade"${active ? ' disabled' : ''}>Lưu bản nháp</button>
    </form>
    <form method="post" action="${POPUP_ROUTE}">
      <input type="hidden" name="rev" value="${e(saved.rev)}">
      <button type="submit" name="action" value="${active ? 'off' : 'on'}">${active ? 'Tắt thông báo' : 'Bật bản đã lưu cho người chơi'}</button>
    </form>
    ${preview ? `<section aria-label="Bản xem thử"><h3>Xem thử — không phát cho người chơi</h3>
      <div class="thong-bao-popup${top1 ? ' thong-bao-top1' : ''}"><p class="thong-bao-kicker">${top1 ? 'VINH DANH · TOP 1' : 'TIN MỚI'}</p>${top1 ? '<img class="thong-bao-cape" src="/src/game/top1-cape-pair.png" alt="Phi Phong Vô Cực nam và nữ">' : ''}<h2>${e(draft.title)}</h2><p>${e(draft.body)}</p>
      ${draft.steps.length ? `<ol>${draft.steps.map(s => `<li>${e(s)}</li>`).join('')}</ol>` : ''}<span class="thong-bao-ok">Đã hiểu</span></div></section>` : ''}</section>`;
}

function renderFormPage({
  activeMuc = DEFAULT_MUC,
  statusText,
  isError,
  recoveryHref = '',
  recoveryLabel = '',
  ten = '',
  chu = '',
  lookupTen = '',
  chars = null,
  accountNames = null,
  issueXuToken = null,
  adminTen = '',
  ownChars = null,
  dnToken = '',
  selectedDnSlot = '',
  hkOptions = null,
  selectedHkChoice = DN_SET_CHOICE,
  playerPanel = '',
  popupPanel = '',
}) {
  const muc = ALLOWED_MUC.has(activeMuc) ? activeMuc : DEFAULT_MUC;
  const recoveryBlock = recoveryHref && recoveryLabel
    ? `<span class="banner-actions"><a class="banner-link" href="${escapeHtml(recoveryHref)}">${escapeHtml(recoveryLabel)}</a></span>`
    : '';
  const statusBlock = statusText
    ? `<p class="banner ${isError ? 'banner-error' : 'banner-ok'}" role="${isError ? 'alert' : 'status'}"><strong>${isError ? 'Lỗi:' : 'Thành công:'}</strong> ${escapeHtml(statusText)}${recoveryBlock}</p>`
    : '';
  const navItemsHtml = MENU_ITEMS
    .filter((item) => item.id !== 'hoang-kim' && item.id !== 'phi-phong' && item.id !== 'cap-canh')
    .map((item) => {
      const currentAttr = item.id === muc ? ' aria-current="page"' : '';
      return `          <li><a class="nav-link" href="${ROUTE_PATH}?muc=${item.id}"${currentAttr}>${escapeHtml(item.label)}</a></li>`;
    })
    .join('\n') + '\n' +
    `          <li class="nav-gear"><details${muc === 'hoang-kim' || muc === 'phi-phong' || muc === 'cap-canh' ? ' open' : ''}>\n` +
    '            <summary class="nav-link">Cấp đồ</summary>\n' +
    '            <ul class="nav-list">\n' +
    MENU_ITEMS.filter((item) => item.id === 'hoang-kim' || item.id === 'phi-phong' || item.id === 'cap-canh')
      .map((item) => {
        const currentAttr = item.id === muc ? ' aria-current="page"' : '';
        return `              <li><a class="nav-link" href="${ROUTE_PATH}?muc=${item.id}"${currentAttr}>${escapeHtml(item.label)}</a></li>`;
      })
      .join('\n') +
    '\n            </ul>\n          </details></li>';
  let activePanelHtml;
  if (muc === 'thong-bao') {
    activePanelHtml = popupPanel;
  } else if (muc === 'tao') {
    activePanelHtml = renderCreatePanel({ ten, chu });
  } else if (muc === 'cap' || muc === 'xu' || muc === 'tien' || muc === 'kn') {
    activePanelHtml = renderPlayerLookupPanel({ mode: muc, accountNames, lookupTen, chars, issueXuToken });
  } else if (muc === 'phi-phong' || muc === 'cap-canh' || muc === 'nguoi-choi') {
    activePanelHtml = playerPanel;
  } else {
    activePanelHtml = renderHoangKimPanel({ adminTen, ownChars, dnToken, selectedDnSlot, hkOptions, selectedHkChoice });
  }

  return (
    '<header class="brand-header">\n' +
    '      <p class="brand-kicker">Võ Lâm Truyền Kỳ · Điều hành máy chủ</p>\n' +
    '      <h1 class="brand-title">Bảng điều khiển quản trị tài khoản</h1>\n' +
    '      <p class="brand-sub">Chọn một nghiệp vụ quản trị để thao tác tập trung theo từng màn.</p>\n' +
    '    </header>\n' +
    '    <div class="portal-layout">\n' +
    '      <nav class="portal-nav" aria-label="Menu quản trị">\n' +
    '        <ul class="nav-list">\n' +
    `${navItemsHtml}\n` +
    '        </ul>\n' +
    '      </nav>\n' +
    '      <div class="portal-content">\n' +
    (statusBlock ? `        ${statusBlock}\n` : '') +
    `${activePanelHtml}\n` +
    '      </div>\n' +
    '    </div>'
  );
}

async function parsePostParams(req, res, renderFn, allowedOrigin) {
  if (typeof allowedOrigin !== 'string' || !allowedOrigin || req.headers.origin !== allowedOrigin) {
    sendHtml(res, 403, 'Nguồn không hợp lệ', '<h1>403 - Origin không hợp lệ</h1>');
    return null;
  }
  const activeMuc = parseActiveMuc(req.url);
  if (!isUrlEncodedContentType(req.headers['content-type'])) {
    const recoveryHref = `${ROUTE_PATH}?muc=${activeMuc}`;
    const statusText =
      'Trình duyệt gửi yêu cầu không đúng định dạng biểu mẫu (HTTP 415, yêu cầu application/x-www-form-urlencoded; UTF-8). Vui lòng tải lại trang và gửi lại thao tác.';
    sendHtml(
      res,
      415,
      'Định dạng không được hỗ trợ',
      renderFn({ statusText, isError: true, recoveryHref, recoveryLabel: 'Mở lại trang hiện tại' })
    );
    return null;
  }
  try {
    return new URLSearchParams(await readBoundedBody(req, MAX_BODY_BYTES));
  } catch (err) {
    const code = err && (err.statusCode === 413 || err.statusCode === 400) ? err.statusCode : 400;
    const msg = code === 413 ? 'Dữ liệu gửi lên vượt quá giới hạn 4 KiB.' : 'Không thể đọc dữ liệu yêu cầu.';
    sendHtml(res, code, 'Lỗi dữ liệu', renderFn({ statusText: msg, isError: true }));
    return null;
  }
}

function sendActionError(res, title, err, renderFn, state, secretToHide) {
  const hasCode = err && typeof err.code === 'number' && Number.isInteger(err.code) && err.code >= 400 && err.code <= 499;
  const code = hasCode ? err.code : 500;
  let msg = hasCode && typeof err.message === 'string' && err.message.trim() ? err.message.trim() : 'Lỗi hệ thống nội bộ.';
  if (secretToHide && msg.includes(secretToHide)) msg = 'Xác thực không thành công.';
  return sendHtml(res, code, title, renderFn(Object.assign({}, state, { statusText: msg, isError: true })));
}

function readTargetChars(D, ten, { validateGold = false } = {}) {
  const tk = D.docTk(ten);
  if (!tk || typeof tk !== 'object') return { code: 404, error: 'Không tìm thấy tài khoản.' };
  if (tk.admin) return { code: 403, error: 'Không được phép chỉnh sửa tài khoản quản trị.' };
  const slotN = Number.isInteger(D.SLOT_N) && D.SLOT_N > 0 ? D.SLOT_N : 3;
  const chars = [];
  for (let o = 0; o < slotN; o += 1) {
    const s = Array.isArray(tk.nv) ? tk.nv[o] : null;
    if (!s || typeof s !== 'object' || typeof s.name !== 'string' || !s.name.trim()) continue;
    const lvl = s.lvl == null ? 1 : s.lvl;
    if (!Number.isInteger(lvl) || lvl < 1) return { code: 409, error: 'Dữ liệu cấp nhân vật không hợp lệ.' };
    const xu = s.xu == null ? 0 : s.xu;
    if (!Number.isInteger(xu) || xu < 0 || xu > MAX_XU_BALANCE) {
      return { code: 409, error: 'Dữ liệu Xu nhân vật không hợp lệ.' };
    }
    const gold = s.gold == null ? 0 : s.gold;
    if (validateGold && (!Number.isSafeInteger(gold) || gold < 0 || gold > MAX_CARRIED_GOLD)) return { code: 409, error: 'Dữ liệu tiền mang theo nhân vật không hợp lệ.' };
    chars.push({ o, name: s.name, lvl, xu, gold, created: s.created, knTang: s.knTang === undefined ? 0 : s.knTang });
  }
  return { slotN, chars };
}

function renderBlockedChan(res, chanErr, renderPage, state) {
  const code = chanErr && Number.isInteger(chanErr.code) && chanErr.code >= 400 && chanErr.code <= 499 ? chanErr.code : 429;
  const msg = typeof chanErr === 'string' && chanErr.trim()
    ? chanErr.trim()
    : (chanErr && typeof chanErr.msg === 'string' && chanErr.msg.trim() ? chanErr.msg.trim() : 'Yêu cầu bị chặn xác thực mã khóa 2.');
  return sendHtml(res, code, 'Tạm thời bị chặn', renderPage(Object.assign({}, state, { statusText: msg, isError: true })));
}

function handleAdminActionPost(req, res, params, { D, QT, API, BM, loadHoangKim, issueXuTokenFor, peekXuToken, consumeXuToken }) {
  const queryMuc = parseActiveMuc(req.url);
  const rawAction = params.get('action') ?? '';
  const activeMuc = rawAction === 'kn' || (rawAction === 'tim' && queryMuc === 'kn') ? 'kn' : rawAction === 'tien'
    ? 'tien'
    : (rawAction === 'dinh-nghiep'
    ? 'hoang-kim'
    : (rawAction === 'cap'
      ? 'cap'
      : (rawAction === 'xu'
        ? 'xu'
        : (rawAction === 'tim' ? (queryMuc === 'tien' ? 'tien' : (queryMuc === 'xu' ? 'xu' : 'cap')) : queryMuc))));
  const admin = getGameAdmin(API, req);
  if (!admin) {
    return sendHtml(res, 403, 'Truy cập bị từ chối', renderFormPage({ activeMuc, statusText: 'Cần phiên quản trị game hợp lệ và không bị bắt đổi mật khẩu.', isError: true }));
  }
  const needsAccounts = activeMuc === 'cap' || activeMuc === 'xu' || activeMuc === 'tien' || activeMuc === 'kn';
  const needsDn = activeMuc === 'hoang-kim';
  const accountNames = needsAccounts ? getOrdinaryAccountNames(D) : null;
  const sessionHash = getAdminSessionHash(admin, req);
  const dnKey = `dn:${admin.ten}`;
  const renderAdminPage = (state) => {
    const issueFn = (activeMuc === 'xu' || activeMuc === 'tien' || activeMuc === 'kn') && state && state.lookupTen && Array.isArray(state.chars)
      ? (slotIdx, purpose = activeMuc, identity) => issueXuTokenFor(sessionHash, state.lookupTen, slotIdx, purpose, identity)
      : null;
    const own = needsDn
      ? (state && state.ownData ? state.ownData : readOwnAdminChars(D, admin))
      : null;
    const dnTok = needsDn && own && own.chars.length > 0
      ? issueXuTokenFor(sessionHash, dnKey, DN_SLOT_SENTINEL)
      : '';
    return renderFormPage(Object.assign({}, state, {
      activeMuc,
      accountNames,
      issueXuToken: issueFn,
      adminTen: admin.ten,
      ownChars: own ? own.chars : null,
      dnToken: dnTok,
      hkOptions: needsDn && own && own.chars.length > 0 ? listHoangKimCatalogOptions(loadHoangKim) : null,
    }));
  };

  const action = rawAction;
  if (action === 'dinh-nghiep') {
    const keyErr = checkFormKeys(params, ['action', 'o', 'mk2', 'dnToken', 'hkChoice']);
    if (keyErr) return sendHtml(res, 400, 'Dữ liệu không hợp lệ', renderAdminPage({ statusText: keyErr, isError: true }));
    if (!['action', 'o', 'mk2', 'dnToken'].every((k) => params.has(k))) {
      return sendHtml(res, 400, 'Dữ liệu không hợp lệ', renderAdminPage({ statusText: 'Thiếu trường bắt buộc.', isError: true }));
    }
    const oStr = params.get('o');
    const mk2 = params.get('mk2');
    const dnToken = params.get('dnToken');
    const hkChoice = params.has('hkChoice') ? params.get('hkChoice') : DN_SET_CHOICE;
    const o = INT_RE.test(oStr) ? Number(oStr) : -1;
    const own = readOwnAdminChars(D, admin);
    if (!own) {
      return sendHtml(res, 403, 'Truy cập bị từ chối', renderAdminPage({ statusText: 'Không xác minh được tài khoản quản trị hợp lệ.', isError: true }));
    }
    if (o < 0 || o >= own.slotN || !mk2 || !PIN6_RE.test(mk2) || !dnToken || !XU_TOKEN_RE.test(dnToken)) {
      return sendHtml(res, 400, 'Dữ liệu không hợp lệ', renderAdminPage({ statusText: 'Ô nhân vật, mã xác nhận hoặc mã khóa 2 (6 chữ số) không hợp lệ.', isError: true, ownData: own, selectedDnSlot: oStr, selectedHkChoice: hkChoice }));
    }
    const ownSlot = own.chars.find((c) => c.o === o);
    if (!ownSlot) {
      return sendHtml(res, 404, 'Không tìm thấy nhân vật', renderAdminPage({ statusText: 'Ô nhân vật được chọn không tồn tại trên tài khoản quản trị của bạn.', isError: true, ownData: own, selectedHkChoice: hkChoice }));
    }
    const isDnSetChoice = hkChoice === DN_SET_CHOICE;
    const bundleChoice = HK_BUNDLE_BY_CHOICE.get(hkChoice) || null;
    if (!isDnSetChoice && !bundleChoice && !HK_KEY_RE.test(hkChoice)) {
      return sendHtml(res, 400, 'Dữ liệu không hợp lệ', renderAdminPage({ statusText: 'Lựa chọn trang bị Hoàng Kim không hợp lệ.', isError: true, ownData: own, selectedDnSlot: String(o), selectedHkChoice: hkChoice }));
    }
    if (!peekXuToken(dnToken, { sessionHash, ten: dnKey, o: DN_SLOT_SENTINEL })) {
      return sendHtml(res, 409, 'Phiên thao tác đã hết hạn', renderAdminPage({ statusText: 'Mã xác nhận cấp trang bị Hoàng Kim đã hết hạn, không khớp phiên quản trị hoặc đã được sử dụng. Vui lòng thử lại.', isError: true, ownData: own, selectedDnSlot: String(o), selectedHkChoice: hkChoice }));
    }
    let hkData = null;
    try {
      hkData = typeof loadHoangKim === 'function' ? loadHoangKim() : null;
    } catch {
      hkData = null;
    }
    let mon = null;
    let selectedItem = null;
    if (isDnSetChoice) {
      mon = buildDinhNghiepMon(hkData);
      if (!mon) {
        return sendHtml(res, 500, 'Thiếu dữ liệu trang bị', renderAdminPage({ statusText: 'Không thể nạp đủ 6 món bộ Định Nghiệp từ danh mục Hoàng Kim.', isError: true, ownData: own, selectedDnSlot: String(o), selectedHkChoice: hkChoice }));
      }
    } else if (bundleChoice) {
      const bundleRes = buildBundleHoangKimMon(hkData, bundleChoice);
      if (bundleRes.unavailable) {
        return sendHtml(res, 500, 'Thiếu dữ liệu trang bị', renderAdminPage({ statusText: 'Không thể nạp danh mục Hoàng Kim từ máy chủ.', isError: true, ownData: own, selectedDnSlot: String(o), selectedHkChoice: hkChoice }));
      }
      if (bundleRes.missing) {
        return sendHtml(res, 500, 'Thiếu dữ liệu trang bị', renderAdminPage({ statusText: `Không thể nạp đủ ${bundleChoice.ks.length} món ${bundleChoice.label} từ danh mục Hoàng Kim (thiếu: ${bundleRes.missing.join(', ')}).`, isError: true, ownData: own, selectedDnSlot: String(o), selectedHkChoice: hkChoice }));
      }
      mon = bundleRes.mon;
    } else {
      const single = buildSingleHoangKimMon(hkData, hkChoice);
      if (single.unavailable) {
        return sendHtml(res, 500, 'Thiếu dữ liệu trang bị', renderAdminPage({ statusText: 'Không thể nạp danh mục Hoàng Kim từ máy chủ.', isError: true, ownData: own, selectedDnSlot: String(o), selectedHkChoice: hkChoice }));
      }
      if (single.error) {
        return sendHtml(res, 400, 'Trang bị không hợp lệ', renderAdminPage({ statusText: single.error, isError: true, ownData: own, selectedDnSlot: String(o), selectedHkChoice: hkChoice }));
      }
      mon = single.mon;
      selectedItem = single.item;
    }
    const trang = crypto.randomBytes(18).toString('base64url');
    const ip = (req.socket && req.socket.remoteAddress) || '';
    const qtBody = { ten: admin.ten, o, mon };
    const failTitle = isDnSetChoice
      ? 'Không thể cấp bộ Định Nghiệp'
      : (bundleChoice ? `Không thể cấp ${bundleChoice.label}` : 'Không thể cấp trang bị Hoàng Kim');
    try {
      BM.lam(admin, { viec: 'mo', mk: mk2 }, { trang, ip });
      const chanErr = BM.chan(admin, trang, '/api/quan-tri/qua', 'POST', qtBody);
      if (chanErr) {
        return renderBlockedChan(res, chanErr, renderAdminPage, { ownData: own, selectedDnSlot: String(o), selectedHkChoice: hkChoice });
      }
      if (!consumeXuToken(dnToken, { sessionHash, ten: dnKey, o: DN_SLOT_SENTINEL })) {
        return sendHtml(res, 409, 'Phiên thao tác đã hết hạn', renderAdminPage({ statusText: 'Mã xác nhận cấp trang bị Hoàng Kim đã hết hạn hoặc đã được sử dụng. Vui lòng thử lại.', isError: true, ownData: own, selectedDnSlot: String(o), selectedHkChoice: hkChoice }));
      }
      const result = QT.lam('qua', admin, qtBody, {});
      const fallbackOkMsg = isDnSetChoice
        ? `Đã cấp bộ Định Nghiệp (6 món) cho ${ownSlot.name} (Ô ${o + 1}).`
        : (bundleChoice
          ? `Đã cấp ${bundleChoice.label} cho ${ownSlot.name} (Ô ${o + 1}).`
          : `Đã cấp ${selectedItem.name} (${selectedItem.k}) cho ${ownSlot.name} (Ô ${o + 1}).`);
      let okMsg = result && typeof result.msg === 'string' && result.msg.trim()
        ? result.msg.trim()
        : fallbackOkMsg;
      const okLabelHint = isDnSetChoice ? 'Định Nghiệp' : (bundleChoice ? bundleChoice.label : selectedItem.name);
      if (Array.isArray(result && result.ds) && result.ds.length > 0 && !okMsg.includes(okLabelHint)) {
        okMsg = `${okMsg} (${result.ds.join(', ')})`;
      }
      return sendHtml(
        res,
        200,
        isDnSetChoice ? 'Cấp bộ Định Nghiệp thành công' : (bundleChoice ? `Cấp ${bundleChoice.label} thành công` : 'Cấp trang bị Hoàng Kim thành công'),
        renderAdminPage({ statusText: okMsg, isError: false, selectedDnSlot: String(o), selectedHkChoice: hkChoice })
      );
    } catch (err) {
      return sendActionError(res, failTitle, err, renderAdminPage, { ownData: own, selectedDnSlot: String(o), selectedHkChoice: hkChoice }, mk2);
    } finally {
      try { BM.khoaTrang(admin.ten, trang); } catch {}
    }
  }

  if (action !== 'tim' && action !== 'cap' && action !== 'xu' && action !== 'tien' && action !== 'kn') {
    return sendHtml(res, 400, 'Dữ liệu không hợp lệ', renderAdminPage({ statusText: 'Hành động không hợp lệ.', isError: true }));
  }
  const expectedKeys = action === 'kn' ? ['action', 'ten', 'o', 'diem', 'tenNv', 'mk2', 'knToken'] : action === 'tim'
    ? ['action', 'ten']
    : (action === 'cap'
      ? ['action', 'ten', 'o', 'lv', 'tenNv', 'lvHienTai', 'mk2']
      : (action === 'tien' ? ['action', 'ten', 'o', 'van', 'tenNv', 'goldHienTai', 'mk2', 'tienToken'] : ['action', 'ten', 'o', 'xu', 'tenNv', 'xuHienTai', 'mk2', 'xuToken']));
  const keyErr = checkFormKeys(params, expectedKeys);
  if (keyErr) return sendHtml(res, 400, 'Dữ liệu không hợp lệ', renderAdminPage({ statusText: keyErr, isError: true }));
  const ten = params.get('ten') ?? '';
  if (!USERNAME_RE.test(ten)) {
    return sendHtml(res, 400, 'Dữ liệu không hợp lệ', renderAdminPage({ statusText: 'Tên tài khoản không hợp lệ.', isError: true, lookupTen: ten }));
  }
  if (action === 'tim') {
    const target = readTargetChars(D, ten, { validateGold: activeMuc === 'tien' });
    if (target.error) return sendHtml(res, target.code, 'Không thể tra cứu', renderAdminPage({ statusText: target.error, isError: true, lookupTen: ten }));
    return sendHtml(res, 200, 'Quản trị tài khoản Võ Lâm', renderAdminPage({
      lookupTen: ten,
      chars: target.chars,
      statusText: target.chars.length ? '' : 'Tài khoản chưa có nhân vật.',
      isError: !target.chars.length,
    }));
  }
  const getRetryChars = () => {
    const t = readTargetChars(D, ten, { validateGold: activeMuc === 'tien' });
    return t.error ? null : t.chars;
  };
  if (!expectedKeys.every((k) => params.has(k))) {
    return sendHtml(res, 400, 'Dữ liệu không hợp lệ', renderAdminPage({ statusText: 'Thiếu trường bắt buộc.', isError: true, lookupTen: ten, chars: getRetryChars() }));
  }
  const oStr = params.get('o');
  const tenNv = params.get('tenNv');
  const mk2 = params.get('mk2');
  const o = INT_RE.test(oStr) ? Number(oStr) : -1;

  if (action === 'cap') {
    const lvStr = params.get('lv');
    const lvCurStr = params.get('lvHienTai');
    const lv = INT_RE.test(lvStr) ? Number(lvStr) : -1;
    const lvHienTai = INT_RE.test(lvCurStr) ? Number(lvCurStr) : -1;
    if (o < 0 || lv < 1 || lv > MAX_LEVEL || lvHienTai < 1 || lvHienTai > MAX_LEVEL || !tenNv || tenNv.length > 64 || CONTROL_CHAR_RE.test(tenNv) || !mk2 || !PIN6_RE.test(mk2)) {
      return sendHtml(res, 400, 'Dữ liệu không hợp lệ', renderAdminPage({ statusText: 'Thông số tăng cấp hoặc mã khóa 2 (6 chữ số) không hợp lệ.', isError: true, lookupTen: ten, chars: getRetryChars() }));
    }
    const target = readTargetChars(D, ten);
    if (target.error) return sendHtml(res, target.code, 'Không thể tăng cấp', renderAdminPage({ statusText: target.error, isError: true, lookupTen: ten }));
    if (o >= target.slotN) {
      return sendHtml(res, 400, 'Dữ liệu không hợp lệ', renderAdminPage({ statusText: 'Ô nhân vật không hợp lệ.', isError: true, lookupTen: ten, chars: target.chars }));
    }
    const slot = target.chars.find((c) => c.o === o);
    if (!slot || slot.name !== tenNv || slot.lvl !== lvHienTai) {
      return sendHtml(res, 409, 'Dữ liệu đã thay đổi', renderAdminPage({ statusText: 'Thông tin nhân vật đã thay đổi, vui lòng tra cứu lại.', isError: true, lookupTen: ten, chars: target.chars }));
    }
    if (lv <= slot.lvl || lv > MAX_LEVEL) {
      return sendHtml(res, 400, 'Dữ liệu không hợp lệ', renderAdminPage({ statusText: 'Cấp mới phải lớn hơn cấp hiện tại và không vượt quá 200.', isError: true, lookupTen: ten, chars: target.chars }));
    }
    const trang = crypto.randomBytes(18).toString('base64url');
    const ip = (req.socket && req.socket.remoteAddress) || '';
    const qtBody = { viec: 'cap', ten, o, lv };
    try {
      BM.lam(admin, { viec: 'mo', mk: mk2 }, { trang, ip });
      const chanErr = BM.chan(admin, trang, '/api/quan-tri/xu-ly', 'POST', qtBody);
      if (chanErr) {
        return renderBlockedChan(res, chanErr, renderAdminPage, { lookupTen: ten, chars: target.chars });
      }
      const result = QT.lam('xu-ly', admin, qtBody, {});
      const okMsg = result && typeof result.msg === 'string' && result.msg.trim() ? result.msg.trim() : 'Cập nhật cấp nhân vật thành công.';
      const refreshed = readTargetChars(D, ten);
      return sendHtml(res, 200, 'Tăng cấp thành công', renderAdminPage({ statusText: okMsg, isError: false, lookupTen: ten, chars: refreshed.error ? null : refreshed.chars }));
    } catch (err) {
      return sendActionError(res, 'Không thể tăng cấp', err, renderAdminPage, { lookupTen: ten, chars: target.chars }, mk2);
    } finally {
      try { BM.khoaTrang(admin.ten, trang); } catch {}
    }
  }

  if (action === 'kn') {
    const raw = params.get('diem'), token = params.get('knToken');
    const target = readTargetChars(D, ten);
    if (target.error) return sendHtml(res, target.code, 'Không thể tặng điểm', renderAdminPage({ statusText: target.error, isError: true, lookupTen: ten }));
    const state = { lookupTen: ten, chars: target.chars };
    const fail = (code, statusText) => sendHtml(res, code, 'Không thể tặng điểm', renderAdminPage({ ...state, statusText, isError: true }));
    if (!/^(?:[1-9][0-9]{0,2}|1000)$/.test(raw) || !PIN6_RE.test(mk2) || !XU_TOKEN_RE.test(token) || !Number.isSafeInteger(o) || o < 0 || o >= target.slotN) return fail(400, 'Số điểm, ô nhân vật, mã xác nhận hoặc mã khóa 2 không hợp lệ.');
    const slot = target.chars.find((c) => c.o === o);
    if (!slot || slot.name !== tenNv) return fail(409, 'Nhân vật đã thay đổi, vui lòng tải lại.');
    const binding = { sessionHash, ten, o, purpose: 'kn', identity: knIdentity(slot) };
    if (!peekXuToken(token, binding)) return fail(409, 'Dữ liệu đã thay đổi hoặc mã xác nhận đã hết hạn.');
    const trang = crypto.randomBytes(18).toString('base64url'), ip = req.socket?.remoteAddress || '';
    const body = { ten, o, viec: 'tang-kn', diem: Number(raw), tenNv, created: String(slot.created ?? ''), cu: slot.knTang };
    try {
      BM.lam(admin, { viec: 'mo', mk: mk2 }, { trang, ip });
      const blocked = BM.chan(admin, trang, '/api/quan-tri/xu-ly', 'POST', body);
      if (blocked) return renderBlockedChan(res, blocked, renderAdminPage, state);
      if (!consumeXuToken(token, binding)) return fail(409, 'Mã xác nhận đã hết hạn hoặc đã được sử dụng.');
      const result = QT.lam('xu-ly', admin, body, {});
      return sendHtml(res, 200, VIEW_TITLES.kn, renderAdminPage({ lookupTen: ten, chars: getRetryChars(), statusText: result.msg, isError: false }));
    } catch (err) { return sendActionError(res, 'Không thể tặng điểm', err, renderAdminPage, state, mk2); }
    finally { try { BM.khoaTrang(admin.ten, trang); } catch {} }
  }

  if (action === 'tien') {
    const vanStr = params.get('van'), goldStr = params.get('goldHienTai'), token = params.get('tienToken');
    const van = INT_RE.test(vanStr) ? Number(vanStr) : -1;
    const gold = INT_RE.test(goldStr) ? Number(goldStr) : -1;
    if (o < 0 || !Number.isSafeInteger(van) || van < 1 || van > MAX_TIEN_VAN || !Number.isSafeInteger(gold) || gold < 0 || gold > MAX_CARRIED_GOLD || !tenNv || tenNv.length > 64 || CONTROL_CHAR_RE.test(tenNv) || !mk2 || !PIN6_RE.test(mk2) || !token || !XU_TOKEN_RE.test(token)) {
      return sendHtml(res, 400, 'Dữ liệu không hợp lệ', renderAdminPage({ statusText: 'Thông số Cộng tiền vạn hoặc mã khóa 2 không hợp lệ.', isError: true, lookupTen: ten, chars: getRetryChars() }));
    }
    const target = readTargetChars(D, ten, { validateGold: true });
    if (target.error) return sendHtml(res, target.code, 'Không thể cộng tiền', renderAdminPage({ statusText: target.error, isError: true, lookupTen: ten }));
    if (o >= target.slotN) return sendHtml(res, 400, 'Dữ liệu không hợp lệ', renderAdminPage({ statusText: 'Ô nhân vật không hợp lệ.', isError: true, lookupTen: ten, chars: target.chars }));
    const slot = target.chars.find((c) => c.o === o);
    if (!slot || slot.name !== tenNv || slot.gold !== gold) return sendHtml(res, 409, 'Dữ liệu đã thay đổi', renderAdminPage({ statusText: 'Thông tin nhân vật hoặc tiền mang theo đã thay đổi, vui lòng tra cứu lại.', isError: true, lookupTen: ten, chars: target.chars }));
    if (gold + van * 10000 > MAX_CARRIED_GOLD) return sendHtml(res, 400, 'Vượt giới hạn tiền mang theo', renderAdminPage({ statusText: 'Tiền mang theo sau khi cộng vượt giới hạn 2.000.000.000 lượng.', isError: true, lookupTen: ten, chars: target.chars }));
    if (!peekXuToken(token, { sessionHash, ten, o, purpose: 'tien' })) return sendHtml(res, 409, 'Phiên thao tác đã hết hạn', renderAdminPage({ statusText: 'Mã xác nhận Cộng tiền vạn hết hạn, không khớp phiên hoặc đã sử dụng.', isError: true, lookupTen: ten, chars: target.chars }));
    const trang = crypto.randomBytes(18).toString('base64url'), ip = (req.socket && req.socket.remoteAddress) || '', qtBody = { ten, o, tien: van * 10000 };
    try {
      BM.lam(admin, { viec: 'mo', mk: mk2 }, { trang, ip });
      const chanErr = BM.chan(admin, trang, '/api/quan-tri/qua', 'POST', qtBody);
      if (chanErr) return renderBlockedChan(res, chanErr, renderAdminPage, { lookupTen: ten, chars: target.chars });
      if (!consumeXuToken(token, { sessionHash, ten, o, purpose: 'tien' })) return sendHtml(res, 409, 'Phiên thao tác đã hết hạn', renderAdminPage({ statusText: 'Mã xác nhận đã hết hạn hoặc đã được sử dụng.', isError: true, lookupTen: ten, chars: target.chars }));
      const result = QT.lam('qua', admin, qtBody, {});
      const okMsg = result && typeof result.msg === 'string' && result.msg.trim() ? result.msg.trim() : `Đã cộng ${formatViInt(van)} vạn (${formatViInt(van * 10000)} lượng) cho ${slot.name}.`;
      const refreshed = readTargetChars(D, ten, { validateGold: true });
      return sendHtml(res, 200, 'Cộng tiền thành công', renderAdminPage({ statusText: `Đã cộng ${formatViInt(van)} vạn (${formatViInt(van * 10000)} lượng). ${okMsg}`, isError: false, lookupTen: ten, chars: refreshed.error ? null : refreshed.chars }));
    } catch (err) { return sendActionError(res, 'Không thể cộng tiền', err, renderAdminPage, { lookupTen: ten, chars: target.chars }, mk2); }
    finally { try { BM.khoaTrang(admin.ten, trang); } catch {} }
  }

  const xuStr = params.get('xu');
  const xuCurStr = params.get('xuHienTai');
  const xuToken = params.get('xuToken');
  const xu = INT_RE.test(xuStr) ? Number(xuStr) : -1;
  const xuHienTai = INT_RE.test(xuCurStr) ? Number(xuCurStr) : -1;
  if (
    o < 0 ||
    !Number.isInteger(xu) || xu < 1 || xu > MAX_XU_GRANT ||
    !Number.isInteger(xuHienTai) || xuHienTai < 0 || xuHienTai > MAX_XU_BALANCE ||
    !tenNv || tenNv.length > 64 || CONTROL_CHAR_RE.test(tenNv) ||
    !mk2 || !PIN6_RE.test(mk2) ||
    !xuToken || !XU_TOKEN_RE.test(xuToken)
  ) {
    return sendHtml(res, 400, 'Dữ liệu không hợp lệ', renderAdminPage({ statusText: 'Thông số Cộng Xu, mã xác nhận hoặc mã khóa 2 (6 chữ số) không hợp lệ.', isError: true, lookupTen: ten, chars: getRetryChars() }));
  }
  const target = readTargetChars(D, ten);
  if (target.error) return sendHtml(res, target.code, 'Không thể cộng Xu', renderAdminPage({ statusText: target.error, isError: true, lookupTen: ten }));
  if (o >= target.slotN) {
    return sendHtml(res, 400, 'Dữ liệu không hợp lệ', renderAdminPage({ statusText: 'Ô nhân vật không hợp lệ.', isError: true, lookupTen: ten, chars: target.chars }));
  }
  const slot = target.chars.find((c) => c.o === o);
  if (!slot || slot.name !== tenNv || slot.xu !== xuHienTai) {
    return sendHtml(res, 409, 'Dữ liệu đã thay đổi', renderAdminPage({ statusText: 'Thông tin nhân vật hoặc số Xu đã thay đổi, vui lòng tra cứu lại.', isError: true, lookupTen: ten, chars: target.chars }));
  }
  if (slot.xu + xu > MAX_XU_BALANCE) {
    return sendHtml(res, 400, 'Vượt quá giới hạn Xu', renderAdminPage({ statusText: 'Số Xu sau khi cộng vượt quá giới hạn tối đa 2.147.483.647.', isError: true, lookupTen: ten, chars: target.chars }));
  }
  if (!peekXuToken(xuToken, { sessionHash, ten, o })) {
    return sendHtml(res, 409, 'Phiên thao tác đã hết hạn', renderAdminPage({ statusText: 'Mã xác nhận Cộng Xu đã hết hạn, không khớp phiên quản trị hoặc đã được sử dụng. Vui lòng thử lại.', isError: true, lookupTen: ten, chars: target.chars }));
  }
  const trang = crypto.randomBytes(18).toString('base64url');
  const ip = (req.socket && req.socket.remoteAddress) || '';
  const qtBody = { ten, o, xu };
  try {
    BM.lam(admin, { viec: 'mo', mk: mk2 }, { trang, ip });
    const chanErr = BM.chan(admin, trang, '/api/quan-tri/qua', 'POST', qtBody);
    if (chanErr) {
      return renderBlockedChan(res, chanErr, renderAdminPage, { lookupTen: ten, chars: target.chars });
    }
    if (!consumeXuToken(xuToken, { sessionHash, ten, o })) {
      return sendHtml(res, 409, 'Phiên thao tác đã hết hạn', renderAdminPage({ statusText: 'Mã xác nhận Cộng Xu đã hết hạn hoặc đã được sử dụng. Vui lòng thử lại.', isError: true, lookupTen: ten, chars: target.chars }));
    }
    const result = QT.lam('qua', admin, qtBody, {});
    let okMsg = result && typeof result.msg === 'string' && result.msg.trim()
      ? result.msg.trim()
      : `Đã cộng ${formatViInt(xu)} Xu cho ${slot.name}.`;
    if (Array.isArray(result && result.ds) && result.ds.length > 0 && !okMsg.includes('Xu')) {
      okMsg = `${okMsg} (${result.ds.join(', ')})`;
    }
    const refreshed = readTargetChars(D, ten);
    return sendHtml(res, 200, 'Cộng Xu thành công', renderAdminPage({ statusText: okMsg, isError: false, lookupTen: ten, chars: refreshed.error ? null : refreshed.chars }));
  } catch (err) {
    return sendActionError(res, 'Không thể cộng Xu', err, renderAdminPage, { lookupTen: ten, chars: target.chars }, mk2);
  } finally {
    try { BM.khoaTrang(admin.ten, trang); } catch {}
  }
}

function createHandler(deps) {
  const hasExplicitConfig = Boolean(deps && (Object.hasOwn(deps, 'allowedEmail') || Object.hasOwn(deps, 'allowedOrigin')));
  const explicitConfig = hasExplicitConfig
    ? { allowedEmail: deps.allowedEmail, allowedOrigin: deps.allowedOrigin }
    : undefined;
  let cachedDeps = null;
  const xuTokens = new Map();
  let setupCode, popupStore;

  async function standaloneGate(req, res, D, gameAdmin) {
    const host = req.headers.host;
    const localOrigin = typeof host === 'string' && /^(localhost|127\.0\.0\.1|\[::1\])(?::[1-9]\d{0,4})?$/.test(host)
      && Number(host.match(/:(\d+)$/)?.[1] || 80) <= 65535 ? new URL(`http://${host}`).origin : null;
    if (!localOrigin || Object.keys(req.headers).some((key) => key === 'forwarded' || key.startsWith('x-forwarded-'))) {
      sendHtml(res, 403, 'Truy cập bị từ chối', '<p>Portal standalone chỉ dùng qua localhost.</p>');
      return null;
    }
    if (gameAdmin) return { allowedOrigin: localOrigin, actor: gameAdmin };
    const B = require('./may-chu/admin-bootstrap.cjs');
    if (!B.canBootstrap(D)) {
      sendHtml(res, 403, 'Cần đăng nhập quản trị', '<p><a href="/">Đăng nhập game</a> bằng tài khoản quản trị rồi mở lại portal.</p>');
      return null;
    }
    const render = ({ statusText } = {}) => `${statusText ? `<p>${escapeHtml(statusText)}</p>` : ''}<h1>Tạo quản trị viên đầu tiên</h1><p>Lấy mã thiết lập một lần trong log máy chủ.</p><form method="post" action="${ROUTE_PATH}"><label>Tài khoản <input name="ten" autocomplete="username" required pattern="[a-z0-9_]{3,20}"></label><label>Mật khẩu <input type="password" name="mk" autocomplete="new-password" required minlength="12" maxlength="128"></label><label>Mã thiết lập <input name="code" type="password" required autocomplete="off"></label><button>Tạo quản trị viên</button></form>`;
    if (req.method === 'GET') {
      if (!setupCode) {
        setupCode = crypto.randomBytes(32).toString('base64url');
        console.log(`Mã thiết lập quản trị Võ Lâm (dùng một lần): ${setupCode}`);
      }
      sendHtml(res, 200, 'Thiết lập quản trị', render());
      return null;
    }
    const params = await parsePostParams(req, res, render, localOrigin);
    if (!params) return null;
    if (!setupCode || !constantTimeEqual(params.get('code'), setupCode) || params.size !== 3 || !params.has('ten') || !params.has('mk')) {
      sendHtml(res, 403, 'Thiết lập bị từ chối', render({ statusText: 'Mã hoặc biểu mẫu không hợp lệ.' }));
      return null;
    }
    try {
      B.bootstrap(D, params.get('ten'), params.get('mk'));
      setupCode = undefined;
      res.writeHead(303, { Location: ROUTE_PATH, 'Cache-Control': 'no-store' });
      res.end();
    } catch (err) {
      sendHtml(res, err.status || 500, 'Không thể thiết lập', render({ statusText: 'Tài khoản cần 3–20 ký tự hợp lệ, mật khẩu 12–128 ký tự và dữ liệu phải còn trống.' }));
    }
    return null;
  }

  function pruneExpiredXuTokens(now) {
    for (const [k, v] of xuTokens) {
      if (v.expiresAt <= now) xuTokens.delete(k);
    }
  }

  function issueXuTokenFor(sessionHash, ten, o, purpose = 'xu', identity = '') {
    const now = getDeps().now();
    pruneExpiredXuTokens(now);
    while (xuTokens.size >= MAX_XU_TOKENS) {
      const oldest = xuTokens.keys().next().value;
      if (oldest === undefined) break;
      xuTokens.delete(oldest);
    }
    const token = crypto.randomBytes(18).toString('base64url');
    xuTokens.set(token, { sessionHash, ten, o, purpose, identity, expiresAt: now + XU_TOKEN_TTL_MS });
    return token;
  }

  function peekXuToken(token, { sessionHash, ten, o, purpose = 'xu', identity = '' }) {
    const entry = xuTokens.get(token);
    if (!entry) return false;
    if (entry.expiresAt <= getDeps().now()) {
      xuTokens.delete(token);
      return false;
    }
    return entry.sessionHash === sessionHash && entry.ten === ten && entry.o === o && entry.purpose === purpose && entry.identity === identity;
  }

  function consumeXuToken(token, context) {
    if (!peekXuToken(token, context)) return false;
    xuTokens.delete(token);
    return true;
  }

  function getDeps() {
    if (!cachedDeps) {
      cachedDeps = deps
        ? {
            D: deps.D,
            QT: deps.QT,
            API: deps.API,
            BM: deps.BM,
            loadHoangKim: typeof deps.loadHoangKim === 'function'
              ? deps.loadHoangKim
              : () => require('./src/game/hoang-kim.json'),
            loadItemData: deps.loadItemData,
            secretPath: deps.secretPath || DEFAULT_SECRET_PATH,
            now: typeof deps.now === 'function' ? deps.now : () => Date.now(),
            monTin: deps.monTin,
          }
        : {
            D: require('./may-chu/du-lieu'),
            QT: require('./may-chu/quan-tri'),
            API: require('./may-chu/api'),
            BM: require('./may-chu/bao-mat'),
            loadHoangKim: () => require('./src/game/hoang-kim.json'),
            loadItemData: () => { const regular = require('./assets/data/do-goc.json'); const hk = require('./src/game/hoang-kim.json'); return { byKey: { ...(regular.items || {}), ...(hk.base || {}) }, serDmg: require('./assets/data/attr.json').serDmg || {}, magic: loadTipMagic() }; },
            secretPath: DEFAULT_SECRET_PATH,
            now: () => Date.now(),
            monTin: require('./may-chu/do').monTin,
          };
    }
    return cachedDeps;
  }

  return async function handler(req, res) {
    const pathname = typeof req.url === 'string' ? req.url.split('?')[0] : '';
    if (pathname !== ROUTE_PATH) {
      return sendHtml(res, 404, 'Không tìm thấy', '<h1>404 - Không tìm thấy trang</h1>');
    }

    const standalone = !deps && process.env.VL_ADMIN_MODE === 'standalone';
    const kong = !deps && process.env.VL_ADMIN_MODE === 'kong';
    let adminConfig = standalone ? null : parseAdminConfig(explicitConfig, kong);
    if (!standalone && !adminConfig) {
      return sendHtml(res, 403, 'Truy cập bị từ chối', '<h1>403 - Truy cập bị từ chối</h1>');
    }

    const queryMuc = parseActiveMuc(req.url);

    if (req.method !== 'GET' && req.method !== 'POST') {
      return sendHtml(
        res,
        405,
        'Phương thức không được phép',
        '<h1>405 - Chỉ hỗ trợ GET và POST</h1>',
        { Allow: 'GET, POST' }
      );
    }

    const { D, QT, API, BM, loadHoangKim, loadItemData, secretPath, monTin } = getDeps();

    let actor;
    if (standalone) {
      adminConfig = await standaloneGate(req, res, D, getGameAdmin(API, req));
      if (!adminConfig) return;
      actor = adminConfig.actor;
    } else {
      const expectedSecret = readExpectedSecret(secretPath);
      const providedSecret = req.headers['x-volam-admin-proxy'];
      if (!expectedSecret || !constantTimeEqual(providedSecret, expectedSecret)) {
        return sendHtml(res, 403, 'Truy cập bị từ chối', '<h1>403 - Truy cập bị từ chối</h1>');
      }
      if (kong) {
        actor = getGameAdmin(API, req);
        if (!actor) return sendHtml(res, 403, 'Cần đăng nhập quản trị', '<p><a href="/">Đăng nhập game</a> bằng tài khoản quản trị rồi mở lại portal.</p>');
      } else {
        const verifiedEmail = parseVerifiedUserInfo(req.headers['x-userinfo'], adminConfig.allowedEmail);
        if (!verifiedEmail) {
          return sendHtml(res, 403, 'Truy cập bị từ chối', '<h1>403 - Danh tính chưa được xác thực hợp lệ</h1>');
        }
        actor = { ten: verifiedEmail };
      }
    }

    if (queryMuc === 'phi-phong' || queryMuc === 'cap-canh') {
      const wings = queryMuc === 'cap-canh';
      const purpose = wings ? 'cap-canh' : 'phi-phong';
      const admin = getGameAdmin(API, req);
      if (!admin) return sendHtml(res, 403, VIEW_TITLES[queryMuc], '<p>Cần đăng nhập quản trị.</p>');
      const accounts = getOrdinaryAccountNames(D);
      const sessionHash = getAdminSessionHash(admin, req);
      const render = (state = {}) => renderFormPage({ activeMuc: queryMuc, playerPanel: renderPhiPhongPanel({ accounts, mode: purpose, ...state }) });
      if (req.method === 'GET') {
        const query = new URLSearchParams(req.url.split('?')[1] || '');
        const ten = query.get('ten') || '';
        if (!ten) return sendHtml(res, 200, VIEW_TITLES[queryMuc], render(), PLAYER_HEADERS);
        if (!USERNAME_RE.test(ten) || !accounts.includes(ten)) return sendHtml(res, 400, VIEW_TITLES[queryMuc], render({ statusText: 'Tài khoản không hợp lệ.' }), PLAYER_HEADERS);
        const target = readTargetChars(D, ten);
        if (target.error) return sendHtml(res, target.code, VIEW_TITLES[queryMuc], render({ ten, statusText: target.error }), PLAYER_HEADERS);
        const choices = target.chars.map((c) => `<option value="${c.o}">${escapeHtml(`Ô ${c.o + 1}: ${c.name}`)}</option>`).join('');
        const rawSlot = query.get('slot');
        if (!rawSlot) return sendHtml(res, 200, VIEW_TITLES[queryMuc], render({ ten, slotOptions: choices }), PLAYER_HEADERS);
        if (!/^(0|[1-9][0-9]*)$/.test(rawSlot) || !Number.isSafeInteger(Number(rawSlot))) return sendHtml(res, 400, VIEW_TITLES[queryMuc], render({ ten, statusText: 'Ô nhân vật không hợp lệ.' }), PLAYER_HEADERS);
        const slot = target.chars.find((c) => c.o === Number(rawSlot));
        if (!slot) return sendHtml(res, 400, VIEW_TITLES[queryMuc], render({ ten, statusText: 'Ô nhân vật không hợp lệ.' }), PLAYER_HEADERS);
        const created = slot.created;
        const token = issueXuTokenFor(sessionHash, ten, slot.o, purpose, `${slot.name}\0${created == null ? '' : String(created)}`);
        return sendHtml(res, 200, VIEW_TITLES[queryMuc], render({ ten, slot: { ...slot, created }, token }), PLAYER_HEADERS);
      }
      const params = await parsePostParams(req, res, render, adminConfig.allowedOrigin);
      if (!params) return;
      const action = params.get('action');
      const ten = params.get('ten') || '';
      if (action === 'tim') {
        if (checkFormKeys(params, ['action', 'ten']) || !USERNAME_RE.test(ten) || !accounts.includes(ten)) return sendHtml(res, 400, VIEW_TITLES[queryMuc], render({ statusText: 'Tài khoản không hợp lệ.' }), PLAYER_HEADERS);
        res.writeHead(303, { Location: `${ROUTE_PATH}?muc=${purpose}&ten=${encodeURIComponent(ten)}`, 'Cache-Control': 'no-store' });
        return res.end();
      }
      if (action !== 'cap' || params.size !== 6 || checkFormKeys(params, ['action', 'ten', 'o', 'token', 'model', 'mk2']) || !USERNAME_RE.test(ten) || !accounts.includes(ten)) return sendHtml(res, 400, VIEW_TITLES[queryMuc], render({ ten, statusText: `Dữ liệu cấp ${wings ? 'cánh' : 'Phi Phong'} không hợp lệ.` }), PLAYER_HEADERS);
      const oRaw = params.get('o');
      const o = /^(0|[1-9][0-9]*)$/.test(oRaw || '') ? Number(oRaw) : -1;
      const model = params.get('model');
      const mk2 = params.get('mk2');
      const token = params.get('token');
      const wingItem = wings && MU_WING_ITEMS_BY_KEY.get(model);
      const phiPhongItem = !wings && PHI_PHONG_ITEMS_BY_KEY.get(model);
      const cosmeticKey = /^(?:0[1-9]|1[01])$/.test(model || '') && (model === '01' ? 'ms:15' : `cape:${model}`);
      const capeKey = cosmeticKey || (phiPhongItem?.enabled === true && phiPhongItem.k);
      if (!Number.isSafeInteger(o) || (wings ? !wingItem : !capeKey) || !PIN6_RE.test(mk2 || '') || !token || !XU_TOKEN_RE.test(token)) return sendHtml(res, 400, VIEW_TITLES[queryMuc], render({ ten, statusText: 'Ô, mẫu hoặc mã khóa 2 không hợp lệ.' }), PLAYER_HEADERS);
      const target = readTargetChars(D, ten);
      if (target.error) return sendHtml(res, target.code, VIEW_TITLES[queryMuc], render({ ten, statusText: target.error }), PLAYER_HEADERS);
      const slot = target.chars.find((c) => c.o === o);
      const created = slot && slot.created;
      const identity = slot ? `${slot.name}\0${created == null ? '' : String(created)}` : '';
      const tokenContext = { sessionHash, ten, o, purpose, identity };
      if (!slot || !peekXuToken(token, tokenContext)) return sendHtml(res, 409, VIEW_TITLES[queryMuc], render({ ten, statusText: 'Nhân vật đã thay đổi hoặc phiên cấp đã hết hạn. Hãy tra cứu lại.' }), PLAYER_HEADERS);
      const trang = crypto.randomBytes(18).toString('base64url');
      const ip = (req.socket && req.socket.remoteAddress) || '';
      const qtBody = { ten, o, mon: [{ k: wings ? wingItem.k : capeKey, n: 1 }] };
      try {
        BM.lam(admin, { viec: 'mo', mk: mk2 }, { trang, ip });
        const chanErr = BM.chan(admin, trang, '/api/quan-tri/qua', 'POST', qtBody);
        if (chanErr) return renderBlockedChan(res, chanErr, render, { ten });
        if (!consumeXuToken(token, tokenContext)) return sendHtml(res, 409, VIEW_TITLES[queryMuc], render({ ten, statusText: 'Phiên cấp đã hết hạn hoặc đã được dùng.' }), PLAYER_HEADERS);
        QT.lam('qua', admin, qtBody, {});
        const msg = `Đã cấp ${wings ? wingItem.n : phiPhongItem?.n || `Phi Phong ${model}`} cho ${slot.name} vào túi đồ.`;
        return sendHtml(res, 200, VIEW_TITLES[queryMuc], render({ ten, statusText: msg }), PLAYER_HEADERS);
      } catch (err) {
        return sendActionError(res, 'Không thể cấp Phi Phong', err, render, { ten }, mk2);
      } finally {
        try { BM.khoaTrang(admin.ten, trang); } catch {}
      }
    }

    if (queryMuc === 'thong-bao') {
      if (!getGameAdmin(API, req)) return sendHtml(res, 403, VIEW_TITLES[queryMuc], '<p>Cần đăng nhập quản trị.</p>');
      const render = (extra, popupPanel) => renderFormPage({ ...extra, activeMuc: queryMuc, popupPanel });
      const send = (code, state, panel) => sendHtml(res, code, VIEW_TITLES[queryMuc], render(state, panel), PLAYER_HEADERS);
      const params = req.method === 'POST' ? await parsePostParams(req, res, render, adminConfig.allowedOrigin) : null;
      if (req.method === 'POST' && !params) return;
      let saved;
      try {
        popupStore ??= deps ? POPUP.store(D.ROOT) : POPUP.live();
        saved = popupStore.read();
      } catch {
        return send(503, { isError: true, statusText: 'Không đọc được dữ liệu thông báo.' });
      }
      if (!params) return send(200, {}, renderPopupPanel(saved));
      const action = params.get('action');
      const editor = action === 'preview' || action === 'save';
      const keyError = checkFormKeys(params, editor ? ['action', 'rev', 'title', 'body', 'steps'] : ['action', 'rev']);
      try {
        if (keyError || !params.has('rev') || (!editor && action !== 'on' && action !== 'off')) {
          return send(400, { isError: true, statusText: keyError || 'Thao tác không hợp lệ.' }, renderPopupPanel(saved));
        }
        const draft = editor ? POPUP.content(params.get('title'), params.get('body'), (params.get('steps') || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean)) : null;
        if (action === 'preview') return send(200, {}, renderPopupPanel(saved, draft, true));
        popupStore.update(action, params.get('rev'), draft);
        res.writeHead(303, { Location: POPUP_ROUTE, 'Cache-Control': 'no-store' });
        return res.end();
      } catch (err) {
        return send(err.status || 503, { isError: true, statusText: err.status ? err.message : 'Không lưu được thông báo.' }, renderPopupPanel(saved));
      }
    }

    if (queryMuc === 'nguoi-choi' && req.method === 'POST') return sendHtml(res, 405, 'Phương thức không được phép', '<h1>405 - Chỉ hỗ trợ GET</h1>', { Allow: 'GET' });

    const buildSessionRenderState = (gameAdmin, activeMuc, extra) => {
      const muc = ALLOWED_MUC.has(activeMuc) ? activeMuc : DEFAULT_MUC;
      const needsAccounts = muc === 'cap' || muc === 'xu' || muc === 'tien' || muc === 'kn';
      const needsDn = muc === 'hoang-kim';
      const accountNames = gameAdmin && needsAccounts ? getOrdinaryAccountNames(D) : null;
      const own = gameAdmin && needsDn ? readOwnAdminChars(D, gameAdmin) : null;
      const dnToken = gameAdmin && needsDn && own && own.chars.length > 0
        ? issueXuTokenFor(getAdminSessionHash(gameAdmin, req), `dn:${gameAdmin.ten}`, DN_SLOT_SENTINEL)
        : '';
      const hkOptions = gameAdmin && needsDn && own && own.chars.length > 0
        ? listHoangKimCatalogOptions(loadHoangKim)
        : null;
      return Object.assign({}, extra, {
        activeMuc: muc,
        accountNames,
        adminTen: gameAdmin ? gameAdmin.ten : '',
        ownChars: own ? own.chars : null,
        dnToken,
        hkOptions,
      });
    };

    if (req.method === 'GET') {
      const gameAdmin = getGameAdmin(API, req);
      if (queryMuc === 'nguoi-choi') {
        if (!gameAdmin) return sendHtml(res, 403, VIEW_TITLES[queryMuc], renderFormPage({ activeMuc: queryMuc, playerPanel: '<section class="panel"><p class="empty-note">Cần đăng nhập game bằng tài khoản quản trị hợp lệ.</p></section>' }), PLAYER_HEADERS);
        const accounts = D.dsTk();
        const params = new URLSearchParams(req.url.split('?')[1] || '');
        const selected = params.get('ten') || '';
        const hasSlot = params.has('slot');
        const rawSlot = params.get('slot');
        const pageRaw = params.get('page') || '';
        const pageParsed = /^[1-9][0-9]*$/.test(pageRaw) && Number.isSafeInteger(Number(pageRaw)) ? Number(pageRaw) : 1;
        const slotN = Number.isInteger(D.SLOT_N) && D.SLOT_N > 0 ? D.SLOT_N : 3;
        if (!selected) {
          const rows = [];
          for (const account of Array.isArray(accounts) ? accounts : []) {
            if (!account || account.admin || typeof account.ten !== 'string' || !USERNAME_RE.test(account.ten)) continue;
            let appended = 0;
            for (let slot = 0; slot < slotN; slot += 1) {
              const h = Array.isArray(account.nv) ? account.nv[slot] : null;
              if (h && typeof h.name === 'string' && h.name.trim()) {
                const lvl = h.lvl == null ? 1 : h.lvl;
                rows.push({ ten: account.ten, slot, char: { name: h.name, lvl: Number.isInteger(lvl) && lvl >= 1 ? lvl : 1 } });
                appended += 1;
              }
            }
            if (!appended) rows.push({ ten: account.ten, slot: -1, char: null });
          }
          const collator = new Intl.Collator('vi');
          rows.sort((a, b) => (b.char ? b.char.lvl : -1) - (a.char ? a.char.lvl : -1) || (a.char && b.char ? collator.compare(a.char.name, b.char.name) : a.char ? -1 : b.char ? 1 : 0) || a.ten.localeCompare(b.ten) || a.slot - b.slot);
          const totalPages = Math.max(1, Math.ceil(rows.length / 20));
          const page = Math.min(pageParsed, totalPages);
          return sendHtml(res, 200, VIEW_TITLES[queryMuc], renderFormPage({ activeMuc: queryMuc, playerPanel: renderPlayerManagement({ page, totalPages, rows: rows.slice((page - 1) * 20, page * 20) }) }), PLAYER_HEADERS);
        }
        if (!USERNAME_RE.test(selected) || (hasSlot && (rawSlot === '' || !/^(0|[1-9][0-9]*)$/.test(rawSlot) || !Number.isSafeInteger(Number(rawSlot))))) return sendHtml(res, 400, VIEW_TITLES[queryMuc], renderFormPage({ activeMuc: queryMuc, playerPanel: '<section class="panel"><p class="empty-note">Nhân vật không hợp lệ.</p></section>' }), PLAYER_HEADERS);
        const slot = hasSlot ? Number(rawSlot) : null;
        const accountNames = (Array.isArray(accounts) ? accounts : []).filter((n) => n && !n.admin && typeof n.ten === 'string' && USERNAME_RE.test(n.ten)).map((n) => n.ten);
        if (!accountNames.includes(selected)) return sendHtml(res, 400, VIEW_TITLES[queryMuc], renderFormPage({ activeMuc: queryMuc, playerPanel: '<section class="panel"><p class="empty-note">Tài khoản không hợp lệ.</p></section>' }), PLAYER_HEADERS);
        const tk = D.docTk(selected);
        if (!tk || typeof tk !== 'object' || tk.admin || tk.ten !== selected) return sendHtml(res, 400, VIEW_TITLES[queryMuc], renderFormPage({ activeMuc: queryMuc, playerPanel: '<section class="panel"><p class="empty-note">Tài khoản không hợp lệ.</p></section>' }), PLAYER_HEADERS);
        const accountChars = Array.isArray(tk.nv) ? tk.nv : [];
        const charsToRender = hasSlot ? (slot < slotN && accountChars[slot] ? [accountChars[slot]] : []) : accountChars.slice(0, 10);
        if (hasSlot && (!charsToRender[0] || typeof charsToRender[0] !== 'object' || typeof charsToRender[0].name !== 'string' || !charsToRender[0].name.trim())) return sendHtml(res, 400, VIEW_TITLES[queryMuc], renderFormPage({ activeMuc: queryMuc, playerPanel: '<section class="panel"><p class="empty-note">Nhân vật không hợp lệ.</p></section>' }), PLAYER_HEADERS);
        let itemDefs = null;
        try { itemDefs = typeof loadItemData === 'function' ? loadItemData() : null; } catch {}
        const chars = [];
        for (const h of charsToRender) {
          if (!h || typeof h !== 'object' || typeof h.name !== 'string') continue;
          const equip = [];
          for (const [equipSlot, item] of Object.entries(h.equip || {})) {
            if (!item || typeof item !== 'object' || typeof item.k !== 'string') continue;
            let info = null;
            try { info = typeof monTin === 'function' ? monTin(item) : null; } catch {}
            const defs = itemDefs;
            const base = defs && defs.byKey && Object.hasOwn(defs.byKey, item.k) ? defs.byKey[item.k] : null;
            const stats = [];
            for (const row of (Array.isArray(item.d) ? item.d : [])) {
              if (!Array.isArray(row) || typeof row[0] !== 'string' || CONTROL_CHAR_RE.test(row[0])) continue;
              if (typeof row[1] !== 'number' || !Number.isFinite(row[1])) continue;
              const key = defs && defs.serDmg && Object.hasOwn(defs.serDmg, row[0]) ? defs.serDmg[row[0]] : row[0];
              stats.push(formatHkTemplate(key, row[1], defs && defs.magic && defs.magic[key], defs && defs.magic));
            }
            if (item.s != null) stats.push(`Ngũ hành: ${['Kim','Mộc','Thủy','Hỏa','Thổ'][item.s] ?? item.s}`);
            const baseRows = base && Array.isArray(base.base) ? base.base : [];
            const durabilityRow = baseRows.find((row) => Array.isArray(row) && row[0] === 'durability_v' && typeof row[1] === 'number' && Number.isFinite(row[1]));
            const maxDurability = durabilityRow && durabilityRow[1] > 0 ? durabilityRow[1] : null;
            for (const row of baseRows) {
              if (!Array.isArray(row) || typeof row[0] !== 'string' || CONTROL_CHAR_RE.test(row[0]) || typeof row[1] !== 'number' || !Number.isFinite(row[1])) continue;
              if (row[0] === 'durability_v') continue;
              if (row[0] === 'indestructible_b' && row[1] === 0) continue;
              const key = defs && defs.serDmg && Object.hasOwn(defs.serDmg, row[0]) ? defs.serDmg[row[0]] : row[0];
              stats.push(formatHkTemplate(key, row[1], defs && defs.magic && defs.magic[key], defs && defs.magic));
            }
            if (maxDurability != null) stats.push(`Độ bền: ${item.ben == null ? maxDurability : item.ben}/${maxDurability}`);
            else if (item.ben != null) stats.push(`Độ bền hiện tại: ${item.ben}`);
            if (base) {
              const preview = buildHkPreviewData(base, defs && defs.magic || {});
              stats.push(...preview.reqLines);
              if (preview.goldLines.length) stats.push(`Hoàng Kim (khoảng theo danh mục${preview.goldIsRange ? ', không phải chỉ số đã cuộn' : ''}):`, ...preview.goldLines);
            }
            equip.push({ slot: Object.hasOwn(EQUIP_SLOT_LABELS, equipSlot) ? EQUIP_SLOT_LABELS[equipSlot] : equipSlot, name: info && typeof info.n === 'string' ? info.n : (typeof item.n === 'string' ? item.n : ''), icon: sanitizeHoangKimIconPath(info && info.ic), stats });
          }
          const lvl = h.lvl == null ? 1 : h.lvl;
          chars.push({ name: h.name, lvl: Number.isInteger(lvl) && lvl >= 1 ? lvl : 1, equip });
        }
        const logout = await readPlayerLogout(D.ROOT, selected, getDeps().now());
        if (!hasSlot) {
          return sendHtml(res, 200, VIEW_TITLES[queryMuc], renderFormPage({ activeMuc: queryMuc, playerPanel: renderPlayerManagement({ accountNames, lookupTen: selected, chars, logout }) }), PLAYER_HEADERS);
        }
        return sendHtml(res, 200, VIEW_TITLES[queryMuc], renderFormPage({ activeMuc: queryMuc, playerPanel: `<section class="panel"><div class="player-nav"><a class="btn-jade" href="${ROUTE_PATH}?muc=nguoi-choi&page=${pageParsed}">← Quay lại danh sách</a></div><p class="dn-note">Tài khoản: ${escapeHtml(selected)}</p>${renderDetail(chars)}<p class="dn-note">Mốc thoát gần nhất của tài khoản: ${logout ? `${logout.label} · ${logout.time}` : 'Chưa có mốc thoát ghi nhận'}. Nhật ký tối đa 61 ngày, 128 KiB/ngày; heartbeat có thể bị bỏ lỡ.</p></section>` }), PLAYER_HEADERS);
      }
      return sendHtml(res, 200, VIEW_TITLES[queryMuc] || VIEW_TITLES[DEFAULT_MUC], renderFormPage(buildSessionRenderState(gameAdmin, queryMuc)));
    }

    const gameAdmin = getGameAdmin(API, req);
    const renderForParseError = (state) => renderFormPage(buildSessionRenderState(gameAdmin, queryMuc, state));

    const params = await parsePostParams(req, res, renderForParseError, adminConfig.allowedOrigin);
    if (!params) return;

    if (params.has('action')) {
      return handleAdminActionPost(req, res, params, { D, QT, API, BM, loadHoangKim, issueXuTokenFor, peekXuToken, consumeXuToken });
    }

    const renderCreatePage = (state) => renderFormPage(buildSessionRenderState(gameAdmin, 'tao', state));

    const parsed = validateFormBody(params);
    if (parsed.error) {
      return sendHtml(
        res,
        400,
        'Dữ liệu không hợp lệ',
        renderCreatePage({
          statusText: parsed.error,
          isError: true,
          ten: parsed.ten || '',
          chu: parsed.chu || '',
        })
      );
    }

    let result;
    try {
      const accounts = D.dsTk();
      if (!Array.isArray(accounts) || !accounts.some((t) => t && t.admin)) {
        return sendHtml(
          res,
          409,
          'Chưa sẵn sàng',
          renderCreatePage({
            statusText: 'Hệ thống chưa có tài khoản quản trị khởi tạo (bootstrap).',
            isError: true,
            ten: parsed.ten,
            chu: parsed.chu,
          })
        );
      }

      result = QT.lam(
        'xu-ly',
        actor,
        { viec: 'tao', ten: parsed.ten, mk: parsed.mk, chu: parsed.chu },
        {}
      );
    } catch (err) {
      return sendActionError(res, 'Không thể tạo tài khoản', err, renderCreatePage, { ten: parsed.ten, chu: parsed.chu });
    }

    const successMsg =
      result && typeof result.msg === 'string' && result.msg.trim()
        ? result.msg.trim()
        : 'Tạo tài khoản thành công.';
    return sendHtml(
      res,
      200,
      'Tạo tài khoản thành công',
      renderCreatePage({
        statusText: successMsg,
        isError: false,
      })
    );
  };
}

const defaultHandler = createHandler();
defaultHandler.createHandler = createHandler;
module.exports = defaultHandler;

if (require.main === module) {
  (async () => {
    const TEST_EMAIL = 'admin@example.test';
    const TEST_ORIGIN = 'https://portal.example.test';
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'volam-admin-test-'));
    const secretFile = path.join(tmpDir, 'proxy-secret');
    const validSecret = 'test-proxy-secret-0123456789abcdef';
    fs.writeFileSync(secretFile, `${validSecret}\n`, { mode: 0o600 });

    const encodeUserInfo = (obj) => Buffer.from(JSON.stringify(obj), 'utf8').toString('base64');
    const validUserInfo = encodeUserInfo({
      sub: 'google-oauth2-sub-123',
      email: TEST_EMAIL,
      email_verified: true,
    });

    let accounts = [
      { ten: 'admin_root', admin: true },
      { ten: 'player_z', admin: false },
      { ten: 'player1', admin: false },
      { ten: 'a<xss>', admin: false },
      { ten: 'gm_two', admin: true },
    ];
    let tkMap = {
      admin_root: { ten: 'admin_root', admin: true, nv: [{ name: 'GM', lvl: 200 }] },
      player1: { ten: 'player1', admin: false, nv: [{ name: '<TieuLong>', lvl: 12 }, null, { name: 'MoiTao' }] },
    };
    let tkPhienImpl = () => ({ ten: 'admin_root', admin: true, batDoiMk: false });
    let bmChanCalls = [];
    let bmChanImpl = () => null;
    let bmLamCalls = [];
    let bmLamImpl = (actor, payload, ctx) => { bmLamCalls.push({ actor, payload, ctx }); };
    let bmKhoaCalls = [];
    let qtCalls = [];
    let qtImpl = (cmd, actor, payload, ctx) => {
      qtCalls.push({ cmd, actor, payload, ctx });
      return { msg: `Đã tạo tài khoản ${payload.ten}` };
    };

    const fakeHoangKim = {
      items: [
        { k: 'hk:148', n: 'Định Nghiệp Đầu quán', s: 0, bo: 'dinhNghiep' },
        { k: 'hk:149', n: 'Định Nghiệp Chiến bào', s: 4, bo: 'dinhNghiep' },
        { k: 'hk:150', n: 'Định Nghiệp Yêu đái', s: 3, bo: 'dinhNghiep' },
        { k: 'hk:151', n: 'Định Nghiệp Hộ uyển', s: 1, bo: 'dinhNghiep' },
        { k: 'hk:152', n: 'Định Nghiệp Chiến ngoa', s: 2, bo: 'dinhNghiep' },
        { k: 'hk:153', n: 'Định Nghiệp Ban chỉ', s: 2, bo: 'dinhNghiep' },
        { k: 'hk:217', n: 'An Bang <Thử>', s: 4, bo: 'anBang' },
        { k: 'hk:399', name: 'Định Quốc Thanh Sa', s: 0 },
      ],
    };
    let hkLoaderImpl = () => fakeHoangKim;
    let nowMs = 1700000000000;
    const fakeDeps = {
      secretPath: secretFile,
      allowedEmail: TEST_EMAIL,
      allowedOrigin: TEST_ORIGIN,
      now: () => nowMs,
      monTin: (item) => item,
      loadHoangKim: () => hkLoaderImpl(),
      D: {
        ROOT: tmpDir,
        SLOT_N: 3,
        dsTk: () => accounts,
        docTk: (ten) => tkMap[ten] || null,
      },
      API: { tkPhien: (req) => tkPhienImpl(req) },
      BM: {
        chan: (actor, trang, route, method, body) => {
          bmChanCalls.push({ actor, trang, route, method, body });
          return bmChanImpl(actor, trang, route, method, body);
        },
        lam: (actor, payload, ctx) => bmLamImpl(actor, payload, ctx),
        khoaTrang: (tenAdmin, trang) => bmKhoaCalls.push({ tenAdmin, trang }),
      },
      QT: {
        lam: (cmd, actor, payload, ctx) => qtImpl(cmd, actor, payload, ctx),
      },
    };

    const adminHandler = createHandler(fakeDeps);
    const server = http.createServer((req, res) => {
      Promise.resolve(adminHandler(req, res)).catch((err) => {
        res.statusCode = 500;
        res.end(String(err));
      });
    });

    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();

    function request({ method = 'GET', reqPath = ROUTE_PATH, headers = {}, body = null }) {
      return new Promise((resolve, reject) => {
        const req = http.request(
          {
            host: '127.0.0.1',
            port,
            method,
            path: reqPath,
            headers,
          },
          (res) => {
            const chunks = [];
            res.on('data', (c) => chunks.push(c));
            res.on('end', () => {
              resolve({
                status: res.statusCode,
                headers: res.headers,
                body: Buffer.concat(chunks).toString('utf8'),
              });
            });
          }
        );
        req.on('error', reject);
        if (body !== null) req.write(body);
        req.end();
      });
    }

    try {
      // 0. Missing/invalid runtime config fails closed with 403 before loading deps
      {
        const origEmail = process.env.VL_ADMIN_EMAIL;
        const origOrigin = process.env.VL_ADMIN_ORIGIN;
        delete process.env.VL_ADMIN_EMAIL;
        delete process.env.VL_ADMIN_ORIGIN;
        let depsLoaded = false;
        const unconfiguredHandler = createHandler({
          secretPath: secretFile,
          get D() { depsLoaded = true; return fakeDeps.D; },
          get QT() { depsLoaded = true; return fakeDeps.QT; },
          get API() { depsLoaded = true; return fakeDeps.API; },
          get BM() { depsLoaded = true; return fakeDeps.BM; },
        });
        const unconfiguredCases = [
          {},
          { allowedEmail: '', allowedOrigin: TEST_ORIGIN },
          { allowedEmail: TEST_EMAIL, allowedOrigin: '' },
          { allowedEmail: TEST_EMAIL, allowedOrigin: 'http://portal.example.test' },
          { allowedEmail: TEST_EMAIL, allowedOrigin: `${TEST_ORIGIN}/admin` },
        ];
        try {
          for (const cfg of unconfiguredCases) {
            const h = Object.keys(cfg).length === 0
              ? unconfiguredHandler
              : createHandler(Object.assign({
                  secretPath: secretFile,
                  get D() { depsLoaded = true; return fakeDeps.D; },
                }, cfg));
            const s = http.createServer((req, res) => Promise.resolve(h(req, res)));
            await new Promise((resolve) => s.listen(0, '127.0.0.1', resolve));
            try {
              const p = s.address().port;
              const r = await new Promise((resolve, reject) => {
                const req = http.request({
                  host: '127.0.0.1',
                  port: p,
                  method: 'GET',
                  path: ROUTE_PATH,
                  headers: { 'x-volam-admin-proxy': validSecret, 'x-userinfo': validUserInfo },
                }, (res) => {
                  const chunks = [];
                  res.on('data', (c) => chunks.push(c));
                  res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
                });
                req.on('error', reject);
                req.end();
              });
              assert.equal(r.status, 403);
              assert.equal(depsLoaded, false);
            } finally {
              await new Promise((resolve) => s.close(resolve));
            }
          }
        } finally {
          if (origEmail !== undefined) process.env.VL_ADMIN_EMAIL = origEmail;
          if (origOrigin !== undefined) process.env.VL_ADMIN_ORIGIN = origOrigin;
        }
      }

      // 1. Wrong secret
      {
        const r = await request({
          method: 'GET',
          headers: {
            'x-volam-admin-proxy': 'wrong-secret',
            'x-userinfo': validUserInfo,
          },
        });
        assert.equal(r.status, 403);
        assert.equal(r.headers['cache-control'], 'no-store');
        assert.equal(r.headers['x-frame-options'], 'DENY');
      }

      // 2. Unverified / wrong email / non-canonical base64
      {
        const unverified = encodeUserInfo({ sub: '123', email: TEST_EMAIL, email_verified: false });
        const wrongEmail = encodeUserInfo({ sub: '123', email: 'other@example.test', email_verified: true });
        const emptySub = encodeUserInfo({ sub: '  ', email: TEST_EMAIL, email_verified: true });

        for (const ui of [unverified, wrongEmail, emptySub, `${validUserInfo}!`, 'not-base64']) {
          const r = await request({
            method: 'GET',
            headers: {
              'x-volam-admin-proxy': validSecret,
              'x-userinfo': ui,
            },
          });
          assert.equal(r.status, 403);
        }
      }

      // 3. Disallowed method
      {
        const r = await request({
          method: 'PUT',
          headers: {
            'x-volam-admin-proxy': validSecret,
            'x-userinfo': validUserInfo,
          },
        });
        assert.equal(r.status, 405);
        assert.equal(r.headers.allow, 'GET, POST');
      }

      // 4. GET form success + security headers + no JS/CSS
      {
        const r = await request({
          method: 'GET',
          headers: {
            'x-volam-admin-proxy': validSecret,
            'x-userinfo': validUserInfo,
          },
        });
        assert.equal(r.status, 200);
        assert.equal(r.headers['cache-control'], 'no-store');
        assert.equal(r.headers['x-frame-options'], 'DENY');
        assert.equal(r.headers['referrer-policy'], 'same-origin');
        assert.match(r.headers['content-security-policy'], /default-src 'none'/);
        assert.match(r.headers['content-security-policy'], new RegExp(`style-src 'sha256-${ADMIN_CSS_HASH.replace(/[+/=]/g, '\\$&')}'`));
        assert.doesNotMatch(r.headers['content-security-policy'], /unsafe-inline/i);
        assert.match(r.headers['content-security-policy'], /frame-ancestors 'none'/);
        assert.match(r.body, /<html lang="vi">/);
        assert.match(r.body, /<form class="form-stack" method="post" action="\/admin\/tao-tai-khoan\?muc=tao" enctype="application\/x-www-form-urlencoded">/);
        assert.doesNotMatch(r.body, /<script|style=/i);
        const styleMatches = r.body.match(/<style>/g) || [];
        assert.equal(styleMatches.length, 1);
        assert.match(r.body, new RegExp(`<style>${ADMIN_CSS.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</style>`));
      }

      // 5. Origin rejection on POST (wrong origin + null origin)
      {
        const form = new URLSearchParams({
          ten: 'nguoi_choi1',
          mk: 'MatKhauTam!123',
          chu: 'Minh',
        }).toString();
        for (const badOrigin of ['https://evil.example', 'null']) {
          const r = await request({
            method: 'POST',
            headers: {
              'x-volam-admin-proxy': validSecret,
              'x-userinfo': validUserInfo,
              'origin': badOrigin,
              'content-type': 'application/x-www-form-urlencoded',
            },
            body: form,
          });
          assert.equal(r.status, 403);
          assert.equal(qtCalls.length, 0);
        }
      }

      // 6. Empty bootstrap rejection (409)
      {
        accounts = [{ ten: 'player_only', admin: false }];
        const form = new URLSearchParams({
          ten: 'nguoi_choi1',
          mk: 'MatKhauTam!123',
          chu: 'Minh',
        }).toString();
        const r = await request({
          method: 'POST',
          headers: {
            'x-volam-admin-proxy': validSecret,
            'x-userinfo': validUserInfo,
            'origin': TEST_ORIGIN,
            'content-type': 'application/x-www-form-urlencoded',
          },
          body: form,
        });
        assert.equal(r.status, 409);
        assert.equal(qtCalls.length, 0);
        assert.doesNotMatch(r.body, /MatKhauTam!123/);
      }

      // 7. Validation rejection + no password echo
      {
        accounts = [{ ten: 'admin_root', admin: true }];
        const form = new URLSearchParams({
          ten: 'BAD!',
          mk: 'short_pw_123',
          chu: 'Minh',
        }).toString();
        const r = await request({
          method: 'POST',
          headers: {
            'x-volam-admin-proxy': validSecret,
            'x-userinfo': validUserInfo,
            'origin': TEST_ORIGIN,
            'content-type': 'application/x-www-form-urlencoded',
          },
          body: form,
        });
        assert.equal(r.status, 400);
        assert.equal(qtCalls.length, 0);
        assert.doesNotMatch(r.body, /short_pw_123/);
      }

      // 8. Known 4xx business error and unknown 500 error masking
      {
        const form = new URLSearchParams({
          ten: 'nguoi_choi1',
          mk: 'MatKhauTam!123',
          chu: 'Minh',
        }).toString();

        qtImpl = () => {
          const e = new Error('Tài khoản đã tồn tại');
          e.code = 409;
          throw e;
        };
        const r409 = await request({
          method: 'POST',
          headers: {
            'x-volam-admin-proxy': validSecret,
            'x-userinfo': validUserInfo,
            'origin': TEST_ORIGIN,
            'content-type': 'application/x-www-form-urlencoded',
          },
          body: form,
        });
        assert.equal(r409.status, 409);
        assert.match(r409.body, /Tài khoản đã tồn tại/);

        qtImpl = () => {
          throw new Error('SECRET_INTERNAL_STACK');
        };
        const r500 = await request({
          method: 'POST',
          headers: {
            'x-volam-admin-proxy': validSecret,
            'x-userinfo': validUserInfo,
            'origin': TEST_ORIGIN,
            'content-type': 'application/x-www-form-urlencoded',
          },
          body: form,
        });
        assert.equal(r500.status, 500);
        assert.doesNotMatch(r500.body, /SECRET_INTERNAL_STACK/);
      }

      // 9. Success path
      {
        qtCalls = [];
        qtImpl = (cmd, actor, payload, ctx) => {
          qtCalls.push({ cmd, actor, payload, ctx });
          return { msg: `Đã tạo tài khoản ${payload.ten}` };
        };
        const secretPassword = 'MatKhauTam!123456';
        const form = new URLSearchParams({
          ten: 'nguoi_choi1',
          mk: secretPassword,
          chu: 'Minh',
        }).toString();
        const r = await request({
          method: 'POST',
          headers: {
            'x-volam-admin-proxy': validSecret,
            'x-userinfo': validUserInfo,
            'origin': TEST_ORIGIN,
            'content-type': 'application/x-www-form-urlencoded; charset=utf-8',
          },
          body: form,
        });
        assert.equal(r.status, 200);
        assert.equal(qtCalls.length, 1);
        assert.deepEqual(qtCalls[0], {
          cmd: 'xu-ly',
          actor: { ten: TEST_EMAIL },
          payload: { viec: 'tao', ten: 'nguoi_choi1', mk: secretPassword, chu: 'Minh' },
          ctx: {},
        });
        assert.match(r.body, /Đã tạo tài khoản nguoi_choi1/);
        assert.doesNotMatch(r.body, new RegExp(secretPassword));
      }

      // 10. Player-management JSONL and read-only route regression fixture
      {
        const now = Date.parse('2026-11-30T18:00:00Z');
        const logDir = path.join(tmpDir, 'nhat-ky-tk', '2026-12-01');
        fs.mkdirSync(logDir, { recursive: true });
        const logPath = path.join(logDir, 'player1.jsonl');
        const event = (l, t, tk = 'player1') => JSON.stringify({ tk, l, t });
        fs.writeFileSync(logPath, `${'x'.repeat(128 * 1024)}\n${event('thoat', now - 500)}\r\n{malformed\n${event('roi', now - 1000)}\n${event('roi', now + 1000, 'other')}\n`);
        const oldDir = path.join(tmpDir, 'nhat-ky-tk', '2026-11-30');
        fs.mkdirSync(oldDir, { recursive: true });
        fs.writeFileSync(path.join(oldDir, 'player1.jsonl'), `${event('roi', now - 2 * 3600e3)}\n`);
        const headers = { 'x-volam-admin-proxy': validSecret, 'x-userinfo': validUserInfo };
        const route = `${ROUTE_PATH}?muc=nguoi-choi`;
        const lookup = (ten, override = {}) => request({ reqPath: `${route}&ten=${encodeURIComponent(ten)}`, headers: { ...headers, ...override } });
        const saved = { accounts, nowMs, tkPhienImpl, player1: tkMap.player1, docTk: fakeDeps.D.docTk };
        const reads = [];
        try {
          accounts = [{ ten: 'admin_root', admin: true }, { ten: 'player1' }, { ten: 'player_z' }];
          nowMs = now;
          fakeDeps.D.docTk = (ten) => { reads.push(ten); return saved.docTk(ten); };
          tkPhienImpl = () => ({ ten: 'player1', admin: false });
          assert.equal((await lookup('player1')).status, 403);
          tkPhienImpl = () => ({ ten: 'admin_root', admin: true, batDoiMk: false });
          assert.equal((await lookup('player1', { 'x-volam-admin-proxy': 'wrong' })).status, 403);
          assert.equal((await lookup('player1', { 'x-userinfo': encodeUserInfo({ email: 'wrong@example.test', email_verified: true }) })).status, 403);
          for (const ten of ['admin_root', '../player1', 'missing']) assert.equal((await lookup(ten)).status, 400);
          const actions = qtCalls.length;
          const post = await request({ method: 'POST', reqPath: route, headers, body: 'action=cap' });
          assert.equal(post.status, 405);
          assert.equal(post.headers.allow, 'GET');
          assert.equal(qtCalls.length, actions);
          assert.deepEqual(reads, []);
          tkMap.player1 = { ten: 'player1', admin: false, nv: [{ name: '<Hero>', lvl: 9, bag: [{ n: 'PRIVATE_BAG' }], ruong: [{ n: 'PRIVATE_CHEST' }], equip: { Weapon: { k: 'hk:1', n: '<Sword>', ic: 'safe.png' }, Hat: { k: 'x', n: 'Hat', ic: 'https://evil.test/x.png' } } }] };
          accounts = [{ ten: 'admin_root', admin: true }, { ten: 'player1', admin: false }, { ten: 'player_z', admin: false }];
          const r = await lookup('player1');
          assert.equal(r.status, 200, r.body);
          assert.match(r.body, /&lt;Hero&gt;.*Cấp 9/);
          assert.match(r.body, /src="\/assets\/web\/icon\/safe\.png"[^>]*> &lt;Sword&gt;/);
          assert.doesNotMatch(r.body, /<Hero>|<Sword>|evil\.test|PRIVATE_BAG|PRIVATE_CHEST|<option value="admin_root"/);
          assert.match(r.headers['content-security-policy'], /img-src 'self'/);
          assert.match(r.body, /Mốc thoát gần nhất: Đăng xuất · 00:59/);
          assert.deepEqual(reads, ['player1']);
          const listRoute = `${route}&page=2`;
          accounts = [{ ten: 'admin_root', admin: true }, ...Array.from({ length: 21 }, (_, i) => ({ ten: `player_${String(i).padStart(2, '0')}`, nv: [{ name: `Hero${String(i).padStart(2, '0')}`, lvl: i === 20 ? 20 : 5 }] }))];
          reads.length = 0;
          const pageTwo = await request({ reqPath: listRoute, headers });
          assert.equal(pageTwo.status, 200);
          assert.match(pageTwo.body, /Hero/);
          assert.equal((pageTwo.body.match(/class="player-row"/g) || []).length, 1);
          assert.match(pageTwo.body, /page=1/);
          assert.deepEqual(reads, []);
          tkMap.player_20 = { ten: 'player_20', admin: false, nv: [{ name: 'Hero20', lvl: 20 }] };
          const detail = await request({ reqPath: `${route}&ten=player_20&slot=0&page=2`, headers });
          assert.equal(detail.status, 200);
          assert.match(detail.body, /Hero20/);
          assert.match(detail.body, /Tài khoản: player_20/);
          assert.match(detail.body, /muc=nguoi-choi&page=2/);
          assert.match(detail.body, /Mốc thoát gần nhất của tài khoản: Chưa có mốc thoát ghi nhận/);
          assert.doesNotMatch(detail.body, /Hero19|lookup-ten/);
          for (const slot of ['3', '1']) assert.equal((await request({ reqPath: `${route}&ten=player_20&slot=${slot}`, headers })).status, 400);
          assert.equal((await request({ reqPath: `${route}&ten=player_20&slot=`, headers })).status, 400);
          assert.equal((await request({ reqPath: `${route}&ten=player_20&slot=0&page=2`, headers })).status, 200);
          accounts = [{ ten: 'admin_root', admin: true }, { ten: 'player_z', nv: [] }];
          const emptyList = await request({ reqPath: route, headers });
          assert.match(emptyList.body, /Chưa có nhân vật/);
          assert.match(emptyList.body, /Quản lý người chơi/);
          accounts = [{ ten: 'admin_root', admin: true }, { ten: 'player1' }, { ten: 'player_z' }];
          fs.truncateSync(logPath, 0);
          assert.match((await lookup('player1')).body, /Mốc thoát gần nhất: Rời game · 23:00/);
          fs.truncateSync(path.join(oldDir, 'player1.jsonl'), 0);
          assert.match((await lookup('player1')).body, /Chưa có mốc thoát ghi nhận/);
        } finally {
          ({ accounts, nowMs, tkPhienImpl } = saved);
          tkMap.player1 = saved.player1;
          fakeDeps.D.docTk = saved.docTk;
        }
      }

      // 11. Same route GET partitions into 4 views via ?muc=tao|cap|xu|hoang-kim (default tao; fallback tao); only selected panel rendered; removed route returns 404; auth & origin checks
      const levelHeaders = { 'x-volam-admin-proxy': validSecret, 'x-userinfo': validUserInfo, origin: TEST_ORIGIN, 'content-type': 'application/x-www-form-urlencoded' };
      {
        accounts = [
          { ten: 'admin_root', admin: true },
          { ten: 'player_z', admin: false },
          { ten: 'player1', admin: false },
          { ten: 'a<xss>', admin: false },
          { ten: 'gm_two', admin: true },
        ];
        const oldRoute = await request({ reqPath: '/admin/tang-cap', headers: { 'x-volam-admin-proxy': validSecret, 'x-userinfo': validUserInfo } });
        assert.equal(oldRoute.status, 404);

        // Default GET (no muc) and unknown muc fallback to tao: only panel-create visible, never lookup select or dn-slot
        for (const reqPath of [ROUTE_PATH, `${ROUTE_PATH}?muc=unknown`, `${ROUTE_PATH}?ten=player1`]) {
          const gTao = await request({ reqPath, headers: { 'x-volam-admin-proxy': validSecret, 'x-userinfo': validUserInfo } });
          assert.equal(gTao.status, 200);
          assert.match(gTao.body, /<a class="nav-link" href="\/admin\/tao-tai-khoan\?muc=tao" aria-current="page">Tạo tài khoản<\/a>/);
          assert.match(gTao.body, /<a class="nav-link" href="\/admin\/tao-tai-khoan\?muc=cap">Tăng cấp<\/a>/);
          assert.match(gTao.body, /<a class="nav-link" href="\/admin\/tao-tai-khoan\?muc=xu">Cộng Xu<\/a>/);
          assert.match(gTao.body, /<li class="nav-gear"><details>\s*<summary class="nav-link">Cấp đồ<\/summary>\s*<ul class="nav-list">\s*<li><a class="nav-link" href="\/admin\/tao-tai-khoan\?muc=hoang-kim">Cấp đồ Hoàng Kim<\/a><\/li>\s*<li><a class="nav-link" href="\/admin\/tao-tai-khoan\?muc=phi-phong">Cấp Phi Phong<\/a><\/li>\s*<li><a class="nav-link" href="\/admin\/tao-tai-khoan\?muc=cap-canh">Cấp cánh<\/a><\/li>\s*<\/ul>\s*<\/details><\/li>/);
          assert.match(gTao.body, /<section class="panel panel-create"/);
          assert.doesNotMatch(gTao.body, /<section class="panel[^"]*(panel-cap|panel-xu|panel-dn)|id="lookup-ten"|id="dn-slot"/);
          assert.doesNotMatch(gTao.body, /<script|style=/i);
        }

        // GET ?muc=cap renders only Tăng cấp lookup panel
        const g = await request({ reqPath: `${ROUTE_PATH}?muc=cap&ten=player1`, headers: { 'x-volam-admin-proxy': validSecret, 'x-userinfo': validUserInfo } });
        assert.equal(g.status, 200);
        assert.match(g.body, /<a class="nav-link" href="\/admin\/tao-tai-khoan\?muc=cap" aria-current="page">Tăng cấp<\/a>/);
        assert.match(g.body, /<li class="nav-gear"><details>\s*<summary class="nav-link">Cấp đồ<\/summary>/);
        assert.match(g.body, /<section class="panel panel-player panel-cap"/);
        assert.doesNotMatch(g.body, /<section class="panel[^"]*(panel-create|panel-xu|panel-dn)|id="dn-slot"/);
        assert.match(g.body, /<select id="lookup-ten" name="ten" required>/);
        assert.match(g.body, /<button class="btn-jade" type="submit">Tải nhân vật<\/button>/);
        assert.match(g.body, /<option value="a&lt;xss&gt;">a&lt;xss&gt;<\/option><option value="player1">player1<\/option><option value="player_z">player_z<\/option>/);
        const lookupSelectMatch = g.body.match(/<select id="lookup-ten" name="ten" required>[\s\S]*?<\/select>/);
        assert.ok(lookupSelectMatch);
        assert.doesNotMatch(lookupSelectMatch[0], /admin_root|gm_two/);
        assert.doesNotMatch(g.body, /gm_two/);
        assert.doesNotMatch(g.body, /TieuLong|MoiTao/);
        assert.doesNotMatch(g.body, /<script|style=/i);

        // GET ?muc=xu renders only Cộng Xu lookup panel
        const gXu = await request({ reqPath: `${ROUTE_PATH}?muc=xu`, headers: { 'x-volam-admin-proxy': validSecret, 'x-userinfo': validUserInfo } });
        assert.equal(gXu.status, 200);
        assert.match(gXu.body, /<a class="nav-link" href="\/admin\/tao-tai-khoan\?muc=xu" aria-current="page">Cộng Xu<\/a>/);
        assert.match(gXu.body, /<section class="panel panel-player panel-xu"/);
        assert.match(gXu.body, /<form class="lookup-form" method="post" action="\/admin\/tao-tai-khoan\?muc=xu" enctype="application\/x-www-form-urlencoded">/);
        assert.match(gXu.body, /<select id="lookup-ten" name="ten" required>/);
        assert.doesNotMatch(gXu.body, /<section class="panel[^"]*(panel-create|panel-cap|panel-dn)|id="dn-slot"/);

        // Privacy: unverified Google / missing proxy secret / non-game-admin / batDoiMk must never see account names
        const unverifiedGet = await request({
          reqPath: `${ROUTE_PATH}?muc=cap`,
          headers: { 'x-volam-admin-proxy': validSecret, 'x-userinfo': encodeUserInfo({ sub: '123', email: TEST_EMAIL, email_verified: false }) },
        });
        assert.equal(unverifiedGet.status, 403);
        assert.doesNotMatch(unverifiedGet.body, /player1|player_z|a&lt;xss&gt;|<select/);

        for (const badAdmin of [null, { ten: 'u1', admin: false }, { ten: 'gm1', admin: true, batDoiMk: true }]) {
          tkPhienImpl = () => badAdmin;
          const ga = await request({ reqPath: `${ROUTE_PATH}?muc=cap`, headers: { 'x-volam-admin-proxy': validSecret, 'x-userinfo': validUserInfo } });
          assert.equal(ga.status, 200);
          assert.doesNotMatch(ga.body, /<select/);
          assert.doesNotMatch(ga.body, /player1|player_z|a&lt;xss&gt;|admin_root|gm_two/);
          assert.match(ga.body, /đăng nhập game trong cùng trình duyệt/);

          const createErr = await request({
            method: 'POST',
            headers: levelHeaders,
            body: new URLSearchParams({ ten: 'BAD!', mk: 'short', chu: '' }).toString(),
          });
          assert.equal(createErr.status, 400);
          assert.match(createErr.body, /<section class="panel panel-create"/);
          assert.doesNotMatch(createErr.body, /<select|player1|player_z|a&lt;xss&gt;/);

          const p = await request({ method: 'POST', reqPath: `${ROUTE_PATH}?muc=cap`, headers: levelHeaders, body: 'action=tim&ten=player1' });
          assert.equal(p.status, 403);
          assert.match(p.body, /<section class="panel panel-player panel-cap"/);
          assert.doesNotMatch(p.body, /<select|player1|player_z|a&lt;xss&gt;/);
        }
        tkPhienImpl = () => ({ ten: 'admin_root', admin: true, batDoiMk: false });

        const badOrigin = await request({ method: 'POST', reqPath: `${ROUTE_PATH}?muc=cap`, headers: Object.assign({}, levelHeaders, { origin: 'https://evil.example' }), body: 'action=tim&ten=player1' });
        assert.equal(badOrigin.status, 403);
      }

      // 11. Select + load native fixture {name, lvl}, preserves selection, 6-digit PIN UI attrs, escaping, admin target rejection, strict field whitelist (in cap view)
      {
        const r = await request({ method: 'POST', reqPath: `${ROUTE_PATH}?muc=cap`, headers: levelHeaders, body: 'action=tim&ten=player1' });
        assert.equal(r.status, 200);
        assert.match(r.body, /<a class="nav-link" href="\/admin\/tao-tai-khoan\?muc=cap" aria-current="page">Tăng cấp<\/a>/);
        assert.match(r.body, /<option value="player1" selected>player1<\/option>/);
        assert.match(r.body, /&lt;TieuLong&gt;.*Cấp 12/);
        assert.match(r.body, /MoiTao.*Cấp 1/);
        assert.match(r.body, /name="mk2" type="password" inputmode="numeric" pattern="\[0-9\]\{6\}" minlength="6" maxlength="6" required autocomplete="off"/);
        assert.doesNotMatch(r.body, /name="xuToken"|<section class="panel[^"]*(panel-create|panel-xu|panel-dn)/);
        const rAdm = await request({ method: 'POST', reqPath: `${ROUTE_PATH}?muc=cap`, headers: levelHeaders, body: 'action=tim&ten=admin_root' });
        assert.equal(rAdm.status, 403);
        assert.match(rAdm.body, /<section class="panel panel-player panel-cap"/);
        const rExtra = await request({ method: 'POST', reqPath: `${ROUTE_PATH}?muc=cap`, headers: levelHeaders, body: 'action=tim&ten=player1&extra=1' });
        assert.equal(rExtra.status, 400);
        assert.match(rExtra.body, /<section class="panel panel-player panel-cap"/);
      }

      // 12. 6-digit PIN gate, wrong PIN throws (preserves char forms for retry without reselect), BM.chan post-check contract/order, success, and stale replay
      {
        qtCalls = []; bmChanCalls = []; bmLamCalls = []; bmKhoaCalls = [];
        const baseCap = { action: 'cap', ten: 'player1', o: '0', lv: '50', tenNv: '<TieuLong>', lvHienTai: '12', mk2: '12ab56' };
        const rNon6 = await request({ method: 'POST', headers: levelHeaders, body: new URLSearchParams(baseCap).toString() });
        assert.equal(rNon6.status, 400);
        assert.equal(bmLamCalls.length, 0);
        assert.equal(qtCalls.length, 0);
        assert.doesNotMatch(rNon6.body, /12ab56/);
        assert.match(rNon6.body, /<option value="player1" selected>player1<\/option>/);
        assert.match(rNon6.body, /name="o" value="0"/);

        const wrongCap = Object.assign({}, baseCap, { mk2: '999999' });
        bmLamImpl = () => { const e = new Error('Sai mã khóa 2 999999'); e.code = 403; throw e; };
        const rPin = await request({ method: 'POST', headers: levelHeaders, body: new URLSearchParams(wrongCap).toString() });
        assert.equal(rPin.status, 403);
        assert.equal(bmChanCalls.length, 0);
        assert.equal(qtCalls.length, 0);
        assert.equal(bmKhoaCalls.length, 1);
        assert.equal(bmKhoaCalls[0].tenAdmin, 'admin_root');
        assert.doesNotMatch(rPin.body, /999999/);
        assert.match(rPin.body, /<option value="player1" selected>player1<\/option>/);
        assert.match(rPin.body, /name="o" value="0"/);

        const callOrder = [];
        bmLamCalls = []; bmChanCalls = []; bmKhoaCalls = [];
        bmLamImpl = (actor, payload, ctx) => { callOrder.push('lam'); bmLamCalls.push({ actor, payload, ctx }); };
        bmChanImpl = () => { callOrder.push('chan'); return { code: 429, msg: 'Bị chặn tạm thời' }; };
        const rChan = await request({ method: 'POST', headers: levelHeaders, body: new URLSearchParams(wrongCap).toString() });
        assert.equal(rChan.status, 429);
        assert.deepEqual(callOrder, ['lam', 'chan']);
        assert.equal(qtCalls.length, 0);
        assert.equal(bmKhoaCalls.length, 1);

        callOrder.length = 0;
        bmChanCalls = []; bmLamCalls = []; bmKhoaCalls = [];
        bmChanImpl = () => { callOrder.push('chan'); return null; };
        qtImpl = (cmd, actor, payload, ctx) => { callOrder.push('qt'); qtCalls.push({ cmd, actor, payload, ctx }); tkMap.player1.nv[0].lvl = payload.lv; return { msg: `Đã tăng cấp ${payload.ten}` }; };
        const okCap = new URLSearchParams(Object.assign({}, baseCap, { mk2: '123456' })).toString();
        const rOk = await request({ method: 'POST', headers: levelHeaders, body: okCap });
        assert.equal(rOk.status, 200);
        assert.deepEqual(callOrder, ['lam', 'chan', 'qt']);
        assert.equal(bmLamCalls.length, 1);
        assert.equal(bmLamCalls[0].payload.viec, 'mo');
        assert.equal(bmLamCalls[0].payload.mk, '123456');
        assert.match(bmLamCalls[0].ctx.trang, /^[A-Za-z0-9_-]{24}$/);
        assert.deepEqual(bmChanCalls, [{
          actor: { ten: 'admin_root', admin: true, batDoiMk: false },
          trang: bmLamCalls[0].ctx.trang,
          route: '/api/quan-tri/xu-ly',
          method: 'POST',
          body: { viec: 'cap', ten: 'player1', o: 0, lv: 50 },
        }]);
        assert.deepEqual(bmKhoaCalls, [{ tenAdmin: 'admin_root', trang: bmLamCalls[0].ctx.trang }]);
        assert.deepEqual(qtCalls[0], { cmd: 'xu-ly', actor: { ten: 'admin_root', admin: true, batDoiMk: false }, payload: { viec: 'cap', ten: 'player1', o: 0, lv: 50 }, ctx: {} });
        assert.doesNotMatch(rOk.body, /123456/);

        const rStale = await request({ method: 'POST', headers: levelHeaders, body: okCap });
        assert.equal(rStale.status, 409);
        assert.equal(qtCalls.length, 1);
      }

      // Cấp cánh endpoint: auth, catalog allowlist, exact QT contract, token purpose and replay protection
      {
        const saved = { accounts, tkPhienImpl, qtImpl, qtCalls: qtCalls.slice(), bmChanCalls: bmChanCalls.slice(), bmLamCalls: bmLamCalls.slice(), bmKhoaCalls: bmKhoaCalls.slice() };
        const headers = levelHeaders;
        const wingRoute = `${ROUTE_PATH}?muc=cap-canh`;
        const submit = (form) => request({ method: 'POST', reqPath: wingRoute, headers, body: new URLSearchParams(form).toString() });
        try {
          accounts = [{ ten: 'admin_root', admin: true }, { ten: 'player1', admin: false }];
          tkMap.player1 = { ten: 'player1', admin: false, nv: [{ name: '<TieuLong>', lvl: 50 }] };
          qtCalls = []; bmChanCalls = []; bmLamCalls = []; bmKhoaCalls = [];
          tkPhienImpl = () => ({ ten: 'player1', admin: false });
          const denied = await request({ reqPath: wingRoute, headers: { 'x-volam-admin-proxy': validSecret, 'x-userinfo': validUserInfo } });
          assert.equal(denied.status, 403);
          assert.doesNotMatch(denied.body, /<select id="pp-ten"/);
          tkPhienImpl = () => ({ ten: 'admin_root', admin: true, batDoiMk: false, phien: 'wing-test-session' });
          tkMap.player1 = { ten: 'player1', admin: false, nv: [{ name: '<TieuLong>', lvl: 50 }] };
          assert.equal((await request({ method: 'POST', reqPath: wingRoute, headers: Object.assign({}, levelHeaders, { 'x-userinfo': encodeUserInfo({ email: 'wrong@example.test', email_verified: true }) }), body: 'action=tim&ten=player1' })).status, 403);
          const lookup = await request({ method: 'POST', reqPath: wingRoute, headers, body: 'action=tim&ten=player1' });
          assert.equal(lookup.status, 303);
          assert.match(lookup.headers.location, /muc=cap-canh&ten=player1/);
          const wingPanel = await request({ reqPath: lookup.headers.location, headers });
          assert.equal(wingPanel.status, 200);
          assert.match(wingPanel.body, /Cấp cánh/);
          const staticWings = wingPanel.body.match(/<img src="\/assets\/web\/jxchar\/preview\/wing-\d{2}\.png"/g) || [];
          assert.equal(staticWings.length, 21);
          assert.equal(new Set(staticWings).size, 21);
          for (const id of [12, 13, 14, 15, 16]) assert.ok(staticWings.some((path) => path.includes(`wing-${id}.png`)));
          assert.doesNotMatch(wingPanel.body, /<input type="radio"/);
          assert.match(wingPanel.body, /name="ten" value="player1"/);
          assert.match(wingPanel.body, /<option value="0">/);
          const selected = await request({ reqPath: `${lookup.headers.location}&slot=0`, headers });
          assert.equal(selected.status, 200);
          const selectedWingValues = [...selected.body.matchAll(/<input type="radio" name="model" value="(wing:\d{2})" required>/g)].map((match) => match[1]);
          assert.equal(selectedWingValues.length, 21);
          assert.equal(new Set(selectedWingValues).size, 21);
          for (const id of [12, 13, 14, 15, 16]) assert.ok(selectedWingValues.includes(`wing:${id}`));
          assert.doesNotMatch(selected.body, /<input type="radio"[^>]*checked/);
          assert.match(selected.body, /wing:02/);
          assert.match(selected.body, /action="[^"]*muc=cap-canh[^"]*"/);
          const token = selected.body.match(/name="token" value="([A-Za-z0-9_-]+)"/);
          assert.ok(token);
          const base = { action: 'cap', ten: 'player1', o: '0', token: token[1], mk2: '123456' };
          assert.equal((await submit(Object.assign({}, base, { model: 'wing:99' }))).status, 400);
          assert.equal(qtCalls.length, 0);
          const ok = await submit(Object.assign({}, base, { model: 'wing:02' }));
          assert.equal(ok.status, 200, ok.body);
          assert.deepEqual(qtCalls, [{ cmd: 'qua', actor: { ten: 'admin_root', admin: true, batDoiMk: false, phien: 'wing-test-session' }, payload: { ten: 'player1', o: 0, mon: [{ k: 'wing:02', n: 1 }] }, ctx: {} }]);
          assert.equal((await submit(Object.assign({}, base, { model: 'wing:02' }))).status, 409);
          assert.equal(qtCalls.length, 1);

          const phiLookup = await request({ method: 'POST', reqPath: `${ROUTE_PATH}?muc=phi-phong`, headers, body: 'action=tim&ten=player1' });
          const phiSelected = await request({ reqPath: `${ROUTE_PATH}?muc=phi-phong&ten=player1&slot=0`, headers });
          const phiScreen = await request({ reqPath: `${ROUTE_PATH}?muc=phi-phong&ten=player1`, headers });
          assert.equal(phiSelected.status, 200);
          assert.equal(phiScreen.status, 200);
          assert.match(phiScreen.body, /<summary>Bạch Kim<\/summary>/);
          assert.match(phiScreen.body, /<p>Sinh lực Dương 360 · công kích kỹ năng % 18 · Cấp 0<\/p>/);
          assert.match(phiScreen.body, /<article class="pp-card">[^<]*<img[^>]*cape-10\.png[^>]*><strong>[^<]*<\/strong><p>Sinh lực Dương 360 · công kích kỹ năng % 18 · Cấp 0<\/p>/);
          assert.match(phiScreen.body, /<p>[^<]*xác suất trọng kích % 3[^<]*\+ cấp kỹ năng 1[^<]*<\/p>/);
          assert.doesNotMatch(phiScreen.body, /<input\b[^>]*type="radio"/);
          assert.match(phiSelected.body, /<input\b[^>]*type="radio"[^>]*value="01"/);
          const phiToken = phiSelected.body.match(/name="token" value="([A-Za-z0-9_-]+)"/);
          assert.ok(phiToken);
          const cross = await submit(Object.assign({}, base, { token: phiToken[1], model: 'wing:02' }));
          assert.equal(cross.status, 409);
          assert.equal(qtCalls.length, 1);
          assert.equal(phiLookup.status, 303);
        } finally {
          ({ accounts, tkPhienImpl, qtImpl } = saved);
          qtCalls = saved.qtCalls; bmChanCalls = saved.bmChanCalls; bmLamCalls = saved.bmLamCalls; bmKhoaCalls = saved.bmKhoaCalls;
        }
      }

      // 13. Cộng Xu: slot rendering, exact BM/QT contract, slot isolation, PIN/auth/Origin/input/overflow/stale/double-submit/session-bound replay protection
      {
        const extractXuForm = (html, slotIdx) => {
          const re = new RegExp(
            `<input type="hidden" name="action" value="xu">` +
            `<input type="hidden" name="ten" value="([^"]*)">` +
            `<input type="hidden" name="o" value="${slotIdx}">` +
            `<input type="hidden" name="tenNv" value="([^"]*)">` +
            `<input type="hidden" name="xuHienTai" value="([^"]*)">` +
            `<input type="hidden" name="xuToken" value="([^"]*)">`
          );
          const m = html.match(re);
          assert.ok(m, `Expected Xu form for slot ${slotIdx}`);
          const decode = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
          return { ten: decode(m[1]), o: String(slotIdx), tenNv: decode(m[2]), xuHienTai: m[3], xuToken: m[4] };
        };

        tkMap.player1 = {
          ten: 'player1',
          admin: false,
          nv: [
            { name: '<TieuLong>', lvl: 50, xu: 1200 },
            null,
            { name: 'MoiTao', lvl: 1 },
          ],
        };
        let currentAdminPhien = 'sess-admin-1';
        tkPhienImpl = () => ({ ten: 'admin_root', admin: true, batDoiMk: false, phien: currentAdminPhien });

        const timRes = await request({ method: 'POST', reqPath: `${ROUTE_PATH}?muc=xu`, headers: levelHeaders, body: 'action=tim&ten=player1' });
        assert.equal(timRes.status, 200);
        assert.match(timRes.body, /<a class="nav-link" href="\/admin\/tao-tai-khoan\?muc=xu" aria-current="page">Cộng Xu<\/a>/);
        assert.match(timRes.body, /<section class="panel panel-player panel-xu"/);
        assert.doesNotMatch(timRes.body, /<section class="panel[^"]*(panel-create|panel-cap|panel-dn)|name="lv"/);
        assert.match(timRes.body, /1\.200 Xu/);
        assert.match(timRes.body, /0 Xu/);
        assert.match(timRes.body, /id="xu-0"/);
        assert.match(timRes.body, /id="xu-2"/);

        const slot0Form = extractXuForm(timRes.body, 0);
        const slot2Form = extractXuForm(timRes.body, 2);
        assert.equal(slot0Form.xuHienTai, '1200');
        assert.equal(slot2Form.xuHienTai, '0');
        assert.notEqual(slot0Form.xuToken, slot2Form.xuToken);

        // Unauthorized / Origin / admin target / bad inputs must not invoke BM or QT
        qtCalls = []; bmLamCalls = []; bmChanCalls = []; bmKhoaCalls = [];
        const callOrder = [];
        bmLamImpl = (actor, payload, ctx) => { callOrder.push('lam'); bmLamCalls.push({ actor, payload, ctx }); };
        bmChanImpl = () => { callOrder.push('chan'); return null; };
        qtImpl = (cmd, actor, payload, ctx) => {
          callOrder.push('qt');
          qtCalls.push({ cmd, actor, payload, ctx });
          const targetSlot = tkMap[payload.ten].nv[payload.o];
          targetSlot.xu = (targetSlot.xu | 0) + payload.xu;
          return { msg: `Đã gửi quà cho ${targetSlot.name}`, ds: [`${payload.xu} Xu`] };
        };

        const badOriginXu = await request({
          method: 'POST',
          headers: Object.assign({}, levelHeaders, { origin: 'https://evil.example' }),
          body: new URLSearchParams(Object.assign({}, slot0Form, { action: 'xu', xu: '500', mk2: '123456' })).toString(),
        });
        assert.equal(badOriginXu.status, 403);

        tkPhienImpl = () => ({ ten: 'admin_root', admin: true, batDoiMk: true, phien: currentAdminPhien });
        const batDoiMkXu = await request({
          method: 'POST',
          headers: levelHeaders,
          body: new URLSearchParams(Object.assign({}, slot0Form, { action: 'xu', xu: '500', mk2: '123456' })).toString(),
        });
        assert.equal(batDoiMkXu.status, 403);
        tkPhienImpl = () => ({ ten: 'admin_root', admin: true, batDoiMk: false, phien: currentAdminPhien });

        for (const badXu of ['0', '-5', '1.5', '1000001', 'abc']) {
          const rBad = await request({
            method: 'POST',
            headers: levelHeaders,
            body: new URLSearchParams(Object.assign({}, slot0Form, { action: 'xu', xu: badXu, mk2: '123456' })).toString(),
          });
          assert.equal(rBad.status, 400);
        }

        // Extra field rejected
        const rExtraField = await request({
          method: 'POST',
          headers: levelHeaders,
          body: new URLSearchParams(Object.assign({}, slot0Form, { action: 'xu', xu: '500', mk2: '123456', gold: '999' })).toString(),
        });
        assert.equal(rExtraField.status, 400);

        // Target admin rejected
        const rTargetAdmin = await request({
          method: 'POST',
          headers: levelHeaders,
          body: new URLSearchParams({ action: 'xu', ten: 'admin_root', o: '0', tenNv: 'GM', xuHienTai: '0', xuToken: slot0Form.xuToken, xu: '100', mk2: '123456' }).toString(),
        });
        assert.equal(rTargetAdmin.status, 403);

        // Overflow above 2147483647 rejected
        tkMap.player1.nv[0].xu = 2147483000;
        const timNearMax = await request({ method: 'POST', reqPath: `${ROUTE_PATH}?muc=xu`, headers: levelHeaders, body: 'action=tim&ten=player1' });
        const nearMaxForm = extractXuForm(timNearMax.body, 0);
        const rOverflow = await request({
          method: 'POST',
          headers: levelHeaders,
          body: new URLSearchParams(Object.assign({}, nearMaxForm, { action: 'xu', xu: '700', mk2: '123456' })).toString(),
        });
        assert.equal(rOverflow.status, 400);
        assert.match(rOverflow.body, /<section class="panel panel-player panel-xu"/);
        assert.equal(qtCalls.length, 0);

        // Reset slot 0 balance to 1200 and verify stale token from near-max is rejected as stale balance (409)
        tkMap.player1.nv[0].xu = 1200;
        const rStaleBal = await request({
          method: 'POST',
          headers: levelHeaders,
          body: new URLSearchParams(Object.assign({}, nearMaxForm, { action: 'xu', xu: '500', mk2: '123456' })).toString(),
        });
        assert.equal(rStaleBal.status, 409);

        // Stale character name in slot rejected
        const timFresh = await request({ method: 'POST', reqPath: `${ROUTE_PATH}?muc=xu`, headers: levelHeaders, body: 'action=tim&ten=player1' });
        const freshSlot0Form = extractXuForm(timFresh.body, 0);
        const freshSlot2Form = extractXuForm(timFresh.body, 2);
        tkMap.player1.nv[0].name = 'RenamedChar';
        const rStaleName = await request({
          method: 'POST',
          headers: levelHeaders,
          body: new URLSearchParams(Object.assign({}, freshSlot0Form, { action: 'xu', xu: '500', mk2: '123456' })).toString(),
        });
        assert.equal(rStaleName.status, 409);
        tkMap.player1.nv[0].name = '<TieuLong>';
        assert.equal(qtCalls.length, 0);

        // Wrong PIN preserves retry form and does NOT consume the valid one-time token
        bmLamImpl = () => { const e = new Error('Sai mã khóa 2 888888'); e.code = 403; throw e; };
        const rWrongPinXu = await request({
          method: 'POST',
          headers: levelHeaders,
          body: new URLSearchParams(Object.assign({}, freshSlot0Form, { action: 'xu', xu: '500', mk2: '888888' })).toString(),
        });
        assert.equal(rWrongPinXu.status, 403);
        assert.equal(bmKhoaCalls.length, 1);
        assert.doesNotMatch(rWrongPinXu.body, /888888/);
        assert.equal(qtCalls.length, 0);

        // Valid grant succeeds on ONLY slot 0 (slot 2 untouched), calls BM.lam -> BM.chan('/api/quan-tri/qua') -> QT.lam('qua') -> BM.khoaTrang
        bmLamCalls = []; bmChanCalls = []; bmKhoaCalls = []; callOrder.length = 0;
        bmLamImpl = (actor, payload, ctx) => { callOrder.push('lam'); bmLamCalls.push({ actor, payload, ctx }); };
        const okXuBody = new URLSearchParams(Object.assign({}, freshSlot0Form, { action: 'xu', xu: '500', mk2: '123456' })).toString();
        const rOkXu = await request({ method: 'POST', headers: levelHeaders, body: okXuBody });
        assert.equal(rOkXu.status, 200);
        assert.match(rOkXu.body, /<a class="nav-link" href="\/admin\/tao-tai-khoan\?muc=xu" aria-current="page">Cộng Xu<\/a>/);
        assert.match(rOkXu.body, /<section class="panel panel-player panel-xu"/);
        assert.deepEqual(callOrder, ['lam', 'chan', 'qt']);
        assert.equal(bmLamCalls[0].payload.viec, 'mo');
        assert.equal(bmLamCalls[0].payload.mk, '123456');
        assert.deepEqual(bmChanCalls, [{
          actor: { ten: 'admin_root', admin: true, batDoiMk: false, phien: 'sess-admin-1' },
          trang: bmLamCalls[0].ctx.trang,
          route: '/api/quan-tri/qua',
          method: 'POST',
          body: { ten: 'player1', o: 0, xu: 500 },
        }]);
        assert.deepEqual(qtCalls, [{
          cmd: 'qua',
          actor: { ten: 'admin_root', admin: true, batDoiMk: false, phien: 'sess-admin-1' },
          payload: { ten: 'player1', o: 0, xu: 500 },
          ctx: {},
        }]);
        assert.deepEqual(bmKhoaCalls, [{ tenAdmin: 'admin_root', trang: bmLamCalls[0].ctx.trang }]);
        assert.equal(tkMap.player1.nv[0].xu, 1700);
        assert.equal(tkMap.player1.nv[2].xu, undefined);
        assert.match(rOkXu.body, /1\.700 Xu/);
        assert.doesNotMatch(rOkXu.body, /123456/);

        // Replay blocked EVEN IF player spends Xu back down to original 1200 balance!
        tkMap.player1.nv[0].xu = 1200;
        const rReplayAfterSpend = await request({ method: 'POST', headers: levelHeaders, body: okXuBody });
        assert.equal(rReplayAfterSpend.status, 409);
        assert.equal(qtCalls.length, 1);

        // Token bound to admin session (phien) and slot: other admin session or other slot rejected
        currentAdminPhien = 'sess-admin-2';
        const rCrossSession = await request({
          method: 'POST',
          headers: levelHeaders,
          body: new URLSearchParams(Object.assign({}, freshSlot2Form, { action: 'xu', xu: '100', mk2: '123456' })).toString(),
        });
        assert.equal(rCrossSession.status, 409);
        assert.equal(qtCalls.length, 1);
        currentAdminPhien = 'sess-admin-1';

        const rCrossSlot = await request({
          method: 'POST',
          headers: levelHeaders,
          body: new URLSearchParams(Object.assign({}, freshSlot2Form, { action: 'xu', o: '0', tenNv: '<TieuLong>', xuHienTai: '1200', xu: '100', mk2: '123456' })).toString(),
        });
        assert.equal(rCrossSlot.status, 409);
        assert.equal(qtCalls.length, 1);

        // Expired token rejected
        nowMs += XU_TOKEN_TTL_MS + 1;
        const rExpired = await request({
          method: 'POST',
          headers: levelHeaders,
          body: new URLSearchParams(Object.assign({}, freshSlot2Form, { action: 'xu', xu: '100', mk2: '123456' })).toString(),
        });
        assert.equal(rExpired.status, 409);
        assert.equal(qtCalls.length, 1);

        // Corrupted stored negative Xu rejected
        tkMap.player1.nv[0].xu = -10;
        const rNegStored = await request({ method: 'POST', reqPath: `${ROUTE_PATH}?muc=xu`, headers: levelHeaders, body: 'action=tim&ten=player1' });
        assert.equal(rNegStored.status, 409);
        assert.match(rNegStored.body, /<section class="panel panel-player panel-xu"/);
      }

      // 14. Cấp Hoàng Kim (Bộ Định Nghiệp + 1 trang bị): own-slot render, auth/Origin/field/PIN/catalogue/replay/session-isolation, exact QT payload
      {
        const extractDnToken = (html) => {
          const m = html.match(/<input type="hidden" name="action" value="dinh-nghiep"><input type="hidden" name="dnToken" value="([^"]*)">/);
          assert.ok(m, 'Expected dnToken hidden input');
          return m[1];
        };

        tkMap.admin_root = {
          ten: 'admin_root',
          admin: true,
          nv: [
            { name: '<GMMain>', lvl: 200 },
            null,
            { name: 'GMAlt', lvl: 10 },
          ],
        };
        let dnPhien = 'dn-sess-1';
        tkPhienImpl = () => ({ ten: 'admin_root', admin: true, batDoiMk: false, phien: dnPhien });

        // GET ?muc=hoang-kim renders ONLY Cấp Hoàng Kim panel with own occupied slots + escaped Hoàng Kim catalog dropdown
        const dnGet = await request({
          reqPath: `${ROUTE_PATH}?muc=hoang-kim`,
          headers: { 'x-volam-admin-proxy': validSecret, 'x-userinfo': validUserInfo },
        });
        assert.equal(dnGet.status, 200);
        assert.match(dnGet.body, /<a class="nav-link" href="\/admin\/tao-tai-khoan\?muc=hoang-kim" aria-current="page">Cấp đồ Hoàng Kim<\/a>/);
        assert.match(dnGet.body, /<li class="nav-gear"><details open>\s*<summary class="nav-link">Cấp đồ<\/summary>/);
        assert.match(dnGet.body, /Cấp Hoàng Kim/);
        assert.match(dnGet.body, /id="dn-slot" name="o"/);
        assert.match(dnGet.body, /id="dn-item" name="hkChoice"/);
        assert.match(dnGet.body, /<option value="set:dinhNghiep" selected>Bộ Định Nghiệp \(6 món\)<\/option>/);
        assert.match(dnGet.body, /<optgroup label="Bộ Hoàng Kim \(nhận trọn bộ\)"><option value="set:anBang">Bộ An Bang \(4 món\)<\/option><option value="set:dinhQuoc">Bộ Định Quốc \(5 món\)<\/option><option value="set:docCoCauBai">Độc Cô Cầu Bại \(2 món\)<\/option><option value="set:hiepCot">Bộ Hiệp Cốt \(4 món\)<\/option><option value="set:nhuTinh">Bộ Nhu Tình \(4 món\)<\/option><option value="set:nhuTinhCucPham">Bộ Nhu Tình \[Cực phẩm\] \(4 món\)<\/option><option value="set:thienHoangLong">Bộ Thiên Hoàng Long \(9 món\)<\/option><option value="set:kimPhong">Bộ Kim Phong \(9 món\)<\/option><option value="set:hongAnh">Bộ Hồng Ảnh \(4 món\)<\/option><\/optgroup>/);
        assert.match(dnGet.body, /<optgroup label="Trang bị Hoàng Kim \(1 món\)"><option value="hk:148">.*<option value="hk:217">An Bang &lt;Thử&gt; \(hk:217\)<\/option><option value="hk:399">Định Quốc Thanh Sa \(hk:399\)<\/option><\/optgroup>/);
        assert.doesNotMatch(dnGet.body, /set:all|all17|17 món/i);
        assert.match(dnGet.body, /1 lượt/);
        assert.match(dnGet.body, /đủ chỗ trống/);
        assert.match(dnGet.body, /<option value="0">Ô 1: &lt;GMMain&gt; \(Cấp 200\)<\/option>/);
        assert.match(dnGet.body, /<option value="2">Ô 3: GMAlt \(Cấp 10\)<\/option>/);
        assert.doesNotMatch(dnGet.body, /TieuLong|MoiTao|<section class="panel[^"]*(panel-create|panel-cap|panel-xu)|id="lookup-ten"/);
        const dnToken1 = extractDnToken(dnGet.body);

        // Preview UI, CSP hash, escaping, bundle membership, real catalog, and JS non-POST toggle checks
        {
          const vm = require('node:vm');
          const dnCsp = dnGet.headers['content-security-policy'] || '';
          assert.match(dnCsp, /img-src 'self'/);
          assert.match(dnCsp, new RegExp(`script-src 'sha256-${HK_PREVIEW_SCRIPT_HASH.replace(/[+/=]/g, '\\$&')}'`));
          assert.doesNotMatch(dnCsp, /unsafe-inline|unsafe-eval|data:/);

          const scriptMatches = dnGet.body.match(/<script>([\s\S]*?)<\/script>/g) || [];
          assert.equal(scriptMatches.length, 1);
          assert.equal(scriptMatches[0], HK_PREVIEW_SCRIPT_TAG);
          assert.doesNotMatch(scriptMatches[0], /fetch\(|XMLHttpRequest|sendBeacon|\.submit\(|requestSubmit|innerHTML|outerHTML|insertAdjacentHTML|createElement/);

          const previewIdx = dnGet.body.indexOf('id="hk-preview"');
          const selectIdx = dnGet.body.indexOf('id="dn-item"');
          const mk2Idx = dnGet.body.indexOf('id="dn-mk2"');
          assert.ok(selectIdx > 0 && previewIdx > selectIdx && mk2Idx > previewIdx);

          const previewHtml = dnGet.body.slice(previewIdx, mk2Idx);
          assert.doesNotMatch(previewHtml, /\sstyle=/i);
          assert.match(previewHtml, /<div class="hk-preview-card" data-hk-choice="set:dinhNghiep">/);
          assert.match(previewHtml, /<div class="hk-preview-card" data-hk-choice="set:anBang" hidden>/);
          assert.match(previewHtml, /<div class="hk-preview-card" data-hk-choice="hk:217" hidden>/);
          assert.doesNotMatch(previewHtml, /An Bang <Thử>/);
          assert.match(previewHtml, /An Bang &lt;Thử&gt;/);

          // Missing bundle members in fakeHoangKim (e.g. hk:218..220 in set:anBang) stay explicitly listed as unavailable
          const anBangStart = previewHtml.indexOf('data-hk-choice="set:anBang"');
          const dinhQuocStart = previewHtml.indexOf('data-hk-choice="set:dinhQuoc"');
          const anBangPreview = previewHtml.slice(anBangStart, dinhQuocStart);
          assert.equal((anBangPreview.match(/<details class="hk-bundle-item/g) || []).length, 4);
          assert.match(anBangPreview, /hk:218[\s\S]*Không có trong danh mục máy chủ/);

          // Execute inline script with vm mock to verify toggle behavior and zero POST/network/mutation
          const blockNodes = ['set:dinhNghiep', 'set:anBang', 'hk:217', 'hk:399'].map((val) => ({
            hidden: val !== 'set:dinhNghiep',
            getAttribute: (attr) => (attr === 'data-hk-choice' ? val : null),
          }));
          let changeHandler = null;
          const selectNode = {
            value: 'set:dinhNghiep',
            addEventListener: (ev, fn) => {
              if (ev === 'change') changeHandler = fn;
            },
          };
          const previewNode = { querySelectorAll: () => blockNodes };
          vm.runInNewContext(HK_PREVIEW_SCRIPT, {
            document: {
              getElementById: (id) => (id === 'dn-item' ? selectNode : (id === 'hk-preview' ? previewNode : null)),
            },
          });
          assert.equal(typeof changeHandler, 'function');
          assert.deepEqual(blockNodes.map((n) => n.hidden), [false, true, true, true]);
          selectNode.value = 'hk:217';
          changeHandler();
          assert.deepEqual(blockNodes.map((n) => n.hidden), [true, true, false, true]);
          assert.equal(selectNode.value, 'hk:217');
          selectNode.value = 'set:anBang';
          changeHandler();
          assert.deepEqual(blockNodes.map((n) => n.hidden), [true, false, true, true]);

          // Real catalog checks (representative singles + exact bundle memberships/sizes)
          const savedHkLoader = hkLoaderImpl;
          try {
            const realCatalog = require('./src/game/hoang-kim.json');
            hkLoaderImpl = () => realCatalog;
            const realGet = await request({
              reqPath: `${ROUTE_PATH}?muc=hoang-kim`,
              headers: { 'x-volam-admin-proxy': validSecret, 'x-userinfo': validUserInfo },
            });
            assert.equal(realGet.status, 200);
            for (let id = 148; id <= 220; id++) {
              if (realCatalog.items.some((it) => it.k === `hk:${id}`)) assert.ok(realGet.body.includes(`value="hk:${id}"`), `missing catalog option hk:${id}`);
            }
            const longDaiStart = realGet.body.indexOf('data-hk-choice="hk:169"');
            const longDaiEnd = realGet.body.indexOf('<div class="hk-preview-card"', longDaiStart + 10);
            const longDai = realGet.body.slice(longDaiStart, longDaiEnd);
            assert.match(longDai, /Long Đài/);
            assert.match(longDai, /cap08-3/);
            assert.match(longDai, /60/);
            const rPrevStart = realGet.body.indexOf('id="hk-preview"');
            const rMk2Start = realGet.body.indexOf('id="dn-mk2"');
            const rPrev = realGet.body.slice(rPrevStart, rMk2Start);

            // Representative single hk:187 (icon, name, req, ranges)
            const s187Start = rPrev.indexOf('data-hk-choice="hk:187"');
            const s188Start = rPrev.indexOf('data-hk-choice="hk:188"');
            const s187 = rPrev.slice(s187Start, s188Start);
            assert.match(s187, /src="\/assets\/web\/icon\/item\/equip\/armor\/obj-ma-cloth11-3\.png"/);
            assert.match(s187, /Hiệp Cốt Thiết Huyết Sam/);
            assert.match(s187, /40/);
            assert.match(s187, /50/);
            assert.match(s187, /Nam/);
            assert.match(s187, /\+?120 ~ \+?200/);
            assert.match(s187, /-?40 ~ -?50/);

            // Representative single hk:194 (negative-to-positive range) and hk:419 (fixed energy_v)
            const s194Start = rPrev.indexOf('data-hk-choice="hk:194"');
            const s194Next = rPrev.indexOf('<div class="hk-preview-card"', s194Start);
            const s194 = s194Next >= 0 ? rPrev.slice(s194Start, s194Next) : rPrev.slice(s194Start);
            assert.match(s194, /-50 ~ \+?50/);
            assert.match(s194, /\+?15 ~ \+?25/);
            const s419Start = rPrev.indexOf('data-hk-choice="hk:419"');
            const s419Next = rPrev.indexOf('<div class="hk-preview-card"', s419Start);
            const s419 = s419Next >= 0 ? rPrev.slice(s419Start, s419Next) : rPrev.slice(s419Start);
            assert.match(s419, /Nội công: \+24 điểm/);

            // Exact bundle membership/size for Định Nghiệp and all HK_BUNDLE_SETS
            const allBundles = [
              { choice: DN_SET_CHOICE, ks: DN_EXPECTED_KS },
              ...HK_BUNDLE_SETS,
            ];
            for (const b of allBundles) {
              const bStart = rPrev.indexOf(`data-hk-choice="${b.choice}"`);
              assert.ok(bStart >= 0, `missing preview block for ${b.choice}`);
              const nextCard = rPrev.indexOf('<div class="hk-preview-card"', bStart + 10);
              const bSlice = nextCard >= 0 ? rPrev.slice(bStart, nextCard) : rPrev.slice(bStart);
              assert.equal((bSlice.match(/<details class="hk-bundle-item/g) || []).length, b.ks.length);
              for (const k of b.ks) {
                assert.ok(bSlice.includes(`>${k}<`), `bundle ${b.choice} missing member ${k}`);
              }
            }

            // Invalid icon rejection, escaping, skips, gold fallback, extGold, special attributes, and selected non-default choice visibility
            const synthCatalog = {
              items: [
                { k: 'hk:9001', n: 'Áo <XSS>', s: 0, ic: '../escape.png' },
                { k: 'hk:9002', n: 'Nhẫn Java', s: 1, ic: 'javascript:alert(1)' },
                { k: 'hk:9003', n: 'Đao Data', s: 2, ic: 'data:image/png;base64,AAA' },
                { k: 'hk:9004', n: 'Kiếm SVG', s: 3, ic: 'item/equip/sword.svg' },
                { k: 'hk:9005', n: 'Giày Hợp Lệ', s: 4, ic: 'item/equip/shoes/valid-1.png' },
              ],
              base: {
                'hk:9001': {
                  req: [['requirelevel', 80], ['requireseries', 0], ['requiremenpai', 3], ['requiresex', 1]],
                  goldRanges: [],
                  gold: [['allskill_v', 1, 318], ['block_rate', 12], ['skill_enhance', 15], ['stuntimereduce_p', 25]],
                  extGold: [['energy_v', 30], ['unknown_attr_x<1>', 99]],
                },
              },
            };
            const synthOpts = listHoangKimCatalogOptions(() => synthCatalog);
            assert.equal(synthOpts[0].iconUrl, '');
            assert.equal(synthOpts[1].iconUrl, '');
            assert.equal(synthOpts[2].iconUrl, '');
            assert.equal(synthOpts[3].iconUrl, '');
            assert.equal(synthOpts[4].iconUrl, '/assets/web/icon/item/equip/shoes/valid-1.png');
            const synthHtml = renderHoangKimPanel({
              adminTen: 'gm_test',
              ownChars: [{ o: 0, name: 'GMMain', lvl: 200 }],
              dnToken: 'tok_test_1234567890',
              selectedDnSlot: '0',
              hkOptions: synthOpts,
              selectedHkChoice: 'hk:9001',
            });
            assert.doesNotMatch(synthHtml, /<img[^>]+(escape\.png|javascript:|data:|sword\.svg)/);
            assert.match(synthHtml, /src="\/assets\/web\/icon\/item\/equip\/shoes\/valid-1\.png"/);
            assert.doesNotMatch(synthHtml, /requireseries|requiremenpai|Áo <XSS>|unknown_attr_x<1>/);
            assert.match(synthHtml, /Áo &lt;XSS&gt;/);
            assert.match(synthHtml, /Nữ/);
            assert.match(synthHtml, /Kỹ năng #318: \+1 cấp \(chỉ cộng nếu đã học\)/);
            assert.match(synthHtml, /Tỉ lệ đỡ đòn: \+12%/);
            assert.match(synthHtml, /Tăng sát thương kỹ năng: \+15%/);
            assert.match(synthHtml, /Thời gian choáng: -25%/);
            assert.match(synthHtml, /Thuộc tính Hoàng Kim mở rộng.*Nội công: \+30 điểm/);
            assert.match(synthHtml, /unknown_attr_x&lt;1&gt;: 99/);
            assert.match(synthHtml, /<div class="hk-preview-card" data-hk-choice="set:dinhNghiep" hidden>/);
            assert.match(synthHtml, /<div class="hk-preview-card" data-hk-choice="hk:9001">/);
          } finally {
            hkLoaderImpl = savedHkLoader;
          }
        }

        // Regular create POST stays on tao view (does not render dn-slot)
        qtImpl = (cmd, actor, payload, ctx) => {
          qtCalls.push({ cmd, actor, payload, ctx });
          return { msg: `Đã tạo tài khoản ${payload.ten}` };
        };
        const createAfterDn = await request({
          method: 'POST',
          headers: levelHeaders,
          body: new URLSearchParams({ ten: 'nguoi_choi2', mk: 'MatKhauTam!1234', chu: '' }).toString(),
        });
        assert.equal(createAfterDn.status, 200);
        assert.match(createAfterDn.body, /<section class="panel panel-create"/);
        assert.doesNotMatch(createAfterDn.headers['content-security-policy'] || '', /script-src|img-src/);
        assert.doesNotMatch(createAfterDn.body, /<script/i);
        assert.doesNotMatch(createAfterDn.body, /id="dn-slot" name="o"/);

        // Unauthorized / batDoiMk hides own slots in hoang-kim view and rejects POST (staying in hoang-kim view)
        tkPhienImpl = () => ({ ten: 'admin_root', admin: true, batDoiMk: true, phien: dnPhien });
        const dnGetLocked = await request({
          reqPath: `${ROUTE_PATH}?muc=hoang-kim`,
          headers: { 'x-volam-admin-proxy': validSecret, 'x-userinfo': validUserInfo },
        });
        assert.equal(dnGetLocked.status, 200);
        assert.match(dnGetLocked.body, /<section class="panel panel-dn"/);
        assert.doesNotMatch(dnGetLocked.body, /id="dn-slot"/);
        const dnPostLocked = await request({
          method: 'POST',
          headers: levelHeaders,
          body: new URLSearchParams({ action: 'dinh-nghiep', o: '0', mk2: '123456', dnToken: dnToken1 }).toString(),
        });
        assert.equal(dnPostLocked.status, 403);
        assert.match(dnPostLocked.body, /<section class="panel panel-dn"/);
        tkPhienImpl = () => ({ ten: 'admin_root', admin: true, batDoiMk: false, phien: dnPhien });

        // Bad Origin / extra field (ten/mon) / empty slot rejected with no BM or QT calls
        qtCalls = []; bmLamCalls = []; bmChanCalls = []; bmKhoaCalls = [];
        const callOrder = [];
        bmLamImpl = (actor, payload, ctx) => { callOrder.push('lam'); bmLamCalls.push({ actor, payload, ctx }); };
        bmChanImpl = () => { callOrder.push('chan'); return null; };
        qtImpl = (cmd, actor, payload, ctx) => {
          callOrder.push('qt');
          qtCalls.push({ cmd, actor, payload, ctx });
          return { msg: 'Đã cấp bộ Định Nghiệp thành công', ds: ['6 món Định Nghiệp'] };
        };

        const rBadOriginDn = await request({
          method: 'POST',
          headers: Object.assign({}, levelHeaders, { origin: 'https://evil.example' }),
          body: new URLSearchParams({ action: 'dinh-nghiep', o: '0', mk2: '123456', dnToken: dnToken1 }).toString(),
        });
        assert.equal(rBadOriginDn.status, 403);

        const rExtraTarget = await request({
          method: 'POST',
          headers: levelHeaders,
          body: new URLSearchParams({ action: 'dinh-nghiep', o: '0', mk2: '123456', dnToken: dnToken1, ten: 'player1' }).toString(),
        });
        assert.equal(rExtraTarget.status, 400);

        const rEmptyOwnSlot = await request({
          method: 'POST',
          headers: levelHeaders,
          body: new URLSearchParams({ action: 'dinh-nghiep', o: '1', mk2: '123456', dnToken: dnToken1 }).toString(),
        });
        assert.equal(rEmptyOwnSlot.status, 404);
        assert.equal(bmLamCalls.length, 0);
        assert.equal(qtCalls.length, 0);

        // Missing/bad catalogue fails cleanly before BM/QT and does NOT consume token
        hkLoaderImpl = () => ({ items: [{ k: 'hk:148', s: 0, bo: 'dinhNghiep' }] });
        const rBadCatalogue = await request({
          method: 'POST',
          headers: levelHeaders,
          body: new URLSearchParams({ action: 'dinh-nghiep', o: '0', mk2: '123456', dnToken: dnToken1 }).toString(),
        });
        assert.equal(rBadCatalogue.status, 500);
        assert.equal(bmLamCalls.length, 0);
        assert.equal(qtCalls.length, 0);
        hkLoaderImpl = () => fakeHoangKim;

        // Wrong MK2 does not call QT, does not echo PIN, still unlocks page, and does NOT consume token
        bmLamImpl = () => { const e = new Error('Sai mã khóa 2 777777'); e.code = 403; throw e; };
        const rWrongPinDn = await request({
          method: 'POST',
          headers: levelHeaders,
          body: new URLSearchParams({ action: 'dinh-nghiep', o: '0', mk2: '777777', dnToken: dnToken1 }).toString(),
        });
        assert.equal(rWrongPinDn.status, 403);
        assert.equal(bmKhoaCalls.length, 1);
        assert.equal(qtCalls.length, 0);
        assert.doesNotMatch(rWrongPinDn.body, /777777/);
        const dnTokenAfterWrongPin = extractDnToken(rWrongPinDn.body);

        // Cross-session token rejected
        dnPhien = 'dn-sess-2';
        bmLamImpl = (actor, payload, ctx) => { callOrder.push('lam'); bmLamCalls.push({ actor, payload, ctx }); };
        const rCrossSessDn = await request({
          method: 'POST',
          headers: levelHeaders,
          body: new URLSearchParams({ action: 'dinh-nghiep', o: '0', mk2: '123456', dnToken: dnToken1 }).toString(),
        });
        assert.equal(rCrossSessDn.status, 409);
        assert.equal(qtCalls.length, 0);
        dnPhien = 'dn-sess-1';

        // Success: exact BM.lam -> BM.chan -> QT.lam('qua', admin, { ten: admin.ten, o, mon }, {}), BM.khoaTrang in finally, receipt keeps panel accessible
        bmLamCalls = []; bmChanCalls = []; bmKhoaCalls = []; callOrder.length = 0;
        const okDnBody = new URLSearchParams({ action: 'dinh-nghiep', o: '2', mk2: '123456', dnToken: dnTokenAfterWrongPin }).toString();
        const rOkDn = await request({ method: 'POST', headers: levelHeaders, body: okDnBody });
        assert.equal(rOkDn.status, 200);
        assert.deepEqual(callOrder, ['lam', 'chan', 'qt']);
        assert.equal(bmLamCalls[0].payload.viec, 'mo');
        assert.equal(bmLamCalls[0].payload.mk, '123456');
        const expectedMon = [
          { k: 'hk:148', he: 0, dong: 0 },
          { k: 'hk:149', he: 4, dong: 0 },
          { k: 'hk:150', he: 3, dong: 0 },
          { k: 'hk:151', he: 1, dong: 0 },
          { k: 'hk:152', he: 2, dong: 0 },
          { k: 'hk:153', he: 2, dong: 0 },
        ];
        assert.deepEqual(bmChanCalls, [{
          actor: { ten: 'admin_root', admin: true, batDoiMk: false, phien: 'dn-sess-1' },
          trang: bmLamCalls[0].ctx.trang,
          route: '/api/quan-tri/qua',
          method: 'POST',
          body: { ten: 'admin_root', o: 2, mon: expectedMon },
        }]);
        assert.deepEqual(qtCalls, [{
          cmd: 'qua',
          actor: { ten: 'admin_root', admin: true, batDoiMk: false, phien: 'dn-sess-1' },
          payload: { ten: 'admin_root', o: 2, mon: expectedMon },
          ctx: {},
        }]);
        assert.deepEqual(bmKhoaCalls, [{ tenAdmin: 'admin_root', trang: bmLamCalls[0].ctx.trang }]);
        assert.match(rOkDn.body, /<a class="nav-link" href="\/admin\/tao-tai-khoan\?muc=hoang-kim" aria-current="page">Cấp đồ Hoàng Kim<\/a>/);
        assert.match(rOkDn.body, /Cấp Hoàng Kim/);
        assert.match(rOkDn.body, /id="dn-slot" name="o"/);
        assert.match(rOkDn.body, /<option value="2" selected>/);
        assert.doesNotMatch(rOkDn.body, /123456|<section class="panel[^"]*(panel-create|panel-cap|panel-xu)/);

        // Replay of consumed token rejected with no mutation
        const rReplayDn = await request({ method: 'POST', headers: levelHeaders, body: okDnBody });
        assert.equal(rReplayDn.status, 409);
        assert.equal(qtCalls.length, 1);

        // Single selected Hoàng Kim item: invalid/unknown key rejected without BM/QT or consuming token; valid item granted via QT.lam('qua', ...)
        const dnTokenSingle = extractDnToken(rOkDn.body);
        bmLamCalls = []; bmChanCalls = []; bmKhoaCalls = []; qtCalls = []; callOrder.length = 0;

        const rBadShapeHk = await request({
          method: 'POST',
          headers: levelHeaders,
          body: new URLSearchParams({ action: 'dinh-nghiep', o: '0', mk2: '123456', dnToken: dnTokenSingle, hkChoice: 'bad-key' }).toString(),
        });
        assert.equal(rBadShapeHk.status, 400);
        assert.equal(bmLamCalls.length, 0);
        assert.equal(qtCalls.length, 0);

        const rUnknownHk = await request({
          method: 'POST',
          headers: levelHeaders,
          body: new URLSearchParams({ action: 'dinh-nghiep', o: '0', mk2: '123456', dnToken: dnTokenSingle, hkChoice: 'hk:99999' }).toString(),
        });
        assert.equal(rUnknownHk.status, 400);
        assert.equal(bmLamCalls.length, 0);
        assert.equal(qtCalls.length, 0);

        // Token preserved after invalid item rejections; valid selected item succeeds
        qtImpl = (cmd, actor, payload, ctx) => {
          callOrder.push('qt');
          qtCalls.push({ cmd, actor, payload, ctx });
          return { msg: 'Đã cấp An Bang <Thử> cho <GMMain>' };
        };
        const rOkSingleHk = await request({
          method: 'POST',
          headers: levelHeaders,
          body: new URLSearchParams({ action: 'dinh-nghiep', o: '0', mk2: '123456', dnToken: dnTokenSingle, hkChoice: 'hk:217' }).toString(),
        });
        assert.equal(rOkSingleHk.status, 200);
        assert.deepEqual(callOrder, ['lam', 'chan', 'qt']);
        assert.deepEqual(bmChanCalls, [{
          actor: { ten: 'admin_root', admin: true, batDoiMk: false, phien: 'dn-sess-1' },
          trang: bmLamCalls[0].ctx.trang,
          route: '/api/quan-tri/qua',
          method: 'POST',
          body: { ten: 'admin_root', o: 0, mon: [{ k: 'hk:217', he: 4, dong: 0 }] },
        }]);
        assert.deepEqual(qtCalls, [{
          cmd: 'qua',
          actor: { ten: 'admin_root', admin: true, batDoiMk: false, phien: 'dn-sess-1' },
          payload: { ten: 'admin_root', o: 0, mon: [{ k: 'hk:217', he: 4, dong: 0 }] },
          ctx: {},
        }]);
        assert.deepEqual(bmKhoaCalls, [{ tenAdmin: 'admin_root', trang: bmLamCalls[0].ctx.trang }]);
        assert.match(rOkSingleHk.body, /<option value="hk:217" selected>/);
        assert.match(rOkSingleHk.body, /<a class="nav-link" href="\/admin\/tao-tai-khoan\?muc=hoang-kim" aria-current="page">Cấp đồ Hoàng Kim<\/a>/);
        assert.doesNotMatch(rOkSingleHk.body, /123456/);

        // Hoàng Kim full-set bundles: incomplete catalog rejects without partial grant or token consume; complete catalog grants exact batch IDs with canonical he/dong=0 via single BM/QT call
        const prevHkLoader = hkLoaderImpl;
        const prevQtImpl = qtImpl;
        try {
          const dnTokenBundle = extractDnToken(rOkSingleHk.body);
          bmLamCalls = []; bmChanCalls = []; bmKhoaCalls = []; qtCalls = []; callOrder.length = 0;

          // Unallowlisted set (no all-17) rejected before BM/QT without consuming token
          const rDisallowedSet = await request({
            method: 'POST',
            headers: levelHeaders,
            body: new URLSearchParams({ action: 'dinh-nghiep', o: '0', mk2: '123456', dnToken: dnTokenBundle, hkChoice: 'set:all17' }).toString(),
          });
          assert.equal(rDisallowedSet.status, 400);
          assert.equal(bmLamCalls.length, 0);
          assert.equal(bmChanCalls.length, 0);
          assert.equal(qtCalls.length, 0);

          // Incomplete catalog (fakeHoangKim lacks hk:218..220) rejects without consuming token or partial grant
          const rIncompleteBundle = await request({
            method: 'POST',
            headers: levelHeaders,
            body: new URLSearchParams({ action: 'dinh-nghiep', o: '0', mk2: '123456', dnToken: dnTokenBundle, hkChoice: 'set:anBang' }).toString(),
          });
          assert.equal(rIncompleteBundle.status, 500);
          assert.equal(bmLamCalls.length, 0);
          assert.equal(bmChanCalls.length, 0);
          assert.equal(qtCalls.length, 0);
          assert.match(rIncompleteBundle.body, /<option value="set:anBang" selected>Bộ An Bang \(4 món\)<\/option>/);

          // Complete scoped catalog fixture (all 6 bundles; Hiệp Cốt / Nhu Tình from real hoang-kim.json)
          const realHkByKey = new Map(require('./src/game/hoang-kim.json').items.map((it) => [it.k, it]));
          const realBundleEntries = (ks) => ks.map((k) => {
            const it = realHkByKey.get(k);
            assert.ok(it, `missing ${k} in src/game/hoang-kim.json`);
            return it;
          });
          const hiepCotEntries = realBundleEntries(['hk:187', 'hk:188', 'hk:189', 'hk:190']);
          const nhuTinhEntries = realBundleEntries(['hk:191', 'hk:192', 'hk:193', 'hk:194']);
          const nhuTinhCpEntries = realBundleEntries(['hk:417', 'hk:418', 'hk:419', 'hk:420']);
          const thienHoangLongEntries = realBundleEntries(['hk:169', 'hk:170', 'hk:171', 'hk:172', 'hk:173', 'hk:174', 'hk:175', 'hk:176', 'hk:177']);
          const kimPhongEntries = realBundleEntries(['hk:178', 'hk:179', 'hk:180', 'hk:181', 'hk:182', 'hk:183', 'hk:184', 'hk:185', 'hk:186']);
          const hongAnhEntries = realBundleEntries(['hk:205', 'hk:206', 'hk:207', 'hk:208']);
          const bundleCatalog = {
            items: [
              ...fakeHoangKim.items,
              { k: 'hk:218', n: 'An Bang Hạng Liên', s: 1 },
              { k: 'hk:219', n: 'An Bang Giới Chỉ 1', s: 2 },
              { k: 'hk:220', n: 'An Bang Giới Chỉ 2', s: 3 },
              { k: 'hk:400', n: 'Định Quốc Hộ Uyển', s: 1 },
              { k: 'hk:401', n: 'Định Quốc Yêu Đái', s: 2 },
              { k: 'hk:402', n: 'Định Quốc Chiến Ngoa', s: 3 },
              { k: 'hk:403', n: 'Định Quốc Giới Chỉ', s: 4 },
              { k: 'hk:4135', n: 'Độc Cô Cầu Bại Kiếm', s: 2 },
              { k: 'hk:4136', n: 'Độc Cô Cầu Bại Nhẫn', s: 4 },
              ...hiepCotEntries,
              ...nhuTinhEntries,
              ...nhuTinhCpEntries,
              ...thienHoangLongEntries,
              ...kimPhongEntries,
              ...hongAnhEntries,
            ],
          };
          hkLoaderImpl = () => bundleCatalog;
          qtImpl = (cmd, actor, payload, ctx) => {
            callOrder.push('qt');
            qtCalls.push({ cmd, actor, payload, ctx });
            return { msg: '', ds: payload.mon.map((m) => m.k) };
          };

          // Bad Origin rejected before BM/QT and does not consume token
          const rBadOriginBundle = await request({
            method: 'POST',
            headers: {
              'x-volam-admin-proxy': validSecret,
              'x-userinfo': validUserInfo,
              origin: 'https://evil.example',
              'content-type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams({ action: 'dinh-nghiep', o: '0', mk2: '123456', dnToken: dnTokenBundle, hkChoice: 'set:anBang' }).toString(),
          });
          assert.ok(rBadOriginBundle.status >= 400 && rBadOriginBundle.status < 500);
          assert.equal(bmLamCalls.length, 0);
          assert.equal(qtCalls.length, 0);

          // Same unconsumed token grants Bộ An Bang (4 món) in one batch
          const anBangBody = new URLSearchParams({ action: 'dinh-nghiep', o: '0', mk2: '123456', dnToken: dnTokenBundle, hkChoice: 'set:anBang' }).toString();
          const rOkAnBang = await request({ method: 'POST', headers: levelHeaders, body: anBangBody });
          assert.equal(rOkAnBang.status, 200);
          const expectedAnBangMon = [
            { k: 'hk:217', he: 4, dong: 0 },
            { k: 'hk:218', he: 1, dong: 0 },
            { k: 'hk:219', he: 2, dong: 0 },
            { k: 'hk:220', he: 3, dong: 0 },
          ];
          assert.deepEqual(callOrder, ['lam', 'chan', 'qt']);
          assert.deepEqual(bmChanCalls, [{
            actor: { ten: 'admin_root', admin: true, batDoiMk: false, phien: 'dn-sess-1' },
            trang: bmLamCalls[0].ctx.trang,
            route: '/api/quan-tri/qua',
            method: 'POST',
            body: { ten: 'admin_root', o: 0, mon: expectedAnBangMon },
          }]);
          assert.deepEqual(qtCalls, [{
            cmd: 'qua',
            actor: { ten: 'admin_root', admin: true, batDoiMk: false, phien: 'dn-sess-1' },
            payload: { ten: 'admin_root', o: 0, mon: expectedAnBangMon },
            ctx: {},
          }]);
          assert.deepEqual(bmKhoaCalls, [{ tenAdmin: 'admin_root', trang: bmLamCalls[0].ctx.trang }]);
          assert.match(rOkAnBang.body, /<option value="set:anBang" selected>Bộ An Bang \(4 món\)<\/option>/);
          assert.doesNotMatch(rOkAnBang.body, /123456/);

          // Replay rejected without mutation
          const rReplayAnBang = await request({ method: 'POST', headers: levelHeaders, body: anBangBody });
          assert.equal(rReplayAnBang.status, 409);
          assert.equal(qtCalls.length, 1);

          // Bộ Định Quốc (5 món) on slot 2
          bmLamCalls = []; bmChanCalls = []; bmKhoaCalls = []; qtCalls = []; callOrder.length = 0;
          const rOkDinhQuoc = await request({
            method: 'POST',
            headers: levelHeaders,
            body: new URLSearchParams({ action: 'dinh-nghiep', o: '2', mk2: '123456', dnToken: extractDnToken(rOkAnBang.body), hkChoice: 'set:dinhQuoc' }).toString(),
          });
          assert.equal(rOkDinhQuoc.status, 200);
          const expectedDinhQuocMon = [
            { k: 'hk:399', he: 0, dong: 0 },
            { k: 'hk:400', he: 1, dong: 0 },
            { k: 'hk:401', he: 2, dong: 0 },
            { k: 'hk:402', he: 3, dong: 0 },
            { k: 'hk:403', he: 4, dong: 0 },
          ];
          assert.deepEqual(callOrder, ['lam', 'chan', 'qt']);
          assert.equal(bmChanCalls.length, 1);
          assert.equal(bmChanCalls[0].route, '/api/quan-tri/qua');
          assert.deepEqual(qtCalls, [{
            cmd: 'qua',
            actor: { ten: 'admin_root', admin: true, batDoiMk: false, phien: 'dn-sess-1' },
            payload: { ten: 'admin_root', o: 2, mon: expectedDinhQuocMon },
            ctx: {},
          }]);
          assert.match(rOkDinhQuoc.body, /<option value="set:dinhQuoc" selected>Bộ Định Quốc \(5 món\)<\/option>/);
          assert.match(rOkDinhQuoc.body, /<option value="2" selected>/);

          // Độc Cô Cầu Bại (2 món)
          bmLamCalls = []; bmChanCalls = []; bmKhoaCalls = []; qtCalls = []; callOrder.length = 0;
          const rOkDocCo = await request({
            method: 'POST',
            headers: levelHeaders,
            body: new URLSearchParams({ action: 'dinh-nghiep', o: '0', mk2: '123456', dnToken: extractDnToken(rOkDinhQuoc.body), hkChoice: 'set:docCoCauBai' }).toString(),
          });
          assert.equal(rOkDocCo.status, 200);
          const expectedDocCoMon = [
            { k: 'hk:4135', he: 2, dong: 0 },
            { k: 'hk:4136', he: 4, dong: 0 },
          ];
          assert.deepEqual(callOrder, ['lam', 'chan', 'qt']);
          assert.equal(bmChanCalls.length, 1);
          assert.equal(bmChanCalls[0].route, '/api/quan-tri/qua');
          assert.deepEqual(qtCalls, [{
            cmd: 'qua',
            actor: { ten: 'admin_root', admin: true, batDoiMk: false, phien: 'dn-sess-1' },
            payload: { ten: 'admin_root', o: 0, mon: expectedDocCoMon },
            ctx: {},
          }]);
          assert.match(rOkDocCo.body, /<option value="set:docCoCauBai" selected>Độc Cô Cầu Bại \(2 món\)<\/option>/);

          // Bộ Hiệp Cốt (4 món), Bộ Nhu Tình (4 món), Bộ Nhu Tình [Cực phẩm] (4 món)
          let prevBundleRes = rOkDocCo;
          for (const tc of [
            { choice: 'set:hiepCot', entries: hiepCotEntries, slot: '0', optRe: /<option value="set:hiepCot" selected>Bộ Hiệp Cốt \(4 món\)<\/option>/ },
            { choice: 'set:nhuTinh', entries: nhuTinhEntries, slot: '2', optRe: /<option value="set:nhuTinh" selected>Bộ Nhu Tình \(4 món\)<\/option>/ },
            { choice: 'set:nhuTinhCucPham', entries: nhuTinhCpEntries, slot: '0', optRe: /<option value="set:nhuTinhCucPham" selected>Bộ Nhu Tình \[Cực phẩm\] \(4 món\)<\/option>/ },
            { choice: 'set:thienHoangLong', entries: thienHoangLongEntries, slot: '2', optRe: /<option value="set:thienHoangLong" selected>Bộ Thiên Hoàng Long \(9 món\)<\/option>/ },
            { choice: 'set:kimPhong', entries: kimPhongEntries, slot: '0', optRe: /<option value="set:kimPhong" selected>Bộ Kim Phong \(9 món\)<\/option>/ },
            { choice: 'set:hongAnh', entries: hongAnhEntries, slot: '2', optRe: /<option value="set:hongAnh" selected>Bộ Hồng Ảnh \(4 món\)<\/option>/ },
          ]) {
            bmLamCalls = []; bmChanCalls = []; bmKhoaCalls = []; qtCalls = []; callOrder.length = 0;
            const rBundle = await request({
              method: 'POST',
              headers: levelHeaders,
              body: new URLSearchParams({ action: 'dinh-nghiep', o: tc.slot, mk2: '123456', dnToken: extractDnToken(prevBundleRes.body), hkChoice: tc.choice }).toString(),
            });
            assert.equal(rBundle.status, 200);
            const expectedMon = tc.entries.map((it) => ({ k: it.k, he: it.s, dong: 0 }));
            assert.equal(expectedMon.length, tc.choice === 'set:thienHoangLong' || tc.choice === 'set:kimPhong' ? 9 : tc.choice === 'set:hongAnh' ? 4 : tc.choice === 'set:anBang' ? 4 : tc.choice === 'set:dinhQuoc' ? 5 : tc.choice === 'set:docCoCauBai' ? 2 : 4);
            assert.deepEqual(callOrder, ['lam', 'chan', 'qt']);
            assert.equal(bmChanCalls.length, 1);
            assert.equal(bmChanCalls[0].route, '/api/quan-tri/qua');
            assert.deepEqual(qtCalls, [{
              cmd: 'qua',
              actor: { ten: 'admin_root', admin: true, batDoiMk: false, phien: 'dn-sess-1' },
              payload: { ten: 'admin_root', o: Number(tc.slot), mon: expectedMon },
              ctx: {},
            }]);
            assert.match(rBundle.body, tc.optRe);
            prevBundleRes = rBundle;
          }

          const freshToken = extractDnToken(prevBundleRes.body);
          const beforeMissingQt = qtCalls.length;
          hkLoaderImpl = () => ({ items: bundleCatalog.items.filter((it) => it.k !== 'hk:177') });
          const rMissingNewBundle = await request({
            method: 'POST', headers: levelHeaders,
            body: new URLSearchParams({ action: 'dinh-nghiep', o: '0', mk2: '123456', dnToken: freshToken, hkChoice: 'set:thienHoangLong' }).toString(),
          });
          assert.equal(rMissingNewBundle.status, 500);
          assert.equal(qtCalls.length, beforeMissingQt);
          hkLoaderImpl = () => bundleCatalog;

          const single169Body = new URLSearchParams({ action: 'dinh-nghiep', o: '0', mk2: '123456', dnToken: freshToken, hkChoice: 'hk:169' }).toString();
          const before169Qt = qtCalls.length;
          const rSingle169 = await request({ method: 'POST', headers: levelHeaders, body: single169Body });
          assert.equal(rSingle169.status, 200);
          assert.deepEqual(qtCalls[before169Qt].payload.mon, [{ k: 'hk:169', he: 2, dong: 0 }]);
          const after169Qt = qtCalls.length;
          const rReplay169 = await request({ method: 'POST', headers: levelHeaders, body: single169Body });
          assert.equal(rReplay169.status, 409);
          assert.equal(qtCalls.length, after169Qt);
        } finally {
          hkLoaderImpl = prevHkLoader;
          qtImpl = prevQtImpl;
        }
      }

      // 15. Legacy no-query POST for action=cap retains cap view even without ?muc=cap; action=tim without ?muc defaults to cap view
      {
        tkMap.player1 = {
          ten: 'player1',
          admin: false,
          nv: [{ name: '<TieuLong>', lvl: 12, xu: 500 }],
        };
        tkPhienImpl = () => ({ ten: 'admin_root', admin: true, batDoiMk: false });
        bmLamImpl = () => {};
        bmChanImpl = () => null;
        qtImpl = (cmd, actor, payload, ctx) => {
          tkMap.player1.nv[0].lvl = payload.lv;
          return { msg: `Đã tăng cấp ${payload.ten}` };
        };
        const rLegacyTim = await request({ method: 'POST', reqPath: ROUTE_PATH, headers: levelHeaders, body: 'action=tim&ten=player1' });
        assert.equal(rLegacyTim.status, 200);
        assert.match(rLegacyTim.body, /<a class="nav-link" href="\/admin\/tao-tai-khoan\?muc=cap" aria-current="page">Tăng cấp<\/a>/);
        assert.match(rLegacyTim.body, /<section class="panel panel-player panel-cap"/);
        const rLegacyCap = await request({
          method: 'POST',
          reqPath: ROUTE_PATH,
          headers: levelHeaders,
          body: new URLSearchParams({ action: 'cap', ten: 'player1', o: '0', lv: '20', tenNv: '<TieuLong>', lvHienTai: '12', mk2: '123456' }).toString(),
        });
        assert.equal(rLegacyCap.status, 200);
        assert.match(rLegacyCap.body, /<a class="nav-link" href="\/admin\/tao-tai-khoan\?muc=cap" aria-current="page">Tăng cấp<\/a>/);
        assert.match(rLegacyCap.body, /<section class="panel panel-player panel-cap"/);
        assert.doesNotMatch(rLegacyCap.body, /<section class="panel[^"]*(panel-create|panel-xu|panel-dn)/);
      }

      // 16. Content-Type / 415 handling: standard MIME params including quoted UTF-8 succeed; missing/wrong/non-UTF-8 fail 415 with Vietnamese recovery GET link, no mutation, no PIN echo
      {
        tkMap.player1 = {
          ten: 'player1',
          admin: false,
          nv: [{ name: '<TieuLong>', lvl: 12, xu: 500 }],
        };
        tkPhienImpl = () => ({ ten: 'admin_root', admin: true, batDoiMk: false, phien: 'ct-sess-1' });
        bmLamImpl = () => {};
        bmChanImpl = () => null;
        qtCalls = [];
        qtImpl = (cmd, actor, payload, ctx) => {
          qtCalls.push({ cmd, actor, payload, ctx });
          return { msg: `Đã tăng cấp ${payload.ten}` };
        };

        const quotedUtf8Headers = {
          'x-volam-admin-proxy': validSecret,
          'x-userinfo': validUserInfo,
          origin: TEST_ORIGIN,
          'content-type': 'application/x-www-form-urlencoded; charset="UTF-8"',
        };
        const rQuoted = await request({
          method: 'POST',
          reqPath: `${ROUTE_PATH}?muc=cap`,
          headers: quotedUtf8Headers,
          body: 'action=tim&ten=player1',
        });
        assert.equal(rQuoted.status, 200);
        assert.match(rQuoted.body, /&lt;TieuLong&gt;/);

        const badContentTypes = [
          undefined,
          '',
          'multipart/form-data; boundary=abc',
          'application/json',
          'application/x-www-form-urlencoded; charset=latin1',
          'application/x-www-form-urlencoded; charset="iso-8859-1"',
          'application/x-www-form-urlencoded; charset=utf-8; charset=utf-8',
        ];
        for (const badCt of badContentTypes) {
          const headers = {
            'x-volam-admin-proxy': validSecret,
            'x-userinfo': validUserInfo,
            origin: TEST_ORIGIN,
          };
          if (badCt !== undefined) headers['content-type'] = badCt;
          const r415 = await request({
            method: 'POST',
            reqPath: `${ROUTE_PATH}?muc=xu`,
            headers,
            body: new URLSearchParams({ action: 'xu', ten: 'player1', o: '0', xu: '100', mk2: '987654' }).toString(),
          });
          assert.equal(r415.status, 415);
          assert.equal(qtCalls.length, 0);
          assert.match(r415.body, /HTTP 415/);
          assert.match(r415.body, /<a class="banner-link" href="\/admin\/tao-tai-khoan\?muc=xu">Mở lại trang hiện tại<\/a>/);
          assert.match(r415.body, /<a class="nav-link" href="\/admin\/tao-tai-khoan\?muc=xu" aria-current="page">Cộng Xu<\/a>/);
          assert.doesNotMatch(r415.body, /987654/);
        }
      }

      console.log('ALL_SELF_CHECKS_PASSED');
    } finally {
      server.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  })().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
