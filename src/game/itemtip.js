// Ô xem món như client (rê chuột lên món trong túi / ô trang bị) — theo ẢNH GAME THẬT anh gửi 25/10 (Huyền Thiết Kiếm [cấp 10] đồ xanh 5
// dòng, Khinh Cát sam [cấp 2] chưa đủ yêu cầu, Đồng Sát Phỉ Thúy Ngọc Hạng Khuyên Hoàng Kim). Khung = ô mô tả của client (cùng nền / chữ
// với ô xem chiêu: ui\ui3\弹出说明文字.ini [MouseOverWnd], tip.json), KHÔNG có 2 thanh viền (ảnh món không có). Chữ canh giữa, viền đen.
// Thứ tự dòng (engine):
//   tên + " [cấp N]" (G_ITEM_22; đồ xanh: Blue, đồ trắng: White) · "Thuộc tính Ngũ hành: <hệ>" (G_ITEM_3..7, tên hệ màu hệ của engine)
//   · câu mô tả của bảng đồ (chia dòng như ô xem chiêu — splitDesc) · trống · thuộc tính cơ bản theo thứ tự bảng đồ, giữ cả số 0 ("Tỉ lệ
//   công kích chính xác: -0%", độ bền "Độ bền: %3d / %3d" G_ITEM_9_1) · yêu cầu theo thứ tự bảng đồ, giữ cả số 0 ("Yêu cầu thân pháp: 0
//   điểm"; chưa đủ: Red) · dòng xanh (có tác dụng: Blue; dòng ẩn chưa được kích: xám DBlue).
// Câu chữ = settings\magicdesc.ini của client (tip.json magic): #d1+ có dấu (số 0 engine in "-0"), #d1- số, #d1~ số âm, #s1- tên hệ,
// #x1- giới, #m1- môn phái. Game thêm 1 dòng gợi ý thao tác ở cuối (Gold).
// Thuốc (25/10): tên · câu mô tả · tác dụng (lifepotion_v / manapotion_v "Phục hồi sinh lực mỗi nửa giây: +10 điểm") · giá ở cửa hàng
// ("Giá cả: %d %s" G_ITEM_2) · gợi ý.
//   const html = itemTipHtml(T, it, hero, { factions, hint, kich, price, slot, dangMac })   // T = tip.json, it = món, kich = số dòng ẩn
//   đang được kích, price = giá (cửa hàng), slot = ô đang mặc (không có = món trong túi), dangMac = ô so sánh món đang mặc
// Dòng gợi ý kích (anh 29/10 gửi ảnh client "Cần hệ Thủy của Dây chuyền và Y phục để kích thuộc tính ẩn"): engine KItem::GetDesc in ở cuối
// mô tả đồ xanh — cả dòng màu hệ của món, "hệ X" Cyan, tên 2 ô màu hệ X (X = hệ sinh ra hệ của món; 2 ô = KICH, khớp bảng ms_ActivedEquip
// của engine). Chuỗi G_ITEM_21 của lang\vn ghi "thuộc tính âm" — theo ảnh anh: "ẩn". Chỉ món có dòng ẩn; nhẫn trong túi chưa biết ô -> 2 dòng
// (trên / dưới). Ô so sánh (dangMac — engine nType 1): tên thêm "(đã trang bị)" màu Green (anh 30/10: màu khác tên món cho dễ nhận ra),
// không có dòng gợi ý.

import { ItemDB, coTacDung, benMax, KICH, SINH, SLOT_OF, diemCo, laVatTk, DINH_NGHIEP, boDinhNghiep } from "./itemdb.js";
import { mocHoangKimMoRong } from "./hoang-kim-set.js";
import { splitDesc } from "./skilltip.js";
import { LE_PHUC } from "../char/jx-char.js";

// chuỗi engine (client lang\vn\stringtable_core.txt)
const SERIES = ["Kim", "Mộc", "Thủy", "Hỏa", "Thổ"];
const SERIES_COL = ["Metal", "Wood", "Water", "Fire", "Earth"];       // G_ITEM_3..7 "<color=White>Thuộc tính Ngũ hành: <color=Metal>Kim"
const LEVEL = " [cấp %d]";                                              // G_ITEM_22
const DURABILITY = "Độ bền: %3d / %3d";                                 // G_ITEM_9_1
const DURABILITY_LOW = "Độ bền %3d / %3d";                              // G_ITEM_9_2 (<color=red>) — còn ≤ 3 như engine KItem
const BROKEN = "Đã tổn hại, không thể tiếp tục sử dụng";               // G_STR_ITEM_ABRADETOZERO (độ bền 0)
const PRICE = "Giá cả: %d %s";                                          // G_ITEM_2
const TEN_O = { Cap: "Nón", Cloth: "Y phục", Sash: "Thắt lưng", Weapon: "Vũ khí", Shoes: "Hài", Bangle: "Hộ uyển", Necklace: "Dây chuyền", // G_ITEM_10..19
  Ring1: "Nhẫn trên", Ring2: "Nhẫn dưới", Pendant: "Ngọc bội" };
const DA_MAC = " (đã trang bị)";                                       // engine "(已装备)" sau tên món ở ô so sánh
const DOC_CO = ["hk:4135", "hk:4136"];
const GOLD_TPL = {
  energy_v: "Nội công: #d1+ điểm",
  lifemax_yan_v: "Sinh lực tối đa: #d1+ điểm",
  manamax_yan_v: "Nội lực tối đa: +#d1-",
  lightingres_yan_p: "Kháng lôi: +#d1-%",
  physicsres_yan_p: "Phòng thủ vật lý: +#d1-%",
  sorbdamage_yan_p: "Triệt tiêu sát thương: #d1+ điểm",
  stuntimereduce_p: "Thời gian choáng: #d1~%",
};
// khóa bảo hiểm (anh 05/11 — it.kbh, may-chu/do.js): engine KItem::GetDesc in dòng khóa màu Green ngay dưới tên món, chữ client
// G_ITEM_BIND_STATE (khóa thường — chưa dùng) / G_ITEM_BIND_STATE2 (vĩnh viễn — thưởng thăng cấp / online)
const BIND = ["", "Vật phẩm này đã được khóa bảo hiểm", "Vật phẩm này đã được khóa bảo hiểm vĩnh viễn"];
// khóa có hạn (anh 11/11 — it.kbh 1 + it.kbhHet: trang bị mở từ Bảo rương đồ xanh khóa, may-chu/do.js KBH_TAM): dòng thứ 2 chữ client G_ITEM_UNBIND_STATE
// (engine giữ giờ mở khóa theo giờ — YYYYMMDDHH) -> số giờ còn, làm tròn lên (còn dưới 1 giờ vẫn ghi 1); hết giờ máy chủ bỏ khóa ở nhịp
const UNBIND = "Thời gian chờ mở khóa: %d giờ";
export const gioMoKhoa = (it) => (it && (it.kbh | 0) === 1 && +it.kbhHet > 0 ? Math.max(1, Math.ceil((+it.kbhHet - Date.now()) / 3600e3)) : 0);
const TK_CHI = "Chỉ dùng trong chiến trường Tống Kim"; // hoàn / Chiến cổ / Lệnh Bài / Càn Khôn Tạo Hóa Đan (itemdb.js laVatTk — client checkmapid.lua)
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const pad3 = (n) => String(n).padStart(3, " ");
// nguồn gốc món (anh 18/11 tối — may-chu/nguon-mon.js: it.g mã riêng, it.ng [loại, chi tiết, giờ, người có đầu tiên], it.di đường đi): chỉ tài khoản quản trị
// thấy (main.js datXemNguon khi đăng nhập) — vài dòng cuối ô xem món, trước dòng gợi ý
let XEM_NGUON = false;
export const datXemNguon = (b) => { XEM_NGUON = !!b; };
const TEN_NGUON = { roi: "Rơi từ", ruong: "Mở", qua: "Quà / thưởng", mua: "Mua ở", he: "Hệ thống", ngua: "Dùng", dung: "Dùng", qt: "Quản trị tạo", cu: "Có từ trước khi gắn nguồn (18/11)", "?": "KHÔNG RÕ NGUỒN" };
export function cauNguon(ng) {
  if (!Array.isArray(ng)) return "Chưa gắn nguồn";
  const [l, c] = ng, t = TEN_NGUON[l] || l;
  return l === "cu" ? t : `${t}${c ? (l === "?" ? " — " : ": ") + c : ""}`;
}
export const gioNguon = (t) => { const d = new Date(+t + 7 * 3600e3), p = (n) => String(n).padStart(2, "0"); return `${p(d.getUTCHours())}:${p(d.getUTCMinutes())} ${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}`; }; // giờ Việt Nam

export function foundryMaterial(x, key) {
  if (!x) return null;
  const rawLine = Number.isSafeInteger(x.htRaw) ? x.htRaw : key === "ms:149" ? 1 : 0;
  if (rawLine) return { type: "raw", rawLine };
  if (Number.isSafeInteger(x.htSlot)) return { type: "stone" };
  if (x.ptc === 200 && x.kc === 1 && [115, 136, 137].includes(x.magic)) return { type: "legacy" };
  return null;
}

export function itemTipHtml(T, it, hero, opt = {}) {
  const x = ItemDB.item(it.k); if (!x) return "";
  const g = ItemDB.base(it.k), d = it.d || [], out = [];
  const col = (n) => `rgb(${(T.colors[n] || T.colors.White).join(",")})`;
  const line = (html) => out.push(`<div>${html || "&nbsp;"}</div>`);
  const span = (t, c) => `<span style="color:${col(c)}">${esc(t)}</span>`;
  const fac = (v) => ((opt.factions || []).find((f) => f.id === v) || {}).n || String(v);
  const fill = (k, v, tpl) => String(tpl || T.magic[k] || `${k}: #d1-`)
    .replace(/#([dsxm])1([+\-~]?)/g, (m, t, sg) => {
      if (t === "s") return SERIES[v] ?? String(v);
      if (t === "x") return v ? "Nữ" : "Nam";
      if (t === "m") return fac(v);
      if (sg === "+") return v > 0 ? "+" + v : "-" + Math.abs(v);
      if (sg === "~") return v > 0 ? "-" + v : String(-v);
      return String(v);
    })
    .replace(/#[a-zA-Z]\d[+\-~]?/g, "").replace(/<\/?color(?:=[^>]*)?>/gi, "");

  const hint = () => { if (opt.hint) { line(""); for (const h of [].concat(opt.hint)) line(span(h, "Gold")); } };
  const khoa = () => { // dòng khóa bảo hiểm ngay dưới tên (engine GetDesc); khóa có hạn thêm dòng giờ chờ mở khóa
    if (it.kbh) line(span(BIND[it.kbh] || BIND[2], "Green"));
    const g = gioMoKhoa(it); if (g) line(span(UNBIND.replace("%d", g), "Green"));
  };
  if (x.thuoc || x.phu) { // thuốc, Thổ Địa Phù: tên · mô tả · tác dụng · giá
    line(span(x.n, "White"));
    khoa();
    if (x.intro) for (const l of splitDesc(x.intro)) line(span(l, "White"));
    if (x.hp) line(span(fill("lifepotion_v", x.hp[0]), "White"));
    if (x.mp) line(span(fill("manapotion_v", x.mp[0]), "White"));
    if (opt.price != null) line(span(PRICE.replace("%d", opt.price).replace("%s", "lượng"), "White"));
    hint();
    return out.join("");
  }
  if (x.ktc) { // món Kỳ Trân Các (27/10 — cong-cu/dung-ky-tran-cac.js): tên · câu mô tả client (<enter> xuống dòng) · giá Xu
    line(span(x.n.trim(), "White"));
    khoa();
    const ore = foundryMaterial(x, it.k);
    if (ore?.type === "raw") {
      const { rawLine } = ore, hidden = rawLine % 2 === 0, series = x.htSeries;
      line(span(`Lấy dòng ${rawLine} (${hidden ? "ẩn" : "hiện"} ${Math.ceil(rawLine / 2)}) trên trang bị xanh.`, "White"));
      line(span(hidden ? `Trang bị phải cùng hệ ${SERIES[series] ?? ""}.` : "Nguyên liệu dùng cho mọi hệ.", "White"));
    } else if (ore?.type === "stone") {
      line(span(`Khảm vào lỗ ${x.htSlot}.`, "White"));
      line(span(x.htSeries == null ? "Đá cũ không có hệ; không dùng cho Khảm nạm." : `Trang bị phải cùng hệ ${SERIES[x.htSeries] ?? ""}.`, "White"));
    } else if (ore?.type === "legacy") line(span("Dùng để khảm lỗ đầu vũ khí xanh đã đúc.", "White"));
    else if (x.intro) for (const p of String(x.intro).replace(/<\/?color(?:=[^>]*)?>/gi, "").split(/<enter>|\n/i)) for (const l of splitDesc(p.trim())) line(span(l, "White"));
    if (x.htStat) {
      const tpl = T.magic[x.htStat];
      line(span(tpl ? tpl.replace(/#([dsxm])1([+\-~]?)/g, "").replace(/#[a-zA-Z]\d[+\-~]?/g, "").replace(/<\/?color(?:=[^>]*)?>/gi, "") : x.htStat, "White"));
    }
    if (laVatTk(it.k)) line(span(TK_CHI, "Orange")); // hàng Quân Nhu quan Tống Kim (đặc tả đợt 2): chỉ dùng trong chiến trường
    // món có hạn (Huân công bài Tống Kim — hết hạn 24:00 ngày hôm sau, máy chủ bỏ khi hết hạn)
    if (it.het) { const s = Math.max(0, (it.het - Date.now()) / 1000), gi = Math.floor(s / 3600), ph = Math.floor((s % 3600) / 60); line(span(`Hạn sử dụng: còn ${gi ? gi + " giờ " : ""}${ph} phút`, "Red")); }
    if (opt.price != null) line(span(PRICE.replace("%d", opt.price).replace("%s", "Xu"), "White"));
    hint();
    return out.join("");
  }
  const loKhamHopLe = Number.isInteger(it.loKham) && it.loKham >= 1 && it.loKham <= 6;
  const mauTen = loKhamHopLe ? "Violet" : d.length ? "Blue" : x.gr === "xanh" ? "White" : "Yellow";
  line(span(x.n, mauTen) + (opt.dangMac ? span(DA_MAC, "Green") : "") + span(LEVEL.replace("%d", g.cl || 1), mauTen));
  khoa();
  // ngựa từ mã bài Kỳ Trân Các: hạn 30 ngày từ lúc dùng (máy chủ bỏ món khi hết hạn — may-chu/do.js chuan)
  if (it.het) { const s = Math.max(0, (it.het - Date.now()) / 1000), ng = Math.floor(s / 86400), gi = Math.floor((s % 86400) / 3600); line(span(`Hạn sử dụng: còn ${ng ? ng + " ngày " : ""}${gi} giờ`, "Red")); }
  // món Dã Tẩu mua ở sạp Hệ thống của Chợ Trời (may-chu/da-tau.js choHt): Trợ Thủ không tự bán / cất; nộp loại nào Dã Tẩu cũng giữ (cả Xem vật phẩm —
  // anh 04/11)
  if (it.dt) line(span("Món Dã Tẩu (sạp Hệ thống) — nộp là Dã Tẩu giữ, Trợ Thủ không tự bán", "Gold"));
  // Phi Phong đã kích hoạt trên y phục này (anh 13/11 lượt 86 — may-chu/do.js it.pp): mặc áo này thì có áo choàng; đi theo áo khi giao dịch / bày bán
  // lễ phục không khoác Phi Phong (anh 15/11 — src/char/jx-char.js LE_PHUC): áo đã lỡ kích hoạt thì không ghi dòng này (không có áo choàng)
  if (it.pp > 0 && !(x.g === "armor" && LE_PHUC.has(x.id))) line(span("Đã kích hoạt Phi Phong", "Gold"));
  if (it.s != null && SERIES[it.s]) line(span("Thuộc tính Ngũ hành: ", "White") + span(SERIES[it.s], SERIES_COL[it.s]));
  if (g.intro) for (const l of splitDesc(g.intro)) line(span(l, "White"));
  line("");
  // độ bền: còn / tối đa (it.ben — máy chủ giữ, không có = đầy); còn ≤ 3: chữ đỏ G_ITEM_9_2; 0: món không còn tác dụng tới khi sửa
  const ben = (v) => {
    const c = it.ben ?? v, low = c <= 3;
    line(span((low ? DURABILITY_LOW : DURABILITY).replace("%3d", pad3(c)).replace("%3d", pad3(v)), low ? "Red" : "White"));
    if (c <= 0) line(span(BROKEN, "Red"));
  };
  // "Không thể phá hủy" (indestructible_b) số 0 = món phá hủy được -> không in (vũ khí có độ bền từ 26/10, in ra thành ngược nghĩa)
  for (const [k, v] of g.base || []) if (k === "durability_v") ben(benMax(it.k) || v); else if (!(k === "indestructible_b" && !v)) line(span(fill(k, v), "White"));
  // vũ khí: bảng client không có độ bền -> độ bền của game (ItemDB.vuKhi) ở cuối thuộc tính cơ bản
  if (!(g.base || []).some(([k]) => k === "durability_v") && benMax(it.k)) ben(benMax(it.k));
  // yêu cầu: chưa đủ thì đỏ như client — sức mạnh / thân pháp / sinh khí / nội công tính cả dòng xanh của đồ đang mặc (itemdb.js diemCo — như
  // máy chủ kiểm khi mặc; anh 30/10: "các dòng sinh khí sức mạnh thân pháp trên trang bị không cộng vào chỉ số như trên client"). Ngũ hành / môn
  // phái: S1 không đòi (anh 04/11 bỏ giới hạn) -> không in dòng đó (áo Đạo hệ Thổ, áo Cái Bang)
  const c = diemCo(hero);
  const ok = {
    requirelevel: (v) => (hero.lvl || 1) >= v, requirestr: (v) => c.str >= v, requiredex: (v) => c.dex >= v, requirevit: (v) => c.vit >= v, requireeng: (v) => c.eng >= v,
    requiresex: (v) => (v ? "f" : "m") === hero.sex, require_translife: () => false,
  };
  for (const [k, v] of g.req || []) if (k !== "requireseries" && k !== "requiremenpai") line(span(fill(k, v), !ok[k] || ok[k](v) ? "White" : "Red"));
  // thuộc tính Hoàng Kim (ưu tiên dải gốc g.goldRanges nếu có, fallback g.gold): vàng Gold (độ bền 0: xám DBlue như dòng xanh)
  const pieceAlive = it.ben == null || it.ben > 0;
  const fmtGold = (entry, baseCol) => {
    const [k, v, s] = entry, kk = k === "mantle_allskill_v" ? "allskill_v" : ItemDB.serDmg[k] || k;
    if (kk === "block_rate") return { text: `Tỉ lệ đỡ đòn: ${v > 0 ? "+" + v : v}%`, color: baseCol };
    if (kk === "skill_enhance") return { text: `Tăng sát thương kỹ năng: ${v > 0 ? "+" + v : v}%`, color: baseCol };
    if (k === "mantle_enhancehit_rate") return { text: `Tỷ lệ trọng kích: +${v}%`, color: baseCol };
    if (kk === "allskill_v") {
      const val = v | 0, signed = val > 0 ? "+" + val : String(val), sid = Number.isInteger(s) ? Math.abs(s) : 0;
      if (sid > 0) {
        const learned = !!(hero && hero.skills && (hero.skills[sid] | 0) > 0);
        return { text: `Kỹ năng #${sid}: ${signed} cấp (chỉ cộng nếu đã học)`, color: learned && pieceAlive ? baseCol : "DBlue" };
      }
      return { text: `Tất cả kỹ năng: ${signed} cấp`, color: baseCol };
    }
    const tpl = T.magic[kk] || ((kk.endsWith("_yan_v") || kk.endsWith("_yan_p")) && T.magic[kk.replace("_yan_", "_")]) || GOLD_TPL[kk];
    return { text: fill(kk, v, tpl), color: baseCol };
  };
  const fmtGoldRange = ([k, lo, hi], baseCol) => {
    const a = fmtGold([k, lo], baseCol);
    if (hi == null || lo === hi) return a;
    const b = fmtGold([k, hi], baseCol);
    if (a.text === b.text) return a;
    let p = 0, s = 0;
    while (p < a.text.length && p < b.text.length && a.text[p] === b.text[p]) p++;
    while (p > 0 && /\d/.test(a.text[p - 1])) p--;
    if (p > 0 && (a.text[p - 1] === "+" || a.text[p - 1] === "-")) p--;
    while (a.text.length - s > p && b.text.length - s > p && a.text[a.text.length - 1 - s] === b.text[b.text.length - 1 - s]) s++;
    while (s > 0 && /\d/.test(a.text[a.text.length - s])) s--;
    const suf = s ? a.text.slice(-s) : "";
    return { text: `${a.text.slice(0, p)}${a.text.slice(p, a.text.length - s)} ~ ${b.text.slice(p, b.text.length - s)}${suf}`, color: a.color };
  };
  const goldRanges = Array.isArray(g.goldRanges) && g.goldRanges.length ? g.goldRanges : null;
  if (goldRanges || (g.gold || []).length) {
    const colGold = it.ben !== 0 ? "Gold" : "DBlue";
    line(span("Thuộc tính Hoàng Kim", colGold));
    if (goldRanges) {
      for (const entry of goldRanges) {
        const r = fmtGoldRange(entry, colGold);
        line(span(r.text, r.color));
      }
    } else {
      for (const entry of g.gold) {
        const r = fmtGold(entry, colGold);
        line(span(r.text, r.color));
      }
    }
  }
  for (const [key, stat] of [["life", "lifemax_v"], ["mana", "manamax_v"], ["allSkill", "allskill_v"]]) {
    const range = g.mantleRoll?.[key];
    if (!range) continue;
    const [lo, hi] = range, value = it.mantleRoll?.[key], col = it.ben !== 0 ? "Gold" : "DBlue";
    const r = Number.isSafeInteger(value) && value >= lo && value <= hi ? fmtGold([stat, value], col)
      : opt.mantleCatalogPreview === true ? fmtGoldRange([stat, lo, hi], col) : null;
    if (r) line(span(r.text, r.color));
  }
  // dòng xanh: "kỹ năng hệ X" của vũ khí hiện thành sát thương nội công hệ tương ứng (như bản 2 — attr.json serDmg)
  d.forEach(([k, v], i) => line(span(fill(ItemDB.serDmg[k] || k, v), coTacDung(i, opt.kich || 0) && it.ben !== 0 ? "Blue" : "DBlue"))); // độ bền 0: xám hết
  if (loKhamHopLe) for (let i = d.length; i < it.loKham; i++) line(span("Chưa khảm nạm", "Gold"));
  // tiến độ bộ Định Nghiệp: chỉ hiện trên món thuộc bộ (6 món, còn độ bền, đủ 6/6 kích hoạt hào quang)
  if (x.bo === "dinhNghiep" || DINH_NGHIEP.includes(it.k)) {
    const co = boDinhNghiep(hero), n = co.size;
    line("");
    line(span(`Bộ Định Nghiệp: ${n}/6`, n === 6 ? "Gold" : "Yellow"));
    for (const k of DINH_NGHIEP) {
      const m = ItemDB.item(k), on = co.has(k);
      line(span(`${on ? "✓" : "·"} ${(m && m.n) || k}`, on ? "Green" : "DBlue"));
    }
    line(span(n === 6 ? "Hào quang 6/6: Đã kích hoạt" : "Hào quang 6/6: Chưa kích hoạt", n === 6 ? "Gold" : "DBlue"));
  }
  // tiến độ bộ Độc Cô Cầu Bại & thuộc tính ẩn mở rộng (extGold): dùng mocHoangKimMoRong, độ bền món đang xem > 0 mới sáng Gold
  if (x.bo === "docCoCauBai" || DOC_CO.includes(it.k)) {
    const eq = (hero && hero.equip) || {};
    const riding = opt.riding !== undefined ? !!opt.riding : !!(hero && hero.looks && hero.looks.horse && !hero.rideOff);
    const extTier = mocHoangKimMoRong(eq, (k) => ItemDB.item(k), riding);
    const group = x.extGroup, need = (Array.isArray(x.extThresholds) && x.extThresholds[0]) || 2;
    const counts = new Map();
    let n = 0;
    for (const [slot, mIt] of Object.entries(eq)) {
      if (!mIt || !mIt.k || mIt.ben === 0 || (slot === "Horse" && !riding)) continue;
      const meta = ItemDB.item(mIt.k);
      if (meta && (group ? meta.extGroup === group : meta.bo === "docCoCauBai" || DOC_CO.includes(mIt.k))) {
        n += 1;
        counts.set(mIt.k, (counts.get(mIt.k) || 0) + 1);
      }
    }
    const extOn = extTier >= 1 && pieceAlive;
    line("");
    line(span(`Bộ Độc Cô Cầu Bại: ${n}/${need}`, extOn ? "Gold" : pieceAlive ? "Yellow" : "DBlue"));
    for (const k of DOC_CO) {
      const m = ItemDB.item(k), cnt = counts.get(k) || 0;
      line(span(`${cnt ? "✓" : "·"} ${(m && m.n) || k}${cnt > 1 ? ` (×${cnt})` : ""}`, cnt ? "Green" : "DBlue"));
    }
    for (let i = 0; Array.isArray(g.extGold) && i < 2 && i < g.extGold.length; i++) {
      const active = extTier >= i + 1 && pieceAlive;
      const r = fmtGold(g.extGold[i], active ? "Gold" : "DBlue");
      line(span(`Thuộc tính ẩn (${need} món): ${r.text} (mỗi món)`, r.color));
    }
    line(span(extOn ? `Kích hoạt bộ (${need}/${need}): Đã kích hoạt (+2 tất cả kỹ năng/món)` : `Kích hoạt bộ (${need}/${need}): Chưa kích hoạt${pieceAlive ? "" : " (món này đã hỏng)"}`, extOn ? "Gold" : "DBlue"));
  }
  // gợi ý kích dòng ẩn (dòng trống trước như engine)
  const loai = opt.slot || SLOT_OF[x.t], gen = SINH.indexOf(it.s);
  if (!opt.dangMac && d.length > 1 && gen >= 0 && KICH[loai]) {
    const Ci = SERIES_COL[it.s], Cx = SERIES_COL[gen];
    const goi = (o, dau = "") => line(span(dau + (dau ? "cần " : "Cần "), Ci) + span(`hệ ${SERIES[gen]}`, "Cyan") + span(" của ", Ci) + span(TEN_O[KICH[o][0]], Cx)
      + span(" và ", Ci) + span(TEN_O[KICH[o][1]], Cx) + span(" để kích thuộc tính ẩn", Ci));
    line("");
    if (loai === "Ring1" && !opt.slot) { goi("Ring1", "Nhẫn trên: "); goi("Ring2", "Nhẫn dưới: "); } else goi(loai);
  }
  if (XEM_NGUON && it.g) { // nguồn gốc (chỉ quản trị): nơi sinh ra, giờ + người có đầu tiên, 4 bước đường đi gần nhất, mã món
    const l0 = Array.isArray(it.ng) ? it.ng[0] : "";
    line("");
    line(span(`Nguồn gốc: ${cauNguon(it.ng)}`, l0 === "?" ? "Red" : l0 === "qt" ? "Gold" : "Cyan"));
    if (Array.isArray(it.ng) && +it.ng[2] > 0) line(span(`${gioNguon(it.ng[2])}${it.ng[3] ? ` · có đầu tiên: ${it.ng[3]}` : ""}`, "DBlue"));
    for (const [t, , c] of (Array.isArray(it.di) ? it.di : []).slice(-4)) line(span(`${gioNguon(t)} — ${c}`, "White"));
    line(span(`Mã món: ${it.g}`, "DBlue"));
  }
  hint();
  return out.join("");
}
