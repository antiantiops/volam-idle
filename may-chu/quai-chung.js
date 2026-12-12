// Quái chung ở bãi train (anh 02/11: "quay lại cái bãi quái đánh chung đi, anh muốn làm" -> "em làm thử bãi Lâm Du Quan đi, anh check thử"): cùng
// bãi thì mọi người thấy chung 1 đàn quái ở cùng chỗ, ai cũng đánh được, chết là mất với mọi người. Dựng theo quái chung Vượt Ải tổ đội
// (vuot-ai.js phòng, src/game/vadoi.js): máy chủ giữ danh sách quái + máu + chết + thưởng; máy "chủ bãi" (1 người trong bãi, tab không ẩn
// trước) sinh quái (gửi mẫu / cấp / hệ / máu / chỗ — máy chủ cấp mã), chọn mục tiêu từng con, báo vị trí 5 lần / giây; máy khác vẽ theo; chỉ máy
// của người bị đánh trừ máu người đó (src/game/quaichung.js). Bãi bật: cau-hinh.json quaiChung.bai — bỏ bãi khỏi danh sách + khởi động lại máy
// chủ là về quái riêng như cũ.
//   Anh 03/11 ("mỗi dãy cấp 1-10, 10-20 … gồm 2 loại bản đồ: quái riêng và quái chung, bãi quái chung tăng thêm 10% ngân lượng và exp"): bãi chính
//   mỗi dãy cấp (quaiChung.bai — 20 bãi) có 2 bản trên cùng bản đồ: bản quái riêng như mọi bãi + bản quái chung. Người chơi chọn bản lúc đi Xa phu
//   / Trợ Thủ (đội viên theo bản của đội trưởng) -> trình duyệt báo { t: "vao", zone, chung: 1 } (ws.js kn.chung); chỉ người bản chung vào phòng
//   này, mỗi bản chỉ thấy người cùng bản (the-gioi.js, ws.js guiBai). Kinh nghiệm + tiền quái chung × quaiChung.thuong (do.js gietQuai).
//   Số quái: 1 người = số quái bản riêng của bãi (canBang), mỗi người thêm soQuai[0] con, thêm tối đa soQuai[1] (65 -> 75 -> 85 -> 95).
//   Máu gửi gọn (anh 03/11 — đỡ tốn mạng điện thoại): mỗi lượt chỉ con đổi máu (hd), mỗi NHAC_MS / lúc đổi danh sách mới gửi đủ (hp).
//   Thưởng mỗi con: người gây nhiều sát thương nhất nhận trọn như giết quái riêng (kinh nghiệm, tiền, đồ rơi — riêng người đó thấy / nhặt, chia
//   đội như cũ — do.js gietQuai); người khác cùng đánh nhận kinh nghiệm × phần sát thương của mình (không tiền / đồ, không chia đội) — trừ người
//   cùng đội với người nhận trọn: họ đã có phần chia đội (do.js chiaDoi — anh 02/11, đội đánh cùng 1 con). Nhận ở nhịp sau (api.js nhip -> nhanThuong).
//   Số quái = soQuai[0] + soQuai[1] × số người trong bãi, tối đa soQuai[2]. Sát thương mỗi người tối đa stGiay / giây (chặn gửi bậy).
//   Người trong bãi = trang mới (đã gửi "qcVao") có kênh tức thời ở bãi đó, còn báo sống trong SONG_MS (trang cũ chưa tải lại không làm chủ bãi).
// Kênh tức thời (ws.js): trình duyệt -> "qcVao" (xin đủ trạng thái) · "qcSinh" { ds: [[mẫu, cấp, hệ, máu, x, y, thủ lĩnh, tinh anh]] } (chủ bãi) ·
//   "qcd" { s, d: [[mã, sát thương]], st: [[mã, choáng ms, chậm ms]] } (cũng đi kèm nhịp b.qcd khi kênh chưa mở) · "qch" { ts, q: [[mã, x, y, tên
//   mục tiêu | "", số đòn đã vung]] } (chủ bãi, 10 lần / giây) · "qcAn" { an } (tab ẩn / báo sống)
//   · "qcBo" { u: [mã] } (chủ bãi, bản đồ dựng nguyên — Phong Lăng Độ: con ở quá xa mọi người, chưa ai đánh -> bỏ để sinh lại gần người)
//   máy chủ -> "qc" { p } (trạng thái — đủ: kèm q danh sách + vt vị trí) · "qch" (vị trí chủ bãi báo, chuyển ngay người khác) · "qct" (choáng / chậm)
// Boss Sát thủ chung (anh 03/11: "đưa boss sát thủ lên bãi chung hết — người khác đánh thì phải thấy chứ", "bị giết thì hồi sinh sau 2 phút";
//   chọn "chỉ khi có người nhận nhiệm vụ"): người trong bản chung đang nhận nhiệm vụ boss của bãi này (nvSat — api.js nhịp) -> máy chủ sinh boss ở
//   chỗ của nó (assets/data/sat-thu.json — boss bãi phụ đã dời về bãi chung cùng dãy cấp: cong-cu/doi-sat-thu-bai-chung.mjs), hệ ngẫu nhiên, máu
//   do.js mauSat; ai trong bản chung cũng thấy / đánh. Chết: satThu.hoiSinh giây sau mới sinh lại (nếu vẫn còn người cần). Không còn ai cần quá
//   satThu.boChung giây và BO_MS không ai đánh thì bỏ. Thưởng: mọi người có đánh đều có phần như quái chung (không bỏ đồng đội của người đánh
//   nhiều nhất) — do.js gietQuai loại 3: chỉ người đang nhận đúng boss đó xong nhiệm vụ (sat-thu.js nhanGiet), người khác không được gì.
"use strict";
const DO = require("./do.js");
const WS = require("./ws.js");
const ND = require("./nghi-dame.js"); // nghi hack sát thương (anh 16/11 — chỉ ghi)
const SAT = () => require("./sat-thu.js"); // Boss Sát thủ chung (anh 03/11)

const N = DO.NOI, CFG = N.CFG.quaiChung || {};
const BOT_LO_MIN = 70, BOT_HI_MAX = 100, BOT_BAT = process.env.VL_BOT_LUYEN_CONG === "1", BOT_CAST_MS = 450, BOT_BUFF_CAST_MS = 1000, BOT_BUFF_LEAD_MS = 1500, BOT_BUFF_TICK_MIN = 90, BOT_BUFF_TICK_MAX = 10800;
// ponytail: curated 1-per-faction attack skills (skip traps/auras/passive/dash); widen to catalog scan + skill-style profiles when bot learns combos
const BOT_SKILLS = [
  ["shaolin", 19], ["tianwang", 32], ["tangmen", 249], ["wudu", 71], ["emei", 88],
  ["cuiyan", 108], ["gaibang", 128], ["tianren", 148], ["wudang", 165], ["kunlun", 182],
];
// ponytail: curated 1-per-faction book-90 skills at lvl>=90; widen to books[90] catalog scan when bots mix multiple high skills
const BOT_SKILLS_90 = {
  shaolin: 321, tianwang: 322, tangmen: 339, wudu: 353, emei: 328,
  cuiyan: 336, gaibang: 357, tianren: 362, wudang: 365, kunlun: 375,
};
// ponytail: vetted 1-per-faction native self-buff IDs; widen to catalog buff scan when bots manage multi-buffs/auras
const BOT_BUFFS = {
  shaolin: 273, tianwang: 42, cuiyan: 109, gaibang: 130, tianren: 150, wudang: 157, kunlun: 173,
};
// ponytail: expected passive speed IDs & single emei aura ID; widen to catalog scan when bots learn multi-passives/auras
const BOT_PASSIVES = { tangmen: 48, wudu: 75 };
const BOT_AURAS = { emei: 92 };
// ponytail: curated faction cosmetic outfits [sex, armor, helm, weapon], mantle 1, no horse; widen to random gear table when bot equips dynamic loot
const BOT_OUTFITS = {
  shaolin: { sex: "m", look: { armor: 24, helm: 3, weapon: 23, mantle: 1 } },
  tianwang: { sex: "m", look: { armor: 36, helm: 15, weapon: 23, mantle: 1 } },
  tangmen: { sex: "m", look: { armor: 33, helm: 12, weapon: 20, mantle: 1 } },
  wudu: { sex: "m", look: { armor: 30, helm: 9, weapon: 23, mantle: 1 } },
  emei: { sex: "f", look: { armor: 27, helm: 3, weapon: 21, mantle: 1 } },
  cuiyan: { sex: "f", look: { armor: 42, helm: 21, weapon: 23, mantle: 1 } },
  gaibang: { sex: "m", look: { armor: 39, helm: 18, weapon: 27, mantle: 1 } },
  tianren: { sex: "m", look: { armor: 30, helm: 15, weapon: 25, mantle: 1 } },
  wudang: { sex: "m", look: { armor: 27, helm: 6, weapon: 21, mantle: 1 } },
  kunlun: { sex: "m", look: { armor: 42, helm: 12, weapon: 21, mantle: 1 } },
};
const BOT_OUTFIT_DEFAULT = { sex: "m", look: { armor: 19, helm: 19, weapon: 1, mantle: 1 } };
let _botMod = null, _botCat = undefined;
const _botMaps = new Map(), _botMapLoi = new Set(), _botMapWait = new Map();
function botDuoc(bai) {
  const id = +bai;
  if (!BOT_BAT || !BAI.has(id)) return false;
  const z = N.ZONES && N.ZONES.get(id);
  const num = (v) => (typeof v === "number" ? v : v != null && typeof v !== "boolean" && String(v).trim() !== "" ? +v : NaN);
  const lo = num(z && z.lo), hi = num(z && z.hi);
  if ((id === 917 || id === 920) && lo === 110 && hi === 110) return true;
  return Number.isFinite(lo) && Number.isFinite(hi) && lo >= BOT_LO_MIN && hi <= BOT_HI_MAX && hi >= lo;
}
function botCatalogs(load = (p) => require(p)) {
  if (_botCat !== undefined) return _botCat;
  try {
    const sk = load("../assets/web/skill/skills.json"), vc = load("../assets/web/vocong/vocong.json");
    if (!sk || !Array.isArray(sk.factions) || !sk.skills || !vc || !vc.sk) return (_botCat = null);
    return (_botCat = { factions: sk.factions, skills: sk.skills, vcSk: vc.sk });
  } catch { return (_botCat = null); }
}
function botPickLevel(z, rng = Math.random) {
  const rv = rng(), r = Number.isFinite(rv) ? rv : 0;
  const lo = Math.max(1, Math.floor(+((z && z.lo)) || 70)), hi = Math.max(lo, Math.floor(+((z && z.hi)) || lo));
  return lo + Math.min(hi - lo, Math.floor(Math.max(0, Math.min(0.999999999999, r)) * (hi - lo + 1)));
}
function botOutfitFor(fac) {
  const p = (fac && BOT_OUTFITS[fac]) || BOT_OUTFIT_DEFAULT;
  return { sex: p.sex, look: { ...p.look } };
}
function botRollProfile(z, cat, rng = Math.random, curated = BOT_SKILLS, excludeFacs = null) {
  const lvl = botPickLevel(z, rng);
  if (!cat || !Array.isArray(cat.factions) || !cat.skills || !cat.vcSk) return { lvl, ...botOutfitFor(null) };
  const facByKey = new Map(cat.factions.map((f) => [f && f.key, f]));
  const cands = [];
  for (const [key, id] of curated) {
    const f = facByKey.get(key);
    if (!f || !Array.isArray(f.skills)) continue;
    const hiId = lvl >= 90 && Object.hasOwn(BOT_SKILLS_90, key) ? BOT_SKILLS_90[key] : null;
    const hiSk = hiId != null ? cat.skills[hiId] : null, hiVc = hiId != null ? cat.vcSk[hiId] : null;
    const hiReq = hiSk && typeof hiSk.req !== "boolean" ? Number(hiSk.req) : Number.NaN;
    const hiMax = hiSk && typeof hiSk.max !== "boolean" ? Number(hiSk.max) : Number.NaN;
    if (
      hiId != null && Array.isArray(f.books?.[90]) && f.books[90].includes(hiId) &&
      f.skills.includes(hiId) && hiSk && hiVc &&
      Number.isFinite(hiReq) && hiReq > 0 && hiReq <= lvl && Number.isFinite(hiMax) && hiMax >= 20
    ) {
      cands.push({ lvl, fac: f.key, facName: f.n || f.key, skillId: hiId, skillLv: 20, ...botOutfitFor(f.key) });
      continue;
    }
    const sk = cat.skills[id], vc = cat.vcSk[id];
    const req = Math.max(1, Number(sk && sk.req) || 1);
    if (!f.skills.includes(id) || !sk || !vc || req > lvl) continue;
    const maxLv = Math.max(1, Number(sk.max) || 20);
    cands.push({ lvl, fac: f.key, facName: f.n || f.key, skillId: id, skillLv: Math.max(1, Math.min(maxLv, lvl - req + 1)), ...botOutfitFor(f.key) });
  }
  if (!cands.length) return { lvl, ...botOutfitFor(null) };
  const filtered = excludeFacs && excludeFacs.size ? cands.filter((c) => !excludeFacs.has(c.fac)) : cands;
  const pool = filtered.length ? filtered : cands;
  const rv = rng(), r = Number.isFinite(rv) ? rv : 0;
  return pool[Math.min(pool.length - 1, Math.floor(Math.max(0, Math.min(0.999999999999, r)) * pool.length))];
}
function botMap(bai) {
  const z = N.ZONES && N.ZONES.get(+bai), key = z && z.map;
  if (!key) return null;
  if (_botMaps.has(key)) return _botMaps.get(key);
  if (_botMapWait.has(key)) return null;
  const logLoi = (msg) => {
    if (_botMapLoi.has(key)) return;
    _botMapLoi.add(key);
    console.error(`Bot luyện công (${bai}/${key}): ${msg}`);
  };
  try {
    const m = (N.FULL && N.FULL.maps && N.FULL.maps[key]) || (N.MAPS && N.MAPS.maps && N.MAPS.maps[key]);
    const j = m && m.jmo && ((N.FULL && N.FULL.jmo && N.FULL.jmo[m.jmo]) || (N.MAPS && N.MAPS.jmo && N.MAPS.jmo[m.jmo]));
    if (!m || !j || !j.obs || !(j.gw > 0) || !(j.gh > 0) || !(j.cw > 0) || !(j.ch > 0)) {
      _botMaps.set(key, null);
      logLoi("thiếu dữ liệu lưới bản đồ");
      return null;
    }
    const build = (GameMap) => {
      const gm = new GameMap(key, m, j, null, null);
      if (!gm.grid) {
        _botMaps.set(key, null);
        logLoi("không dựng được map.grid");
        return null;
      }
      const adapter = {
        walkable: (x, y) => gm.walkable(x, y) && !gm.an(x, y),
        clear: (ax, ay, bx, by) => gm.clear(ax, ay, bx, by),
        path: (ax, ay, bx, by) => gm.path(ax, ay, bx, by, 4000, 1.25),
      };
      _botMaps.set(key, adapter);
      return adapter;
    };
    try { return build(require("../src/game/map.js").GameMap); }
    catch (e) {
      if (e && e.code === "ERR_REQUIRE_ESM") {
        _botMapWait.set(key, true);
        import("../src/game/map.js").then((mod) => { _botMapWait.delete(key); build(mod.GameMap); }).catch((err) => {
          _botMapWait.delete(key); _botMaps.set(key, null);
          logLoi(err.message);
        });
        return null;
      }
      throw e;
    }
  } catch (e) {
    _botMaps.set(key, null);
    logLoi(e.message);
    return null;
  }
}
function botTao() {
  if (!BOT_BAT) return null;
  try { _botMod = _botMod || require("./bot-luyen-cong.js").taoDoiLuyenCong; return _botMod(); }
  catch (e) {
    if (!_botMapLoi.has("_mod")) { _botMapLoi.add("_mod"); console.error("Bot luyện công:", e.message); }
    return null;
  }
}
const botCastKhac = (a, b) => (!a && !b) ? false : (!a || !b) ? true : a.kind !== b.kind || a.skillId !== b.skillId || a.skillLv !== b.skillLv || a.n !== b.n || a.x !== b.x || a.y !== b.y || a.at !== b.at;
const botBuffKhac = (a, b) => (!a && !b) ? false : (!a || !b) ? true : a.skillId !== b.skillId || a.skillLv !== b.skillLv || a.at !== b.at || a.until !== b.until;
const botLookKhac = (a, b) => (!a && !b) ? false : (!a || !b) ? true : a.armor !== b.armor || a.helm !== b.helm || a.weapon !== b.weapon || a.mantle !== b.mantle;
const botProfKhac = (a, b) => (!a && !b) ? false : (!a || !b) ? true : a.lvl !== b.lvl || a.fac !== b.fac || a.facName !== b.facName || a.skillId !== b.skillId || a.skillLv !== b.skillLv || a.sex !== b.sex || botLookKhac(a.look, b.look);
const botItemKhac = (cu, moi) => (!cu && !moi) ? false : (!cu || !moi) ? true : cu.id !== moi.id || cu.x !== moi.x || cu.y !== moi.y || cu.dir !== moi.dir || cu.act !== moi.act || cu.atkN !== moi.atkN || botProfKhac(cu, moi) || botCastKhac(cu.cast, moi.cast) || botBuffKhac(cu.buff, moi.buff);
function botKhac(cu, moi) {
  const a = Array.isArray(cu) ? cu : [], b = Array.isArray(moi) ? moi : [];
  if (a.length !== b.length) return true;
  for (let i = 0; i < a.length; i++) if (botItemKhac(a[i], b[i])) return true;
  return false;
}
// Khung xuất chiêu gốc 18 khung (src/game/rules.js atkFrames & src/game/vocong.js castStart, CAST_T = 18); làm tròn lên integer ms để tránh đánh sớm hơn client
function botCastMs(spd = 0) {
  const s = Number.isFinite(spd) ? spd : 0;
  const frames = Math.max(1, Math.floor((18 * 100) / (100 + Math.max(-90, s))));
  return Math.ceil((frames * 1000) / 18);
}
const BOT_SPD_KEYS = (phys) => (phys ? ["attackspeed_v", "attackspeed_yan_v"] : ["castspeed_v", "castspeed_yan_v"]);
function botTimedEffectSpec(prev, cat, table, wantAura) {
  if (!prev || !prev.fac || !cat || !Array.isArray(cat.factions) || !cat.skills || !cat.vcSk) return null;
  const effectId = table[prev.fac];
  if (!effectId) return null;
  const lvl = Number(prev.lvl);
  if (!Number.isFinite(lvl) || lvl < 1) return null;
  const f = cat.factions.find((x) => x && x.key === prev.fac);
  if (!f || !Array.isArray(f.skills) || !f.skills.includes(effectId)) return null;
  const sk = cat.skills[effectId], vc = cat.vcSk[effectId];
  const st = vc && vc.state;
  const hasState = typeof st === "number" ? st > 0 : typeof st === "string" && st.trim() !== "" && (!Number.isFinite(+st) || +st > 0);
  if (!sk || (sk.id != null && sk.id !== effectId) || !hasState) return null;
  const req = Math.max(1, Math.floor(Number(sk.req) || 1));
  if (lvl < req) return null;
  if (!sk.target || !sk.target.self || sk.target.enemy) return null;
  if (sk.eqt !== -2 || Boolean(sk.aura) !== wantAura) return null;
  const maxLv = Math.max(1, Math.floor(Number(sk.max) || 20));
  const skillLv = Math.max(1, Math.min(maxLv, Math.floor(lvl) - req + 1));
  if (!sk.lv || typeof sk.lv !== "object") return null;
  let maxTicks = 0;
  for (const [k, a] of Object.entries(sk.lv)) {
    if (k.startsWith("skill_") || !Array.isArray(a) || !a.length) continue;
    const row = a[Math.min(a.length, skillLv) - 1];
    const p2 = Array.isArray(row) ? row[1] : NaN;
    if (typeof p2 === "number" && Number.isFinite(p2) && p2 > maxTicks) maxTicks = p2;
  }
  if (maxTicks < BOT_BUFF_TICK_MIN || maxTicks > BOT_BUFF_TICK_MAX) return null;
  return { skillId: effectId, skillLv, durMs: Math.round((maxTicks * 1000) / 18) };
}
const botBuffSpec = (prev, cat) => botTimedEffectSpec(prev, cat, BOT_BUFFS, false);
const botAuraSpec = (prev, cat) => botTimedEffectSpec(prev, cat, BOT_AURAS, true);
function botPassiveSpeed(prev, cat, isPhys) {
  if (!prev || !prev.fac || !cat || !Array.isArray(cat.factions) || !cat.skills) return 0;
  const passiveId = BOT_PASSIVES[prev.fac];
  if (!passiveId) return 0;
  const lvl = Number(prev.lvl);
  if (!Number.isFinite(lvl) || lvl < 1) return 0;
  const f = cat.factions.find((x) => x && x.key === prev.fac);
  if (!f || !Array.isArray(f.skills) || !f.skills.includes(passiveId)) return 0;
  const sk = cat.skills[passiveId];
  if (!sk || (sk.id != null && sk.id !== passiveId) || sk.aura || (sk.target && sk.target.enemy) || (sk.style != null && sk.style !== 3)) return 0;
  const req = Math.max(1, Math.floor(Number(sk.req) || 1));
  if (lvl < req) return 0;
  const maxLv = Math.max(1, Math.floor(Number(sk.max) || 20));
  const skillLv = Math.max(1, Math.min(maxLv, Math.floor(lvl) - req + 1));
  const pLv = sk.lv;
  if (!pLv || typeof pLv !== "object") return 0;
  let spd = 0;
  for (const k of BOT_SPD_KEYS(isPhys)) {
    const a = Object.hasOwn(pLv, k) ? pLv[k] : null;
    if (!Array.isArray(a) || !a.length) continue;
    const row = a[Math.min(a.length, skillLv) - 1];
    const amt = Array.isArray(row) ? row[0] : NaN, dur = Array.isArray(row) ? row[1] : NaN;
    if (typeof amt === "number" && Number.isFinite(amt) && amt > 0 && dur === -1) spd += amt;
  }
  return spd;
}
function botBuildOpts(prevById, cat, t) {
  if (!prevById || !prevById.size || !cat || !cat.skills) return undefined;
  const opts = new Map();
  for (const [id, prev] of prevById) {
    const opt = {};
    const b = botBuffSpec(prev, cat);
    const a = !b ? botAuraSpec(prev, cat) : null;
    const cur = prev && prev.buff;
    const s = prev && prev.skillId != null ? cat.skills[prev.skillId] : null;
    if (s && s.phys !== undefined) {
      let spd = botPassiveSpeed(prev, cat, Boolean(s.phys));
      if (b && cur && cur.skillId === b.skillId && cur.skillLv === b.skillLv && Number.isFinite(t) && Number.isFinite(cur.at) && Number.isFinite(cur.until) && t >= cur.at && t < cur.until) {
        const bLv = cat.skills[b.skillId] && cat.skills[b.skillId].lv;
        if (bLv && typeof bLv === "object") {
          for (const k of BOT_SPD_KEYS(Boolean(s.phys))) {
            const arr = Object.hasOwn(bLv, k) ? bLv[k] : null;
            if (!Array.isArray(arr) || !arr.length) continue;
            const row = arr[Math.min(arr.length, b.skillLv) - 1];
            const amt = Array.isArray(row) ? row[0] : NaN, ticks = Array.isArray(row) ? row[1] : NaN;
            if (typeof amt === "number" && Number.isFinite(amt) && amt > 0 && typeof ticks === "number" && Number.isFinite(ticks) && ticks > 0) {
              if (t < Math.min(cur.until, cur.at + Math.round((ticks * 1000) / 18))) spd += amt;
            }
          }
        }
      }
      opt.castMs = botCastMs(spd);
    }
    if (b) {
      const active = cur && cur.skillId === b.skillId && cur.skillLv === b.skillLv && Number.isFinite(cur.until);
      if (!active || (Number.isFinite(t) && cur.until - t <= BOT_BUFF_LEAD_MS)) {
        opt.buff = { skillId: b.skillId, skillLv: b.skillLv, castMs: BOT_BUFF_CAST_MS };
      }
    } else if (a) {
      const active = cur && cur.skillId === a.skillId && cur.skillLv === a.skillLv && Number.isFinite(cur.at) && Number.isFinite(cur.until) && (!Number.isFinite(t) || (t >= cur.at && t < cur.until));
      if (!active) {
        opt.buff = { skillId: a.skillId, skillLv: a.skillLv, castMs: BOT_BUFF_CAST_MS };
      }
    }
    if (opt.castMs !== undefined || opt.buff !== undefined) opts.set(id, opt);
  }
  return opts.size ? opts : undefined;
}
function botBuoc(P, M, t, opts) {
  if (!P || (!opts && !botDuoc(P.bai)) || !P.botCtl) return;
  const o = opts || {};
  const z = o.zone !== undefined ? o.zone : N.ZONES.get(P.bai);
  const loadCat = o.getCatalogs || botCatalogs;
  const rng = o.rng || Math.random;
  const map = o.map !== undefined ? o.map : botMap(P.bai);
  const nguoi = o.nguoi || new Map();
  if (!o.nguoi) {
    const TG = require("./the-gioi.js");
    for (const tk of P.trong.keys()) {
      if (!M.has(tk) || (P.cu && P.cu.has(tk))) continue;
      const p = TG.dangChoi(tk);
      if (p && p.zone === P.bai && p.chung === 1 && Number.isFinite(p.x) && Number.isFinite(p.y)) nguoi.set(tk, { x: p.x, y: p.y });
    }
  }
  const quai = [];
  for (const m of P.q.values()) {
    if (!(m.mau > 0)) continue;
    const v = P.vt.get(m.uid);
    const x = v && Number.isFinite(v[0]) ? v[0] : m.x, y = v && Number.isFinite(v[1]) ? v[1] : m.y;
    quai.push({ uid: m.uid, x, y, mau: m.mau, mauMax: m.mauMax, boss: m.boss, ta: m.ta, sat: m.sat, dmg: m.dmg });
  }
  const prevById = new Map();
  for (const b of Array.isArray(P.botsSt) ? P.botsSt : []) {
    if (b && b.id != null) prevById.set(b.id, b);
  }
  const cat = prevById.size ? loadCat() : null;
  const botOpts = botBuildOpts(prevById, cat, t);
  const strikesRaw = P.botCtl.tick(t, nguoi, quai, map, botOpts);
  const rawList = P.botCtl.trangThai();
  if (!Array.isArray(rawList) || rawList.length === 0) {
    if (P.botsSt && P.botsSt.length) { P.botsSt = []; P.doi = true; }
    return;
  }
  const catRoll = cat || loadCat();
  const usedFacs = new Set();
  for (const raw of rawList) {
    const prev = prevById.get(raw.id);
    if (prev && prev.fac) usedFacs.add(prev.fac);
  }
  const strikeById = new Map();
  const buffById = new Map();
  for (const s of Array.isArray(strikesRaw) ? strikesRaw : []) {
    if (!s || s.id == null) continue;
    if (s.uid != null && !strikeById.has(s.id)) strikeById.set(s.id, s.uid);
    else if (s.uid == null && s.buff && !buffById.has(s.id)) buffById.set(s.id, s.buff);
  }
  const hitUids = new Set();
  const killMobs = [];
  const nextList = [];
  for (const raw of rawList) {
    const prev = prevById.get(raw.id);
    let prof;
    if (prev && prev.lvl != null) {
      prof = { lvl: prev.lvl, ...(prev.fac ? { fac: prev.fac, facName: prev.facName, skillId: prev.skillId, skillLv: prev.skillLv } : {}), sex: prev.sex, look: { ...prev.look } };
    } else {
      prof = botRollProfile(z, catRoll, rng, BOT_SKILLS, usedFacs);
      if (prof.fac) usedFacs.add(prof.fac);
    }
    const castWindow = prev && prev.cast && prev.cast.kind === "buff" ? BOT_BUFF_CAST_MS : BOT_CAST_MS;
    let cast = prev && prev.cast && t - prev.cast.at < castWindow ? prev.cast : null;
    let buff = prev && prev.buff && prev.buff.until > t ? prev.buff : null;
    const evBuff = buffById.get(raw.id);
    const reqBuff = botOpts && botOpts.get(raw.id) && botOpts.get(raw.id).buff;
    if (evBuff && reqBuff && evBuff.skillId === reqBuff.skillId && evBuff.skillLv === reqBuff.skillLv) {
      const bSpec = botBuffSpec(prev, cat) || botAuraSpec(prev, cat);
      if (bSpec && bSpec.skillId === evBuff.skillId && bSpec.skillLv === evBuff.skillLv) {
        buff = { skillId: bSpec.skillId, skillLv: bSpec.skillLv, at: t, until: t + bSpec.durMs };
        cast = { kind: "buff", skillId: bSpec.skillId, skillLv: bSpec.skillLv, n: raw.atkN, x: Math.round(raw.x), y: Math.round(raw.y), at: t };
      }
    } else if (buff && Number.isFinite(buff.at) && buff.at <= t) {
      const aSpec = botAuraSpec(prev, cat);
      if (aSpec && aSpec.skillId === buff.skillId && aSpec.skillLv === buff.skillLv && buff.until - t <= BOT_BUFF_LEAD_MS) {
        buff = { skillId: aSpec.skillId, skillLv: aSpec.skillLv, at: buff.at, until: t + aSpec.durMs };
      }
    }
    const hitUid = strikeById.get(raw.id);
    if (hitUid != null && !hitUids.has(hitUid)) {
      hitUids.add(hitUid);
      const m = P.q.get(hitUid);
      if (m && m.mau > 0 && !m.boss && !m.ta && !m.sat && m.dmg.size === 0 && (!m.danhLuc || t - m.danhLuc >= 12000)) {
        const v = P.vt.get(m.uid);
        const tx = v && Number.isFinite(v[0]) ? v[0] : m.x, ty = v && Number.isFinite(v[1]) ? v[1] : m.y;
        cast = { n: raw.atkN, x: Math.round(tx), y: Math.round(ty), at: t };
        const dmg = Math.max(1, Math.floor(m.mauMax * 0.05));
        m.mau = Math.max(0, m.mau - dmg);
        P.hpDoi.add(m.uid); P.doi = true;
        if (m.mau <= 0) killMobs.push(m);
      }
    }
    nextList.push({ ...raw, ...prof, ...(cast ? { cast } : {}), ...(buff ? { buff } : {}) });
  }
  if (botKhac(P.botsSt, nextList)) { P.botsSt = nextList; P.doi = true; }
  if (killMobs.length) {
    if (o.onKill) { for (const km of killMobs) o.onKill(km); }
    else { for (const km of killMobs) chet(P, km); phat(P); }
  }
}
// quái bản chung mạnh hơn (anh 03/11 "bãi quái chung quái mạnh hơn 50% bao gồm cả tần suất tấn công" — cau-hinh.json quaiChung.manh): máu nhân ở
// đây lúc chủ bãi sinh (qcSinh); sát thương + tần suất đánh trình duyệt nhân (luật quaiChung.manh — src/game/quaichung.js)
const QC_MAU = Math.max(1, +((CFG.manh || {}).mau) || 1);
const BAI = new Set((CFG.bai || []).map(Number));
const [THEM, THEM_MAX] = Array.isArray(CFG.soQuai) ? CFG.soQuai : [10, 30];
const CB = DO.LUAT.canBang || {};
// số quái bản riêng của bãi — như src/game/world.js: canBang.bai[mã].soQuai > canBang.soQuai > 65
const soGoc = (bai) => { const v = (CB.bai && CB.bai[bai] && CB.bai[bai].soQuai) ?? CB.soQuai; return v > 0 ? Math.round(v) : 65; };
const ST_GIAY = +CFG.stGiay || 500000, XOA_MS = (+CFG.xoaSau || 60) * 1000, XAC_MS = 2500, GUI_MS = 100, NHAC_MS = 1000, SONG_MS = 10000, CHU_MS = 5000;
const BO_MS = 30000; // qcBo: con bị đánh trong chừng này thì chưa bỏ
const NK_GIU = 400;  // giữ chừng này lần đổi danh sách quái (sinh / dọn): người chậm hơn thế nhận đủ danh sách
const PH = new Map();  // mã bãi -> P
const CHO = new Map(); // tài khoản -> [{ r: bản ghi giết như nhịp b.k, he: phần kinh nghiệm, top }]
const NV_SAT = new Map(); // tài khoản -> số hiệu Boss Sát thủ đang nhận nhiệm vụ (nvSat — api.js nhịp)
const SAT_CHET = new Map(); // "bãi:số hiệu boss" -> lúc boss chung chết (giữ cả khi phòng bị bỏ — hồi sinh đủ satThu.hoiSinh giây)

const bat = (bai) => BAI.has(+bai);
function phong(bai) {
  let P = PH.get(bai);
  if (!P) {
    P = { bai, q: new Map(), vt: new Map(), trong: new Map(), song: new Map(), an: new Set(), chu: null, ack: new Map(), han: new Map(), dan: new Map(),
      seq: 0, sv: 0, daSpec: new Map(), doi: true, guiLuc: 0, rong: 0, hpDoi: new Set(), hpLuc: 0, nk: [], ...(botDuoc(bai) ? { botCtl: botTao(), botsSt: [] } : {}) };
    PH.set(bai, P);
  }
  return P;
}
const capP = (P) => soGoc(P.bai) + Math.min(THEM_MAX, THEM * Math.max(0, P.trong.size - 1));
// chủ bãi: giữ người đang làm nếu còn trong bãi, tab hiện và còn báo sống; không thì người tab hiện đầu tiên, không có thì người đầu tiên
function chonChu(P, t) {
  const duoc = (a) => !(P.cu && P.cu.has(a)); // trang có bản đồ bãi cũ không làm chủ bãi (cuBdv)
  const tot = (a) => P.trong.has(a) && duoc(a) && !P.an.has(a) && t - (P.song.get(a) || 0) < CHU_MS;
  const ds = [...P.trong.keys()].filter(duoc), moi = tot(P.chu) ? P.chu : ds.find(tot) || ds.find((a) => t - (P.song.get(a) || 0) < CHU_MS) || ds[0] || null;
  if (moi !== P.chu) { P.chu = moi; P.doi = true; }
}
// Phiên bản bản đồ bãi (assets/web/map/map.json zones bdv — anh 11/11 Thục Cương sơn 92 đổi khung bản đồ): chủ bãi sinh quái theo lưới của máy mình,
// trang chưa tải lại (bdv khác — trang trước 11/11 không gửi bdv: ws.js "vao") giữ lưới cũ -> quái ra chỗ chặn / ngoài đường của trang mới (soát 11/11:
// 51%). Trang đó không làm chủ bãi (chonChu); người đó nhận 1 tin hệ thống riêng nhắc tải lại trang (mỗi BAO_BDV_MS 1 lần)
const BAO_BDV = new Map(), BAO_BDV_MS = 10 * 60 * 1000;
function cuBdv(P, M, t) {
  const v = (N.ZONES.get(P.bai) || {}).bdv | 0;
  P.cu = v ? new Set([...M].filter(([, kn]) => (kn.bdv | 0) !== v).map(([a]) => a)) : null;
  if (!P.cu) return;
  for (const a of P.cu) {
    if (t - (BAO_BDV.get(a) || 0) < BAO_BDV_MS) continue;
    BAO_BDV.set(a, t);
    try { require("./the-gioi.js").thongBaoTk(`${(N.ZONES.get(P.bai) || {}).n || "Bãi này"} vừa đổi bản đồ — tải lại trang (F5) để thấy quái đứng đúng chỗ`, a, true); } catch (e) { console.error("Quái chung — báo tải lại:", e.message); }
  }
}
const mauCua = (m) => [m.uid, Math.max(0, Math.ceil(m.mau))];
const dongQ = (m) => [m.uid, m.tpl, m.lv, m.he, m.mauMax, m.x, m.y, m.boss, m.ta, m.sat || 0]; // sat: số hiệu Boss Sát thủ chung
// danh sách quái đổi (sinh: e.them = dòng q, dọn: e.bo = mã) -> bản mới + ghi nhật ký để gửi phần đổi
function doiDs(P, e) {
  P.sv++; e.sv = P.sv; P.nk.push(e); P.doi = true;
  if (P.nk.length > NK_GIU) P.nk.splice(0, P.nk.length - NK_GIU);
}
// hd: chỉ các con đổi máu từ lượt trước (null: gửi đủ hp); qd: danh sách đổi từ bản tu { tu, a: [dòng q thêm], x: [mã bỏ] }
function trangThai(P, tk, full, dan, hd, qd) {
  return { bai: P.bai, chu: P.trong.get(P.chu) || null, tv: [...P.trong.values()], cap: capP(P), sv: P.sv,
    ...(hd ? { hd } : { hp: [...P.q.values()].map(mauCua) }), dan, ack: P.ack.get(tk) || 0, gio: Date.now(), ...(qd ? { qd } : {}),
    ...(botDuoc(P.bai) && "botsSt" in P ? { bots: P.botsSt } : {}),
    ...(full ? { q: [...P.q.values()].map(dongQ), vt: [...P.vt].map(([u, v]) => [u, ...v]) } : {}) };
}
// gửi trạng thái cho cả bãi: người có bản danh sách mà nhật ký còn giữ đủ từ đó -> chỉ phần đổi (qd); người mới / bản quá cũ -> đủ danh sách
function phat(P) {
  const t = Date.now(); P.guiLuc = t; P.doi = false;
  const dan = [...P.dan]; P.dan.clear();
  const du = t - P.hpLuc >= NHAC_MS; if (du) P.hpLuc = t;
  const hd = du ? null : [...P.hpDoi].map((u) => P.q.get(u)).filter(Boolean).map(mauCua);
  P.hpDoi.clear();
  for (const tk of P.trong.keys()) {
    const kn = WS.cua(tk); if (!kn) continue;
    const s0 = P.daSpec.get(tk);
    let full = false, qd = null, hdc = hd;
    if (s0 !== P.sv) {
      if (s0 != null && P.nk.length && P.nk[0].sv <= s0 + 1) {
        const a = new Map(), x = [];
        for (const e of P.nk) if (e.sv > s0) { if (e.them) a.set(e.them[0], e.them); else if (a.has(e.bo)) a.delete(e.bo); else x.push(e.bo); }
        qd = { tu: s0, a: [...a.values()], x };
        if (hd) hdc = [...hd, ...qd.a.filter((r) => P.q.has(r[0])).map((r) => mauCua(P.q.get(r[0])))];
      } else full = true;
      P.daSpec.set(tk, P.sv);
    }
    kn.gui({ t: "qc", p: trangThai(P, tk, full, dan, full ? null : hdc, qd) });
  }
}

// mỗi 100 ms: người vào / ra (kênh tức thời ở bãi + đã gửi qcVao), chủ bãi, dọn xác, gửi trạng thái; bãi không còn ai quá xoaSau giây thì bỏ
setInterval(() => {
  if (!BAI.size) return;
  const t = Date.now(), co = new Map();
  WS.moi((kn) => { if (bat(kn.zone) && kn.qc === kn.zone && t - (kn.qcLuc || 0) < SONG_MS) (co.get(kn.zone) || co.set(kn.zone, new Map()).get(kn.zone)).set(kn.ten, kn); });
  for (const bai of BAI) {
    const M = co.get(bai) || new Map();
    let P = PH.get(bai);
    if (!P && !M.size) continue;
    P = P || phong(bai);
    for (const [tk, kn] of M) { P.song.set(tk, kn.qcLuc); if (!P.trong.has(tk)) { const p = require("./the-gioi.js").dangChoi(tk); if (p) { P.trong.set(tk, p.name); P.doi = true; } } }
    for (const tk of [...P.trong.keys()]) if (!M.has(tk)) { P.trong.delete(tk); P.an.delete(tk); P.daSpec.delete(tk); P.song.delete(tk); P.doi = true; }
    cuBdv(P, M, t);
    chonChu(P, t);
    for (const [u, m] of P.q) if (m.mau <= 0 && t - m.chet > XAC_MS) { P.q.delete(u); P.vt.delete(u); doiDs(P, { bo: u }); }
    satBai(P, t);
    botBuoc(P, M, t);
    if (!P.trong.size) { if (!P.rong) P.rong = t; else if (t - P.rong > XOA_MS) PH.delete(bai); continue; }
    P.rong = 0;
    if ((P.doi && t - P.guiLuc >= GUI_MS) || t - P.guiLuc >= NHAC_MS) phat(P);
  }
}, 100).unref();

// Boss Sát thủ chung của bãi P: boss người trong bản chung đang cần (nhiệm vụ đúng bãi này) mà chưa có -> sinh (đủ satThu.hoiSinh giây từ lần
// chết); boss không còn ai cần quá satThu.boChung giây và BO_MS không ai đánh -> bỏ
function satBai(P, t) {
  const ST = SAT().ST.boss, CF = SAT().CF, can = new Set(), song = new Map();
  for (const tk of P.trong.keys()) { const id = NV_SAT.get(tk); if (id && ST[id] && (ST[id].bai | 0) === P.bai) can.add(id); }
  for (const m of P.q.values()) if (m.sat && m.mau > 0) song.set(m.sat, m);
  for (const id of can) {
    const m = song.get(id); if (m) { m.canLuc = t; continue; }
    if (t - (SAT_CHET.get(P.bai + ":" + id) || 0) < CF.hoiSinh * 1000) continue;
    const b = ST[id], he = Math.floor(Math.random() * 5), mau = Math.max(1, Math.round(DO.mauSat(b, he))), uid = ++P.seq;
    const x = { uid, tpl: b.tpl, lv: b.lv, he, mau, mauMax: mau, x: b.x, y: b.y, boss: 0, ta: 0, sat: id, dmg: new Map(), canLuc: t };
    P.q.set(uid, x); doiDs(P, { them: dongQ(x) }); P.hpDoi.add(uid);
  }
  for (const [id, m] of song) if (!can.has(id) && t - m.canLuc > CF.boChung * 1000 && t - (m.danhLuc || 0) > BO_MS) { P.q.delete(m.uid); P.vt.delete(m.uid); doiDs(P, { bo: m.uid }); }
}
// nhiệm vụ Boss Sát thủ đang nhận của tài khoản tk (api.js mỗi nhịp — h.satThu.nv; 0 = không có)
function nvSat(tk, id) { if (id > 0) NV_SAT.set(tk, id | 0); else NV_SAT.delete(tk); }

// con quái chết (máu chung về 0): thưởng chờ nhịp sau cho từng người có đánh (người nhiều nhất nhận trọn)
function chet(P, m) {
  m.mau = 0; m.chet = Date.now(); P.doi = true;
  const v = P.vt.get(m.uid), x = v ? v[0] : m.x, y = v ? v[1] : m.y;
  let tong = 0, top = null, max = -1;
  for (const [tk, d] of m.dmg) { tong += d; if (d > max) { max = d; top = tk; } }
  const r = [P.bai, m.tpl, m.lv, m.sat ? 3 : m.boss ? 1 : m.ta ? 2 : 0, m.he, Math.round(x), Math.round(y)];
  if (m.sat) SAT_CHET.set(P.bai + ":" + m.sat, m.chet);
  const doiTop = top ? (require("./to-doi.js").thanhVien(top) || { tv: [] }).tv : [];
  // Phân Thân (anh 05/11): ai mà quá nửa sát thương của họ là của phân thân -> phần của họ coi như phân thân giết: kinh nghiệm, không tiền / đồ (cả bảng
  // Boss Sát thủ — soát 05/11: trước chỉ xét người đứng đầu)
  const laPt = (tk, d) => !!m.dmgPt && (m.dmgPt.get(tk) || 0) * 2 > d;
  // anh 18/11 — nguồn sự kiện (nguon-su-kien.js satThu): Boss Sát thủ — số người CÙNG ĐỘI được tính hạ boss (có nhiệm vụ đúng boss này + có đánh), tính cả mình
  const duocSat = m.sat ? new Set([...m.dmg].filter(([tk, d]) => d > 0 && NV_SAT.get(tk) === m.sat).map(([tk]) => tk)) : null;
  const soDoiSat = (tk) => { if (!duocSat || !duocSat.has(tk)) return 1; const d = require("./to-doi.js").thanhVien(tk); return d ? d.tv.filter((x) => duocSat.has(x)).length || 1 : 1; };
  for (const [tk, d] of m.dmg) {
    if (!(d > 0) || (!m.sat && tk !== top && doiTop.includes(tk))) continue; // cùng đội người nhận trọn: nhận phần chia đội thay phần sát thương (Boss Sát thủ: ai có nhiệm vụ cũng phải có phần riêng)
    const L = CHO.get(tk) || []; L.push({ r, he: tk === top ? 1 : d / tong, top: tk === top, ...(laPt(tk, d) ? { pt: 1 } : {}), ...(m.sat ? { ds: soDoiSat(tk) } : {}) }); if (L.length > 400) L.shift(); CHO.set(tk, L);
  }
}
// sát thương của tk ở bãi (kênh tức thời "qcd" / nhịp b.qcd): ack số tin, trừ máu theo hạn mức stGiay, ghi người vừa đánh (chủ bãi chọn mục tiêu)
const QT_ = (tk) => { try { return require("./bao-mat.js").qtMo(tk); } catch { return false; } }; // quản trị đã mở khóa an toàn: bỏ hạn mức sát thương / giây (anh 18/11 — "Một đòn chết" của công cụ thử)
function danh(tk, bai, tin) {
  const P = PH.get(+bai); if (!P || !P.trong.has(tk) || !tin || typeof tin !== "object") return;
  const s = Math.floor(+tin.s || 0); if (s > (P.ack.get(tk) || 0)) { P.ack.set(tk, s); P.doi = true; }
  const t = Date.now(), H = P.han.get(tk) || { han: ST_GIAY * 3, luc: t };
  H.han = Math.min(ST_GIAY * 3, H.han + ((t - H.luc) / 1000) * ST_GIAY); H.luc = t; P.han.set(tk, H);
  const qt = QT_(tk); if (qt) H.han = Infinity;
  let coChet = false;
  // tin.dp: sát thương của phân thân người này (anh 05/11 — may-chu/phan-than.js): tính vào phần của người thuê (chung hạn mức stGiay), ghi riêng
  // m.dmgPt để biết phần của từng người là của phân thân (chet: laPt)
  let tho = 0; // sát thương gửi lên của chính người này (chưa cắt theo hạn mức, không tính phân thân) — nghi hack sát thương (anh 16/11 — may-chu/nghi-dame.js, chỉ ghi)
  for (const [ds, pt] of [[tin.d, false], [tin.dp, true]]) for (const r of Array.isArray(ds) ? ds.slice(0, 120) : []) {
    const m = Array.isArray(r) && P.q.get(r[0] | 0), v = Math.floor(+r[1] || 0);
    if (!m || m.mau <= 0 || !(v > 0)) continue;
    if (!pt) tho += v;
    if (pt && m.sat) continue; // Boss Sát thủ: phân thân không gây sát thương, chỉ hỗ trợ (anh 13/11 — trang cũ chưa F5 vẫn gửi dp)
    const nhan = Math.min(v, H.han, m.mau); if (!(nhan > 0)) continue;
    H.han -= nhan; m.mau -= nhan; m.dmg.set(tk, (m.dmg.get(tk) || 0) + nhan); m.danhLuc = t; P.dan.set(m.uid, P.trong.get(tk)); P.hpDoi.add(m.uid); P.doi = true;
    if (!pt && botDuoc(P.bai) && P.botCtl && !m.boss && !m.ta && !m.sat) P.botCtl.ghiDanh(t, tk, m.uid);
    if (pt) { m.dmgPt = m.dmgPt || new Map(); m.dmgPt.set(tk, (m.dmgPt.get(tk) || 0) + nhan); }
    if (m.mau <= 0) { chet(P, m); coChet = true; }
  }
  if (tho > 0 && !qt) ND.cong(tk, "qc", tho);
  if (coChet) phat(P); // có con chết: báo cả bãi ngay, không chờ lượt gửi 100 ms (anh 02/11 "lag và delay giữa 2 acc")
  const st = (Array.isArray(tin.st) ? tin.st.slice(0, 60) : []).filter((r) => Array.isArray(r) && P.q.has(r[0] | 0))
    .map((r) => [r[0] | 0, Math.max(0, Math.min(30000, r[1] | 0)), Math.max(0, Math.min(30000, r[2] | 0))]);
  if (st.length) for (const a of P.trong.keys()) if (a !== tk) WS.guiTk(a, { t: "qct", st });
}
const songKn = (kn) => { kn.qcLuc = Date.now(); };
// vào bãi / nối lại kênh (ws.js "vao" — kn.chung): bản quái chung thì vào phòng ngay (nối lại kênh cũng không rơi khỏi phòng), bản riêng thì ra
WS.nhan("vao", (kn) => {
  kn.qc = kn.chung && bat(kn.zone) ? kn.zone : -1;
  if (kn.qc < 0) return;
  songKn(kn);
  const P = PH.get(kn.zone); if (P) P.daSpec.delete(kn.ten);
});
// tin.s = số tin sát thương trình duyệt đã đếm: tải lại trang thì đếm lại từ 1 -> hạ số đã nhận xuống (giữ số cũ thì tin mới bị coi như đã nhận).
// Trang cũ chưa F5 (kn.moi false — không biết bản riêng / chung): vẫn vào phòng như bản thử 02/11, không thì bãi chính không có quái
WS.nhan("qcVao", (kn, tin) => {
  if (!bat(kn.zone) || (kn.moi && !kn.chung)) return;
  if (!kn.moi) kn.chung = 1;
  kn.qc = kn.zone; songKn(kn);
  const P = PH.get(kn.zone); if (!P) return;
  P.daSpec.delete(kn.ten); // lần gửi tới kèm đủ danh sách
  if (Number.isFinite(+tin.s)) P.ack.set(kn.ten, Math.min(P.ack.get(kn.ten) || 0, Math.max(0, Math.floor(+tin.s))));
});
WS.nhan("qcAn", (kn, tin) => { if (kn.qc !== kn.zone) return; songKn(kn); const P = PH.get(kn.zone); if (!P) return; if (tin.an) P.an.add(kn.ten); else P.an.delete(kn.ten); });
WS.nhan("qcd", (kn, tin) => { if (kn.qc === kn.zone) { songKn(kn); danh(kn.ten, kn.zone, tin); } });
// chủ bãi sinh quái: kiểm mẫu thuộc bãi (thủ lĩnh = mẫu trùm bãi), cấp quanh mốc bãi, máu trong khoảng; mỗi lúc 1 thủ lĩnh / 1 tinh anh; tổng ≤ số quái + 2
WS.nhan("qcSinh", (kn, tin) => {
  const P = PH.get(kn.zone); if (!P || P.chu !== kn.ten || !Array.isArray(tin.ds)) return;
  const Z = N.ZONES.get(P.bai); if (!Z) return;
  songKn(kn);
  const song = [...P.q.values()].filter((m) => m.mau > 0 && !m.sat); // Boss Sát thủ chung không tính vào số quái
  let n = song.length, coBoss = song.some((m) => m.boss), coTa = song.some((m) => m.ta);
  for (const r of tin.ds.slice(0, 10)) {
    if (!Array.isArray(r) || n >= capP(P) + 2) break;
    const tpl = r[0] | 0, lv = r[1] | 0, boss = r[6] ? 1 : 0, ta = !boss && r[7] ? 1 : 0;
    if (!(boss ? Z.boss === tpl : (Z.m || []).includes(tpl)) || lv < Z.lo - 5 || lv > Z.hi + 10 || (boss && coBoss) || (ta && coTa)) continue;
    const mau = Math.max(1, Math.min(2e8, Math.floor((+r[3] || 0) * QC_MAU))), uid = ++P.seq; // × manh.mau: quái bản chung mạnh hơn (anh 03/11)
    const m = { uid, tpl, lv, he: Math.max(0, Math.min(4, r[2] | 0)), mau, mauMax: mau, x: Math.round(+r[4] || 0), y: Math.round(+r[5] || 0), boss, ta, dmg: new Map() };
    P.q.set(uid, m);
    n++; if (boss) coBoss = true; if (ta) coTa = true;
    doiDs(P, { them: dongQ(m) }); P.hpDoi.add(uid);
  }
});
// chủ bãi báo vị trí + mục tiêu + số đòn đã vung (anh 02/11: máy khác vẽ theo — nội suy như người chơi khác) -> giữ (người vào sau nhận trong
// danh sách đủ) + chuyển ngay cho người khác trong bãi, kèm ts = đồng hồ máy chủ bãi lúc báo (ms)
WS.nhan("qch", (kn, tin) => {
  const P = PH.get(kn.zone); if (!P || P.chu !== kn.ten || !Array.isArray(tin.q)) return;
  songKn(kn);
  const q = [], ts = Math.round(+tin.ts || 0);
  for (const r of tin.q.slice(0, 150)) {
    if (!Array.isArray(r) || !P.q.has(r[0] | 0)) continue;
    const v = [Math.round(+r[1] || 0), Math.round(+r[2] || 0), typeof r[3] === "string" ? r[3].slice(0, 32) : ""];
    P.vt.set(r[0] | 0, v); q.push([r[0] | 0, ...v, Math.max(0, r[4] | 0)]);
  }
  // d: tin báo đòn (chỉ con vừa vung — máy khác không lấy làm mốc nhịp, quaichung.js viTri; soát 06/11)
  if (q.length) for (const a of P.trong.keys()) if (a !== kn.ten) WS.guiTk(a, { t: "qch", q, ...(ts > 0 ? { ts } : {}), ...(tin.d ? { d: 1 } : {}) });
});
// chủ bãi (bản đồ dựng nguyên — Phong Lăng Độ): con ở quá xa mọi người trong bãi -> bỏ (chủ bãi sinh lại quanh người — như World.boQuaiXa bản
// riêng); con đang có người đánh (trong BO_MS) / thủ lĩnh / tinh anh thì giữ
WS.nhan("qcBo", (kn, tin) => {
  const P = PH.get(kn.zone); if (!P || P.chu !== kn.ten || !Array.isArray(tin.u)) return;
  songKn(kn);
  const t = Date.now();
  for (const u of tin.u.slice(0, 100)) {
    const m = P.q.get(u | 0);
    if (!m || m.mau <= 0 || m.boss || m.ta || m.sat || t - (m.danhLuc || 0) < BO_MS) continue;
    P.q.delete(m.uid); P.vt.delete(m.uid); doiDs(P, { bo: m.uid });
  }
});

// thưởng các con quái chung đã chết mà tk có đánh (api.js nhịp): do.js gietQuai với ctx.chung (máy chủ đã xác nhận — không kiểm lại); món / tiền
// rơi kèm chỗ con chết (x, y, z) để trình duyệt vẽ; n = số con nhận trọn (ủy thác đo tốc độ giết — do.js uyThacDo)
function nhanThuong(h, tk, key, admin) {
  const L = CHO.get(tk); if (!h || !L || !L.length) return null;
  CHO.delete(tk);
  const out = { kn: 0, len: 0, n: 0, nBh: 0, nhan: [], roi: [], tin: [] }; // nBh: số con tính cống hiến bang hội (chỉ con mình nhận trọn — api.js BH.quai)
  for (const o of L) {
    const kq = DO.gietQuai(h, [o.r], { ten: tk, admin, key, chung: true, heSoKn: o.he, khongRoi: !o.top || !!o.pt, khongChia: !o.top, ...(o.pt ? { pt: 1 } : {}), ...(o.ds ? { doiSat: o.ds } : {}) }); // o.pt: phân thân giết — kinh nghiệm, không tiền / đồ
    out.kn += kq.kn; out.len += kq.len; if (o.top) out.n += kq.n;
    if (o.top) out.nBh += kq.nBh | 0; // bang hội đợt 2
    const [z, , , , , x, y] = o.r;
    for (const m of kq.nhan) out.nhan.push({ ...m, x, y, z });
    for (const [, g, gid] of kq.roi || []) out.roi.push({ g: gid, tien: g, x, y, z });
    if (kq.tin) out.tin.push(...kq.tin);
    if (kq.tui) out.tui = 1; // anh 18/11: Boss Sát thủ chung — Sát Thủ lệnh / rượu / Trung Dược đã vào túi -> nhịp gửi túi mới (api.js)
  }
  return out.kn || out.nhan.length || out.roi.length || out.tin.length ? out : null;
}

module.exports = { bat, danh, nhanThuong, nvSat, BAI, _bot: { BOT_LO_MIN, BOT_SKILLS, BOT_BUFFS, BOT_PASSIVES, BOT_AURAS, BOT_OUTFITS, BOT_OUTFIT_DEFAULT, botDuoc, botMap, botCatalogs, botPickLevel, botRollProfile, botCastMs, botBuffSpec, botAuraSpec, botPassiveSpeed, botBuildOpts, botBuoc, botKhac } };
