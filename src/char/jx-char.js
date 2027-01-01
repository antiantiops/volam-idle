// Vẽ nhân vật bằng hình GỐC của client Võ Lâm 1 PC (assets/jxchar/). Định dạng kho + quy tắc + bằng chứng: assets/jxchar/README.md
//
//   const jx = await JxChar.load("assets/jxchar/");
//   const look = jx.look({ sex: "m", helm: 3, armor: 5, weapon: 12, horse: 0, mantle: 0 });
//   await jx.ensure(look, "FightStand");
//   jx.draw(ctx, look, { act: "FightStand", dir: 3, t: 0.4, x: 300, y: 260, scale: 1 });
//
// - id kiểu dáng = số hàng trong bảng client (tính từ 1), trùng id bộ A / B của assets/char/item-looks.json. 0 = không có
//   (ngựa, áo choàng). Mũ -> đầu + tóc; áo -> vai + thân + 2 tay; vũ khí -> 2 vũ khí (+ hiệu ứng); ngựa -> 3 phần ngựa (+ hiệu ứng).
// - Động tác: 14 tên logic của engine (FightStand, NormalStand1, NormalStand2, FightWalk, NormalWalk, FightRun, NormalRun, Wound,
//   Die, Attack1, Attack2, Magic, SitDown, JunpFly — chữ "Junp" ghi sai y như client, nhận cả "JumpFly") được đổi sang tên động tác
//   thật theo bảng ghép của HÀNG vũ khí (đi bộ / cưỡi ngựa). Truyền thẳng tên thật (vd "MeleeWCut") cũng được.
// - Hướng 0..7 theo src/dir.js (0 = nam, theo chiều kim đồng hồ). Khung hướng h = h × (số khung mỗi hướng) + k.
// - Thứ tự vẽ: dòng Line (mốc = số khung trên cả file thân) > Dir của động tác > [DEFAULT]. Bóng vẽ đầu tiên. Hiệu ứng vũ khí /
//   ngựa vẽ ngay sau bộ phận gốc, kiểu CỘNG SÁNG ("lighter"): file hiệu ứng là ảnh tối trên nền đen đục (đen = không thêm sáng);
//   hiệu ứng vũ khí nhuộm theo cột ChangeColor của bảng (màu điểm × màu nhuộm / 255).
// - Nhịp: client ghi nhịp 1 cho hầu hết động tác nhân vật (tốc độ do logic game quyết). Mặc định 1 khung mỗi vòng engine
//   (TICK_MS = 1000/18 ms); game muốn khác thì truyền opt.ms (ms / khung) hoặc opt.duration (giây / lượt) hoặc opt.frame.

import { decodeSpr, buildAtlas, anhLoc, TICK_MS } from "../jx/spr.js";
import { layTep } from "../tai-tep.js"; // tải có hạn "khựng 15 giây thì bỏ" (anh 28/10 — thanh tải kẹt)

export function drawNativePose(ctx, pose, layers, dir, frame, anchorX, anchorY) {
  const n = layers?.[5]?.meta?.framesPerDir;
  if (!Number.isInteger(dir) || dir < 0 || dir >= 8 || !Number.isInteger(n) || n <= 0 ||
      !Number.isInteger(frame) || frame < 0 || frame >= n) throw new RangeError("Invalid native pose direction or body frame");
  for (const [code, path] of [[8, pose?.leftHand], [9, pose?.rightHand]]) {
    const actual = layers[code]?.path;
    if (typeof path !== "string" || !path || typeof actual !== "string" || actual.toLowerCase() !== path.toLowerCase())
      throw new Error(`Native weapon path mismatch: ${code}`);
  }
  const absolute = dir * n + frame;
  const order = Object.hasOwn(pose.frameOverrides ?? {}, absolute) ? pose.frameOverrides[absolute] : pose.zOrder?.[dir];
  if (!Array.isArray(order) || ![5, 8, 9].every(code => order.includes(code)))
    throw new Error(`Missing native pose order: ${absolute}`);

  const draws = [];
  for (const code of order) {
    if (!Number.isInteger(code)) throw new Error(`Invalid native layer code: ${code}`);
    const layer = layers[code];
    if (!layer) continue;
    const m = layer.meta;
    if (m?.directions !== 8 || !Number.isInteger(m.framesPerDir) || m.framesPerDir <= 0)
      throw new Error(`Invalid native layer: ${code}`);
    const index = dir * m.framesPerDir + Math.floor(frame * m.framesPerDir / n);
    const image = layer.images?.[index], rect = m.frames?.[index];
    const x = anchorX - m.centerX + (m.canvas?.aligned ? -m.canvas.shiftX : rect?.offsetX);
    const y = anchorY - m.centerY + (m.canvas?.aligned ? -m.canvas.shiftY : rect?.offsetY);
    if (!image || !rect || !Number.isFinite(x) || !Number.isFinite(y))
      throw new Error(`Missing or invalid native sprite: ${code}:${index}`);
    draws.push([image, Math.round(x), Math.round(y)]);
  }
  ctx.save();
  try {
    if (ctx.canvas?.style) ctx.canvas.style.imageRendering = "pixelated";
    ctx.imageSmoothingEnabled = false;
    for (const [image, x, y] of draws) ctx.drawImage(image, x, y);
  } finally {
    ctx.restore();
  }
}

const RETRY_MS = 2000;
const LOGICAL_ALIAS = { JumpFly: "JunpFly" };
const WING_ATLAS_PLACEMENT = { 1: [1, 6], 2: [1, 3], 3: [1, 6], 6: [2, 4], 7: [1, 2], 8: [2, 0], 9: [1, 3], 10: [0, 3], 11: [1, 3], 42: [1, 6], 43: [1, 3], 44: [2, 2], 50: [0, 6], 51: [0, 3] };
// MU Season 6 effect variants: use the reviewed base atlas and its exact draw order.
// 2D adaptation of OpenMu wings.ts (39bced3), not a bone-level simulation.
const WING_EFFECTS = { 12: [7, "#bb70ff", "flare"], 13: [8, "#ffa34c", "storm"], 14: [11, "#c9aaff", "pulse"], 15: [43, "#ffd778", "chrome"], 16: [44, "#b9e7ff", "chrome"] };
const WING06_BEFORE = [[0, 1], [0], [0], [], [], [], [1], [1]];
const WING06_AFTER = [[], [1], [1], [0, 1], [1, 0], [1, 0], [0], [0]];
const WING06_HINGES = [[80, 74], [78, 73], [77.166, 72.399], [77.9955, 71.397], [80, 71], [82.0045, 71.397], [82.834, 72.399], [82, 73]];
const WING06_FRONT_HINGES = { 1: [78.58965405208093, 73.4789733046959], 7: [81.41034594791907, 73.4789733046959] };
const GROUP_OF = { head: "helm", hair: "helm", shoulder: "armor", body: "armor", lhand: "armor", rhand: "armor", lweapon: "weapon", rweapon: "weapon", horsef: "horse", horsem: "horse", horseb: "horse", mantle: "mantle" };
const LOOP = /Stand|Walk|Run/;
// Kiểu dáng khi KHÔNG mang đồ (nhân vật mới tạo): mũ #19 (Bố Cân), áo #19 (Áo vải thô), tay không (#1 "空手"). Bằng chứng:
// client settings/item/helmres.txt, armorres.txt dòng 1 -> bộ phận 20 (= kiểu #19, vì số bộ phận = số thường + 1),
// meleeres.txt dòng 1 -> 2 (= #1 tay không) — dòng 1 không ứng với món nào (món hàng r ở dòng r + 1); bản 2 js/jxparts.js
// JXLOOK.none = { armor: 19, helm: 19, weapon: 1 }. Mũ / áo #1 là đồ Thiếu Lâm (Sa Di Giới Cô, Sa Di phục) — không phải mặc định.
export const NONE = { helm: 19, armor: 19, weapon: 1 };
// Lễ phục (anh 15/11 — Phi Phong bị đè lên áo có sẵn tà áo): áo kiểu 43–46 là hình liền cả bộ (躯体 ma_lf_00..03 / fm_lf_00..03, không vai / tay
// riêng — Kinh Thiên giáp vẽ sẵn áo choàng đỏ, các bộ khác là áo dài lễ phục) -> không vẽ áo choàng (披风) lên. GIỐNG may-chu/do.js LE_PHUC.
export const LE_PHUC = new Set([43, 44, 45, 46]);

export class JxChar {
  static async load(base) {
    base = base.endsWith("/") ? base : base + "/";
    const r = await fetch(base + "jxchar.json", { cache: "no-cache" });
    if (!r.ok) throw new Error(`Không đọc được ${base}jxchar.json (${r.status})`);
    const meta = await r.json();
    if (meta.format !== "vl-jxchar-pack" || meta.version !== 2) throw new Error("jxchar.json không đúng định dạng vl-jxchar-pack v2");
    return new JxChar(base, meta);
  }

  constructor(base, meta) {
    this.base = base;
    this.meta = meta;
    this.codePart = Object.fromEntries(Object.entries(meta.parts).map(([p, v]) => [v.code, p]));
    this.fxOf = {};
    for (const [fx, v] of Object.entries(meta.fx)) (this.fxOf[v.of] = this.fxOf[v.of] || []).push(fx);
    this._sheets = new Map(); // chỉ số file -> { canvas, rects }
    this._load = new Map();   // chỉ số file -> { p, failed }
    this._tint = new Map();   // "file|màu" -> tấm hiệu ứng đã nhuộm
    this._wings = null;
    this._wingImages = new Map();
  }

  // ---------- kiểu dáng ----------
  // req: { sex: "m" | "f", helm, armor, weapon, horse, mantle }; nhóm bỏ trống / 0 = không mang món đó (kiểu NONE).
  // Bộ phận không có hàng trong kho thì không vẽ (ghi vào notes).
  look(req) {
    const sex = req.sex === "f" ? "f" : "m", S = this.meta.sex[sex];
    const ids = { helm: req.helm || NONE.helm, armor: req.armor || NONE.armor, weapon: req.weapon || NONE.weapon, horse: req.horse || 0, mantle: req.mantle || 0 };
    if (LE_PHUC.has(ids.armor)) ids.mantle = 0; // lễ phục: không khoác áo choàng (anh 15/11)
    const parts = {}, notes = [];
    const add = (part, id) => {
      if (!id) return;
      if ((S.rows[part] || {})[id]) parts[part] = id;
      else if (((S.skipped || {})[part] || []).includes(id)) notes.push(`${part} #${id} (${S.names[part][id]}): client có hình nhưng không đóng gói — không món đồ nào (của client hay dữ liệu game) dùng kiểu này (đóng gói --all để có)`);
      // vai / tóc / vũ khí trái / hiệu ứng không có là bình thường (phần lớn kiểu dáng không có) -> không ghi chú
      else if ((S.names[part] || [])[id] && !/Fx$|^(shoulder|hair|lweapon)$/.test(part)) notes.push(`${part} #${id} (${S.names[part][id]}): client không có file nào`);
    };
    for (const [part, g] of Object.entries(GROUP_OF)) add(part, ids[g]);
    for (const [fx, v] of Object.entries(this.meta.fx)) add(fx, ids[GROUP_OF[v.of]]);
    // cưỡi ngựa khi có ít nhất 1 phần ngựa (nữ ngựa #18: client không có file phần giữa nhưng có phần trước / sau)
    const riding = !!(parts.horsef || parts.horsem || parts.horseb);
    const wing = Number.isInteger(req.wing) && req.wing > 0 && req.wing <= 51 ? req.wing : 0;
    const nativeWeapon = this.meta.nativeWeapons?.includes(ids.weapon);
    const weaponRow = nativeWeapon && (ids.weapon === 211 || ids.weapon === 212) && req.weaponSkin !== ids.weapon ? ids.weapon + 8 : ids.weapon;
    const vuHonBot = req.vuHonBot === true && nativeWeapon && !riding;
    const nativeYang = !req.armor && !req.helm && ids.weapon === 350 && !!this.meta.yangmenWear;
    const yangArmor = ids.weapon === 350 && (req.armor === 13 || req.armor === 34);
    const yangHead = yangArmor && !req.helm && !!this.meta.yangmenWear;
    return { sex, ids, parts, riding, notes, wing, weaponRow, vuHonBot, nativeYang, yangArmor, yangHead, key: `${sex}|${JSON.stringify(parts)}|wing:${wing}${nativeWeapon ? `|weaponRow:${weaponRow}` : ""}${vuHonBot ? "|vuHonBot" : ""}${nativeYang ? "|nativeYang" : ""}${yangArmor ? `|yangArmor:${req.armor}` : ""}${yangHead ? "|yangHead" : ""}` };
  }

  // ---------- động tác ----------
  logicalNames(sex = "m") { return this.meta.sex[sex].assoc.logical; }
  // Tên động tác thật (chỉ số trong meta.acts) cho 1 tên logic hoặc tên thật; -1 nếu vũ khí / trạng thái này không có động tác đó
  hasV4Weapon(look) {
    const weapon = look.ids?.weapon;
    if (this.meta.nativeWeapons?.includes(weapon) && look.parts.rweapon === weapon) return false;
    return (weapon === 211 || weapon === 212) && this.file(this.partFile(look, 'lweapon', 5))?.[0]?.includes('_lw_v4_');
  }

  actIndex(look, want) {
    const A = this.meta.sex[look.sex].assoc;
    let j = A.logical.indexOf(LOGICAL_ALIAS[want] || want);
    if (j >= 0) {
      const tbl = look.riding ? A.ride : A.walk;
      const weapon = look.ids.weapon;
      if (this.meta.nativeWeapons?.includes(weapon) && look.parts.rweapon === weapon) {
        const ai = tbl[weapon - 1]?.[j];
        if (ai === -1 || (ai >= 0 && this.partFile(look, 'body', ai))) return ai;
        const pose = A.logical[j];
        const pair = look.riding && (pose === 'FightRun' || pose === 'NormalRun')
          ? 'NormalStand1'
          : { FightStand: 'NormalStand1', Attack2: 'Attack1', FightWalk: 'FightRun', NormalWalk: 'NormalRun' }[pose];
        const paired = pair ? tbl[weapon - 1]?.[A.logical.indexOf(pair)] : -1;
        if (paired >= 0 && this.partFile(look, 'body', paired) &&
            this.partFile(look, 'lweapon', paired) && this.partFile(look, 'rweapon', paired)) return paired;
        const fallback = tbl[NONE.weapon - 1][j];
        if (fallback >= 0 && this.partFile(look, 'body', fallback)) return fallback;
        const idle = tbl[NONE.weapon - 1][A.logical.indexOf('FightStand')];
        return this.partFile(look, 'body', idle) ? idle : -1;
      }
      const special = !look.riding && (weapon === 211 || weapon === 212);
      const mapped = special && look.parts.rweapon === weapon;
      const v4 = this.hasV4Weapon(look);
      if (v4) {
        const name = A.logical[j];
        const target = name.endsWith('Walk') ? 'FightRun' : !look.riding && name.startsWith('NormalStand') ? 'FightStand' : name;
        const index = A.logical.indexOf(target);
        if (index >= 0) j = index;
      }
      const assoc = v4 ? 6 : mapped ? (weapon === 211 ? 166 : 164) : weapon;
      const row = tbl[assoc - 1] || tbl[0];
      if (special && !this.partFile(look, 'body', row[j])) {
        const name = A.logical[j];
        const k = A.logical.indexOf(name === 'NormalStand2' ? 'NormalStand1' : name.replace('Walk', 'Run'));
        if (mapped && k >= 0 && k !== j && this.partFile(look, 'body', row[k])) return row[k];
        return tbl[NONE.weapon - 1][k >= 0 ? k : j];
      }
      return row[j];
    }
    return this.meta.acts.indexOf(want);
  }
  actName(look, want) { const ai = this.actIndex(look, want); return ai >= 0 ? this.meta.acts[ai] : null; }

  // ---------- file ----------
  file(fi) { return fi ? this.meta.files[fi - 1] : null; }
  fileUrl(fi) {
    const path = this.file(fi)[0];
    return this.base + (path.endsWith(".png") ? path : this.meta.prefix + path + ".spr");
  }
  outfitAct(look, ai) {
    if (this.vuHonMap(look, ai)) return ai;
    if (!this.meta.nativeWeapons?.includes(look.ids?.weapon) || look.parts.rweapon !== look.ids.weapon) return ai;
    const act = ({0:7,1:7,17:24,18:24,25:24,26:24,49:47,51:48})[ai] ?? ai;
    const rows = this.meta.sex[look.sex].rows;
    return act === 24 && (!rows.body[look.parts.body]?.[24] || !rows.head[look.parts.head]?.[24]) ? 22 : act;
  }
  vuHonMap(look, ai) {
    return !look.riding && this.meta.nativeWeapons?.includes(look.ids?.weapon) &&
      look.parts.rweapon === look.ids.weapon && this.meta.vuHon?.[look.sex]?.[look.weaponRow]?.[ai];
  }
  _yangWear(S, hand) {
    this._yangLit ??= new WeakMap();
    const cached = this._yangLit.get(S);
    if (cached) return cached;
    const canvas = document.createElement('canvas');
    const w = canvas.width = S.canvas.width, h = canvas.height = S.canvas.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(S.canvas, 0, 0);
    const image = ctx.getImageData(0, 0, w, h), dst = image.data, src = dst.slice();
    const light = i => (src[i] + 2 * src[i + 1] + src[i + 2]) * src[i + 3] / 1020;
    const step = 4 * (w + 1);
    for (const r of S.rects) {
      if (!r?.w || !r.h) continue;
      for (let y = 0; y < r.h; y++) {
        const lift = hand ? 26 : y >= r.h * 0.75 ? 23 : 15;
        for (let x = 0; x < r.w; x++) {
          const i = 4 * ((r.y + y) * w + r.x + x);
          if (!src[i + 3]) continue;
          const ul = x && y ? light(i - step) : 0;
          const dr = x + 1 < r.w && y + 1 < r.h ? light(i + step) : 0;
          const l = (src[i] + 2 * src[i + 1] + src[i + 2]) / 1020;
          const gain = lift * (1 - l) ** 2 + (dr - ul) * 0.16;
          const warm = 32 * l * (1 - l);
          dst[i] = src[i] + gain + warm;
          dst[i + 1] = src[i + 1] + gain + warm * 0.4;
          dst[i + 2] = src[i + 2] + gain - warm * 0.3;
        }
      }
    }
    ctx.putImageData(image, 0, 0);
    this._yangLit.set(S, canvas);
    return canvas;
  }
  partFile(look, part, ai) {
    if ((look.nativeYang || (look.yangHead && part === 'head')) && ai >= 75 && ai <= 84) {
      const code = { body: 'bd', head: 'hd', lhand: 'lh', rhand: 'rh' }[part];
      if (code) {
        const act = ['st10', 'st11', 'wk07', 'rn08', 'ij07', 'de07', 'at12', 'at13', 'mg08', 'ha03'][ai - 75];
        this._yangFiles ??= new Map(this.meta.files.map((F, i) => [F[0], i + 1]));
        return this._yangFiles.get(`wear/yangmen/${look.sex === 'f' ? 'fm' : 'ma'}_${code}_120_${act}.png`) || 0;
      }
    }
    const map = this.vuHonMap(look, ai);
    if (map) {
      if (look.vuHonBot) return map[part] || 0;
      if (["body", "head", "lhand", "rhand"].includes(part))
        return this.meta.vuHonWear?.[look.sex]?.[part]?.[look.parts[part]]?.[ai] ?? (map[part] || 0);
      return map[part] || 0;
    }
    const id = look.parts[part];
    if (!id) return 0;
    if (ai === 76 && look.sex === 'm' && !look.riding && !look.nativeYang &&
        look.ids?.weapon === 350 && look.ids.armor === 10 && [7, 13, 19].includes(look.ids.helm) &&
        ['body', 'head', 'hair', 'lhand', 'rhand'].includes(part)) {
      const original = this.meta.sex.m.rows[part]?.[id]?.[3];
      if (!this.file(original)) return 0;
      this._v8Ids ??= new Map();
      if (!this._v8Ids.has(original)) {
        const arm = part === 'lhand' || part === 'rhand';
        const native = arm ? this.meta.files.findIndex(([path]) =>
          path === `wear/yangmen/ma_${part[0]}h_120_st11.png`) + 1 : 0;
        if (arm && !native) return 0;
        const fi = this.meta.files.push([...this.file(original)]);
        this._v8Ids.set(original, fi);
        this._v8Sources ??= new Map();
        this._v8Sources.set(fi, { original, native, part });
      }
      return this._v8Ids.get(original);
    }
    const weapon = part === "lweapon" || part === "rweapon";
    const row = weapon ? (look.weaponRow ?? id) : id;
    return this.meta.sex[look.sex].rows[part]?.[row]?.[weapon ? ai : this.outfitAct(look, ai)] || 0;
  }
  shadowFile(look, ai) { return this.meta.sex[look.sex].shadow[ai] || 0; }
  // Bộ phận chuẩn quyết định số khung của động tác: thân, không có thì ngựa giữa, không có nữa thì bộ phận đầu tiên có file
  mainPart(look, ai) {
    for (const p of ["body", "horsem", ...Object.keys(this.meta.parts)]) if (this.partFile(look, p, ai)) return p;
    return null;
  }
  // Mọi file cần để vẽ 1 động tác
  filesFor(look, ai) {
    const out = new Set();
    for (const part of Object.keys(look.parts)) { const fi = this.partFile(look, part, ai); if (fi) out.add(fi); }
    const sh = this.shadowFile(look, ai); if (sh) out.add(sh);
    return [...out];
  }

  // ---------- tải ----------
  _wingManifest() {
    if (!this._wings) this._wings = fetch(this.base + "wing/manifest.json?v=mu-wing06-split-3", { cache: "no-cache" }).then((r) => r.ok ? r.json() : null).catch(() => null);
    return this._wings;
  }
  _wingImage(id) {
    id = WING_EFFECTS[id]?.[0] ?? id;
    const key = String(id).padStart(2, "0");
    if (!this._wingImages.has(key)) {
      const record = { loaded: null };
      this._wingImages.set(key, record);
      record.ready = this._wingManifest().then((m) => {
        const entry = m && m[key];
        if (!entry || !Number.isInteger(entry.frames) || entry.frames < 1 || !Array.isArray(entry.timesMs) || entry.timesMs.length !== entry.frames) return;
        const img = new Image();
        img.src = this.base + `wing/wing-${key}.png` + (typeof entry.revision === "string" && /^[0-9a-f]{12}$/.test(entry.revision) ? `?v=${entry.revision}` : "");
        return img.decode().then(() => {
          if (img.naturalWidth !== entry.frames * 160 || img.naturalHeight !== 1120) return;
          const loaded = record.loaded = { canvas: img, entry };
          const layerConfig = key === "04" && entry.revision === "ea40d787c99b" ? { revisions: ["433092218795", "258391956288"] } : key === "05" && entry.revision === "3833dd0be1e3" ? { revisions: ["afd70d8b92f5", "d23ede34e515"] } : key === "06" && entry.revision === "5c2aba577584" ? { revisions: ["21279cdaaefd", "e88408fa9b19"] } : key === "06" && entry.revision === "d3687df1c264" ? { revisions: ["ee21ea8492ca", "7cd468e23a92"] } : key === "06" && entry.revision === "2532e3da8b05" ? { revisions: ["131364991b37", "45626471d13f"] } : key === "08" && entry.anchor === "bone_0_Bone01" ? { revisions: ["5acc40cb6a34", "2369299702ee"] } : key === "10" && entry.revision === "26e51ed61d9d" && Array.isArray(entry.layerRevisions) && entry.layerRevisions.length === 2 && entry.layerRevisions.every((rev) => typeof rev === "string" && /^[0-9a-f]{12}$/.test(rev)) ? { revisions: entry.layerRevisions } : null;
          if (!layerConfig || entry.frames !== (key === "06" ? 8 : 9)) return;
          return Promise.all(layerConfig.revisions.map(async (rev, i) => {
            const layer = new Image();
            layer.src = this.base + `wing/wing-${key}-${i ? "right" : "left"}.png?v=${rev}`;
            await layer.decode();
            return layer.naturalWidth === entry.frames * 160 && layer.naturalHeight === 1120 ? { canvas: layer } : null;
          })).then((layers) => {
            if (!layers.every(Boolean)) return;
            loaded.layers = layers;
          });
        });
      }).catch(() => {});
    }
    return this._wingImages.get(key);
  }
  _paintWingEffect(ctx, source, frame, dir, x, y, scale, effect, ms) {
    if (typeof OffscreenCanvas === "undefined") return;
    const canvas = this._wingEffectCanvas ??= new OffscreenCanvas(160, 140);
    const c = canvas.getContext("2d");
    if (!c?.createLinearGradient) return;
    const [, color, kind] = effect;
    // Mask both sweep and highlights to this anatomical layer, including split-wing poses.
    c.globalCompositeOperation = "source-over";
    c.clearRect(0, 0, 160, 140);
    c.drawImage(source, frame * 160, dir * 140, 160, 140, 0, 0, 160, 140);
    c.globalCompositeOperation = "source-in";
    c.fillStyle = color;
    c.globalAlpha = 0.12 + 0.20 * (1 + Math.sin(ms * .008)) / 2;
    c.fillRect(0, 0, 160, 140);
    c.globalAlpha = 1;
    // Make a separate moving highlight, then mask it with the same source cell.
    const spark = this._wingSparkCanvas ??= new OffscreenCanvas(160, 140);
    const g = spark.getContext("2d");
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, 160, 140);
    const center = (ms / 9 % 220 + 220) % 220 - 30;
    const stripe = g.createLinearGradient(center - 15, 0, center + 15, 40);
    stripe.addColorStop(0, "transparent"); stripe.addColorStop(.5, kind === "storm" ? "#ffbd65" : "#ffffff"); stripe.addColorStop(1, "transparent");
    g.fillStyle = stripe; g.globalAlpha = kind === "chrome" ? .55 : .25; g.fillRect(0, 0, 160, 140);
    for (let i = 0; i < (kind === "storm" ? 20 : 12); i++) {
      const sx = 24 + (i * 53 % 112), sy = 12 + (i * 37 % 112);
      const a = Math.max(0, Math.sin(ms * .006 + i * 2.4)) ** 4;
      g.globalAlpha = a * .9;
      g.fillStyle = kind === "storm" && i % 3 === 0 ? "#a6caff" : color;
      g.fillRect(sx - 2, sy, 5, 1); g.fillRect(sx, sy - 2, 1, 5);
      g.fillStyle = "white"; g.fillRect(sx, sy, 1, 1);
    }
    // Short blue lightning accents on the storm variant, clipped to the wing.
    if (kind === "storm") {
      g.globalAlpha = Math.max(0, Math.sin(ms * .009)) ** 3 * .85;
      g.strokeStyle = "#a5c8ff"; g.lineWidth = 1;
      for (const side of [-1, 1]) { g.beginPath(); g.moveTo(80, 61); g.lineTo(80 + side * 12, 49); g.lineTo(80 + side * 7, 43); g.lineTo(80 + side * 34, 29); g.stroke(); }
    }
    g.globalAlpha = 1; g.globalCompositeOperation = "destination-in";
    g.drawImage(source, frame * 160, dir * 140, 160, 140, 0, 0, 160, 140);
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    ctx.drawImage(canvas, x, y, 160 * scale, 140 * scale);
    ctx.drawImage(spark, x, y, 160 * scale, 140 * scale);
    ctx.restore();
  }
  _wingFrame(entry, clockMs) {
    const n = entry.frames, times = entry.timesMs;
    if (n === 1) return 0;
    const last = times[n - 1], duration = Math.max(entry.durationMs || 0, last + Math.max(1, last - times[n - 2]));
    const ms = ((clockMs / 4) % duration + duration) % duration;
    for (let i = n - 1; i >= 0; i--) if (ms >= times[i]) return i;
    return 0;
  }
  async _v8Sheet({ original, native, part }) {
    const source = await this._sheet(original);
    const target = native && await this._sheet(native);
    if (!source || (native && (!target || target.rects.length !== source.rects.length)))
      throw new Error(`Missing V8 frames: ${part}`);
    const motion = [0, -1, -2, 0, 1, 2, 2, 2];
    const round = x => {
      const n = Math.floor(x);
      return x - n === 0.5 && n % 2 === 0 ? n : Math.round(x);
    };
    const clamp = (x, bound) => Math.max(-bound, Math.min(bound, round(x)));
    const offsets = [];
    const rects = source.rects.map((r, i) => {
      let tx = motion[Math.floor(i / 15)];
      if (!native) return { ...r, ox: r.ox + tx };
      const goal = target.rects[i];
      const x = goal.ox + goal.w / 2 - (r.ox + r.w / 2);
      const y = goal.oy + goal.h - (r.oy + r.h);
      tx += clamp((x - tx) * 0.8, part === 'rhand' ? 3 : 2);
      const ty = clamp(y * 0.45, 2);
      const dx = clamp(x - tx, Math.min(12, Math.floor(r.h / 2)));
      const dy = clamp(y - ty, Math.min(6, Math.floor(r.h / 4)));
      offsets.push(dx);
      return { ...r, ox: r.ox + tx + Math.min(0, dx), oy: r.oy + ty, w: r.w + Math.abs(dx), h: r.h + dy };
    });
    if (!native && part !== 'body') return { canvas: source.canvas, rects };
    const quivers = [
      [-4, -4, 11, 12], [3, -5, 10, 15], [7, -5, 5, 15], [9, -4, -6, 15],
      [7, -2, -9, 13], [-2, 0, -10, 13], [-7, -3, -5, 14], [-9, -4, 6, 12],
    ];
    // Include both tips above the shoulder and the full tube even on narrow frames.
    const pad = 15;
    if (!native) for (const out of rects) {
      out.ox -= pad;
      out.oy -= pad;
      out.w += 2 * pad;
      out.h += 2 * pad;
    }
    const width = Math.max(...rects.map(r => r.w));
    const height = Math.max(...rects.map(r => r.h));
    const canvas = document.createElement('canvas');
    canvas.width = 15 * width;
    canvas.height = 8 * height;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    rects.forEach((out, i) => {
      const r = source.rects[i];
      out.x = i % 15 * width;
      out.y = Math.floor(i / 15) * height;
      if (!native) {
        out.torso = { ...r, ox: out.ox + pad, x: out.x + pad, y: out.y + pad };
        const dir = Math.floor(i / 15);
        const [ax, ay, bx, by] = quivers[dir];
        const x = out.x + pad, y = out.y + pad;
        const body = () => ctx.drawImage(source.canvas, r.x, r.y, r.w, r.h, x, y, r.w, r.h);
        const overlay = dir >= 2 && dir <= 4;
        if (overlay) body();
        // Project pixel centers onto tube axis and across its leather bands.
        const length = Math.hypot(bx - ax, by - ay);
        const ux = (bx - ax) / length, uy = (by - ay) / length;
        const left = x + Math.floor(r.w / 2) + ax, top = y + ay;
        for (let j = -5; j <= by - ay + 2; j++) {
          for (let k = Math.min(-5, bx - ax - 2); k <= Math.max(5, bx - ax + 2); k++) {
            const along = Math.round(k * ux + j * uy);
            const across = Math.round(k * uy - j * ux);
            if (along < -4 || along > Math.round(length) || Math.abs(across) > 2) continue;
            if (along < 0) {
              if (Math.abs(across) !== 1) continue;
              ctx.fillStyle = along <= -3 ? '#eff6ff' : '#a4b4c0';
            } else if (along === 0) {
              ctx.fillStyle = across < 0 ? '#e0bb72' : '#a77a39';
            } else {
              ctx.fillStyle = Math.abs(across) === 2 || along === Math.round(length) ? '#13151a'
                : across === -1 ? '#555963' : '#292b32';
            }
            ctx.fillRect(left + k, top + j, 1, 1);
          }
        }
        if (!overlay) body();
        return;
      }
      const dx = offsets[i];
      const dy = out.h - r.h;
      const shifts = Array.from({ length: r.h }, (_, y) => {
        const t = y / Math.max(1, r.h - 1);
        return t * t * (3 - 2 * t);
      });
      const positions = shifts.map((t, y) => y + dy * t);
      let src = 0;
      for (let y = 0; y < out.h; y++) {
        while (src + 1 < r.h && 2 * y >= positions[src] + positions[src + 1]) src++;
        ctx.drawImage(source.canvas, r.x, r.y + src, r.w, 1,
          out.x + round(dx * shifts[src]) - Math.min(0, dx), out.y + y, r.w, 1);
      }
    });
    return { canvas, rects };
  }
  _sheet(fi) {
    const c = this._load.get(fi);
    if (c && (!c.failed || performance.now() - c.failed < RETRY_MS)) return c.p;
    const e = { p: null, failed: 0 };
    const F = this.file(fi), url = this.fileUrl(fi);
    e.p = (async () => {
      const virtual = this._v8Sources?.get(fi);
      if (virtual) return this._v8Sheet(virtual);
      if (!F[0].endsWith(".png")) return buildAtlas(decodeSpr(await layTep(url)), F[3]);
      const wear = F[0].startsWith("wear/");
      if (!wear) this._daoManifest ??= fetch(this.base + "daothuan/manifest.json")
        .then((res) => {
          if (!res.ok) throw new Error(`daothuan manifest: ${res.status}`);
          return res.json();
        })
        .then((data) => new Map(Object.values(data).map(({ png, rects }) => ["daothuan/" + png, rects])))
        .catch((err) => { this._daoManifest = null; throw err; });
      const image = new Image();
      image.src = url;
      const frames = wear ? fetch(url.slice(0, -4) + '.json').then((res) => {
        if (!res.ok) throw new Error(`wear frames: ${F[0]}: ${res.status}`);
        return res.json();
      }) : this._daoManifest.then((manifest) => manifest.get(F[0]));
      const [rects] = await Promise.all([frames, image.decode()]);
      if (!Array.isArray(rects) || rects.length !== F[1]) throw new Error(`Invalid frames: ${F[0]}`);
      return { canvas: image, rects };
    })()
      .then((s) => { this._sheets.set(fi, s); return s; })
      .catch(() => { e.failed = performance.now(); return null; });
    this._load.set(fi, e);
    return e.p;
  }
  async ensure(look, want) {
    const ai = this.actIndex(look, want);
    if (ai < 0) return false;
    const [r] = await Promise.all([Promise.all(this.filesFor(look, ai).map((fi) => this._sheet(fi))), look.wing && this._wingImage(look.wing).ready]);
    return r.every(Boolean);
  }

  // ---------- khung + thứ tự ----------
  // Số khung mỗi hướng của động tác (theo bộ phận chuẩn)
  frameCount(look, want) { const ai = this.actIndex(look, want), p = ai >= 0 && this.mainPart(look, ai); return p ? this.file(this.partFile(look, p, ai))[3] : 0; }
  loops(name) { return LOOP.test(name); }
  // Khung k (0..n-1) tại thời điểm t giây. ms = ms mỗi khung (mặc định 1 vòng engine); duration (giây / lượt) thì chia đều.
  frameAt(n, name, t, ms, duration) {
    if (!n) return 0;
    const step = duration > 0 ? (duration * 1000) / n : Math.max(ms || TICK_MS, 1);
    const j = Math.floor(((t || 0) * 1000) / step);
    return this.loops(name) ? ((j % n) + n) % n : Math.max(0, Math.min(j, n - 1));
  }
  // Hàng (hướng trong file) cho hướng 0..7
  row(F, dir) { const ud = F[2]; return ud >= 8 ? dir * (ud / 8) : Math.floor((dir * ud) / 8); }
  // Khung của 1 file khi bộ phận chuẩn ở khung k / n. Cùng số khung -> k. File 1 hướng / hiệu ứng có số khung khác -> vòng riêng.
  // Còn lại (vài file khác số khung thân, xem README) -> chia tỉ lệ.
  partFrame(F, dir, k, n, t, own) {
    const per = F[3];
    let kk;
    if (per === n) kk = k;
    else if (own) kk = t == null ? k % per : Math.floor((t * 1000) / TICK_MS) % per;
    else kk = Math.min(per - 1, Math.floor((k * per) / n));
    return this.row(F, dir) * per + kk;
  }
  // Thứ tự vẽ (mã bộ phận) cho động tác ai, hướng dir, khung trên cả file thân g
  order(sex, ai, dir, g) {
    const O = this.meta.sex[sex].order, a = O.act[ai];
    return (a && a.line && a.line[g]) || (a && a.dir && a.dir[dir]) || O.def[dir];
  }
  // Màu nhuộm hiệu ứng (cột ChangeColor, 0xRRGGBB) hoặc null (vẽ nguyên màu)
  fxColor(look, fx) { const c = ((this.meta.sex[look.sex].fxColor || {})[fx] || {})[look.parts[fx]]; return c == null ? null : c; }
  // Bản nhuộm màu của tấm hiệu ứng: màu điểm × màu nhuộm / 255 (giữ alpha). Nhớ đệm theo file + màu.
  _tinted(fi, S, color) {
    const key = fi + "|" + color;
    let c = this._tint.get(key);
    if (c) return c;
    const W = S.canvas.width, H = S.canvas.height;
    c = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(W, H) : Object.assign(document.createElement("canvas"), { width: W, height: H });
    const g = c.getContext("2d");
    g.drawImage(S.canvas, 0, 0);
    g.globalCompositeOperation = "multiply";
    g.fillStyle = "#" + color.toString(16).padStart(6, "0");
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "destination-in";
    g.drawImage(S.canvas, 0, 0);
    this._tint.set(key, c);
    return c;
  }
  // Thứ tự trên lấy từ đâu: "line" | "dir" | "default"
  orderSource(sex, ai, dir, g) {
    const a = this.meta.sex[sex].order.act[ai];
    return a && a.line && a.line[g] ? "line" : a && a.dir && a.dir[dir] ? "dir" : "default";
  }

  // ---------- vẽ ----------
  // opt: { act, dir 0..7, t (giây) | frame, ms, duration, x, y (điểm chân), scale, alpha, shadow (mặc định true),
  //        orderFn(sex, ai, dir, g, k) -> [mã] (chỉ để trang xem so cách đọc khác; game không dùng) }
  // Trả về { act, frame, n, top, missing } hoặc null nếu chưa tải xong bộ phận chuẩn.
  _bowPixels(src) {
    const pixels = src.getImageData(0, 0, 320, 320).data;
    let left = 320, right = -1, top = 320, bottom = -1;
    for (let p = 3; p < pixels.length; p += 4) if (pixels[p]) {
      const x = (p >> 2) % 320, y = (p / 1280) | 0;
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = y;
    }
    if (right < 0) return null;
    left--; top--;
    const w = right - left + 2, h = bottom - top + 2;
    const canvas = document.createElement('canvas');
    canvas.width = w * 3; canvas.height = h * 3;
    const out = canvas.getContext('2d'), image = out.createImageData(w * 3, h * 3);
    const dst = image.data, stride = w + 4;
    const a = new Uint8Array(stride * (h + 4));
    const lum = new Float32Array(a.length);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const p = ((top + y) * 320 + left + x) * 4, q = (y + 2) * stride + x + 2;
      a[q] = pixels[p + 3];
      lum[q] = .299 * pixels[p] + .587 * pixels[p + 1] + .114 * pixels[p + 2];
    }
    // Gaussian coverage only, sigma 1.45 at 3x. Group repeated samples by native pixel.
    const weights = this._bowWeights ??= [-1, 0, 1].map(i => {
      const row = [0, 0, 0, 0, 0];
      let sum = 0;
      for (let j = -4; j <= 4; j++) {
        const weight = Math.exp(-.5 * (j / 1.45) ** 2);
        row[2 + Math.round((i + j) / 3)] += weight;
        sum += weight;
      }
      return row.map(v => v / sum);
    });
    const pitch = w * 3, tmp = new Float32Array(pitch * (h + 4));
    for (let y = 0; y < h + 4; y++) for (let x = 0; x < pitch; x++) {
      const q = y * stride + Math.floor(x / 3), f = weights[x % 3];
      tmp[y * pitch + x] = f[0]*a[q] + f[1]*a[q+1] + f[2]*a[q+2] + f[3]*a[q+3] + f[4]*a[q+4];
    }
    const coverage = (p, f) => f[0]*tmp[p] + f[1]*tmp[p+pitch] + f[2]*tmp[p+2*pitch] + f[3]*tmp[p+3*pitch] + f[4]*tmp[p+4*pitch];
    const neighbors = [-1, 1, -stride, stride, -stride-1, -stride+1, stride-1, stride+1];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const q = (y + 2) * stride + x + 2, alpha = a[q];
      const base = y * pitch + 3 * x + 1;
      const protect = (alpha && ((!a[q-1] && !a[q+1]) || (!a[q-stride] && !a[q+stride]))) || coverage(base, weights[1]) < 185;
      const shade = d => a[q+d] === 255 ? lum[q+d] : lum[q];
      const gx = shade(1) - shade(-1), gy = shade(stride) - shade(-stride);
      const scale = Math.max(10, (Math.abs(gx) + Math.abs(gy)) / 14);
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const d = ((3*y + 1 + j) * pitch + 3*x + 1 + i) * 4;
        let opacity = alpha, color = q;
        if (i || j) {
          const v = j * stride;
          const bilinear = (4*alpha + 2*a[q+i] + 2*a[q+v] + a[q+i+v]) / 9;
          const soft = .75 * alpha + .25 * bilinear;
          const t = Math.max(0, Math.min(1, (coverage(base+i, weights[j+1]) / 255 - .35) / .38));
          opacity = Math.max(.72 * soft, 255 * t*t*(3-2*t));
          if (protect) opacity = .85 * soft + .15 * opacity;
          if (!alpha && opacity >= .5) {
            let best = Infinity;
            for (const delta of neighbors) if (a[q+delta]) {
              const dy = Math.round(delta / stride), dx = delta - dy * stride;
              const dist = (3*dx-i)**2 + (3*dy-j)**2;
              if (dist < best) { best = dist; color = q + delta; }
            }
          }
        }
        if (opacity < .5 || !a[color]) continue;
        const p = ((top + Math.floor(color / stride) - 2) * 320 + left + color % stride - 2) * 4;
        const light = alpha === 255 ? Math.max(-7, Math.min(7, Math.round((gx*i + gy*j) / scale))) : 0;
        for (let c = 0; c < 3; c++) dst[d+c] = pixels[p+c] + light;
        dst[d+3] = opacity;
      }
    }
    out.putImageData(image, 0, 0);
    return { canvas, left, top, w, h };
  }

  _drawBow(ctx, look, opt, ai, dir, k, sc) {
    const cache = this._bowFrames ??= new Map();
    const stable = look.key != null && !look.wing && !opt.loc && !opt.orderFn && !look.custom && !opt.custom;
    const key = stable && JSON.stringify([look.key, ai, dir, k, opt.frame != null]);
    let entry = stable && cache.get(key);
    if (!entry || entry.sheets.some(([fi, sheet]) => this._sheets.get(fi) !== sheet)) {
      if (!this._bowSurface) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 320;
        this._bowSurface = canvas.getContext('2d', { willReadFrequently: true });
      }
      const src = this._bowSurface, pass = { sheets: [], stable };
      src.clearRect(0, 0, 320, 320);
      const result = this.draw(src, look, { ...opt, x: 160, y: 192, scale: 1, alpha: 1, shadow: false, _bowPass: pass });
      const sprite = this._bowPixels(src);
      entry = { result, sprite, sheets: pass.sheets };
      if (pass.stable && result && !result.missing.length && sprite) {
        if (cache.size >= 64) cache.delete(cache.keys().next().value);
        cache.set(key, entry);
      }
    }
    const { sprite, result } = entry;
    if (sprite) ctx.drawImage(sprite.canvas, Math.round(opt.x + (sprite.left - 160) * sc), Math.round(opt.y + (sprite.top - 192) * sc), sprite.w * sc, sprite.h * sc);
    return result && { ...result, missing: result.missing.slice(), top: result.top * sc };
  }

  draw(ctx, look, opt) {
    const originalLook = look;
    const effect = WING_EFFECTS[look.wing];
    if (effect) look = { ...look, wing: effect[0] };
    const ai = this.actIndex(look, opt.act);
    if (ai < 0) return null;
    const name = this.meta.acts[ai], main = this.mainPart(look, ai);
    if (!main) return null;
    const MF = this.file(this.partFile(look, main, ai)), n = MF[3];
    const dir = (((opt.dir | 0) % 8) + 8) % 8, sc = opt.scale || 1;
    const k = opt.frame != null ? Math.max(0, Math.min(n - 1, opt.frame | 0)) : this.frameAt(n, name, opt.t, opt.ms, opt.duration);
    const bow = !opt._bowPass && !opt.silhouette && this.meta.yangmenWear && ai >= 75 && ai <= 84 &&
      this.file(this.partFile(look, 'body', ai))?.[0]?.startsWith('wear/ymbow/');
    const g = this.row(MF, dir) * n + k;
    const tOwn = opt.frame != null ? null : opt.t || 0;
    const pa = ctx.globalAlpha, ps = ctx.imageSmoothingEnabled;
    ctx.globalAlpha = opt.alpha == null ? 1 : opt.alpha;
    if (ctx.canvas?.style) ctx.canvas.style.imageRendering = "pixelated";
    ctx.imageSmoothingEnabled = false;
    let top = 0, pending = false, drewMain = false;
    const missing = [];
    // fx = null (bộ phận thường) | { color } (hiệu ứng: nhuộm màu nếu có rồi vẽ cộng sáng)
    const v4 = this.hasV4Weapon(look);
    const vuHon = this.vuHonMap(look, ai);
    const smoothVuHon = (look.ids?.weapon === 211 || look.ids?.weapon === 212) && !look.vuHonBot && vuHon;
    const yang = look.ids?.weapon === 350 && ai >= 75 && ai <= 84;
    const heightScale = smoothVuHon && look.sex === 'm' && !look.riding && (dir === 3 || dir === 4) && /^(?:NormalStand[12]|FightStand|NormalWalk|FightWalk)$/.test(opt.act) ? 1.08 : 1;
    const wid = look.parts.rweapon, offsets = vuHon ? undefined : this.meta.grips?.[look.sex]?.[look.weaponRow ?? wid]?.[ai];
    const per = offsets?.length / 32, gripIndex = offsets ? 4 * (dir * per + Math.floor(k * per / n)) : 0;
    const blit = (fi, own, fx, stretch = 1, side = -1) => {
      const F = this.file(fi), S = this._sheets.get(fi);
      if (opt._bowPass) {
        if (!S || (own && tOwn != null)) opt._bowPass.stable = false;
        else opt._bowPass.sheets.push([fi, S]);
      }
      if (!S) { pending = true; this._sheet(fi); return false; }
      const r = S.rects[this.partFrame(F, dir, k, n, tOwn, own)];
      if (!r) return false;
      const ax = F.length > 4 ? F[4] : this.meta.anchor[0], ay = F.length > 4 ? F[5] : this.meta.anchor[1];
      if (r.w && r.h) {
        // opt.loc: tô màu choáng / chậm / độc cả người (bản giữ sẵn — spr.js anhLoc; bộ phận hiệu ứng cộng sáng giữ nguyên)
        let src = fx && fx.color != null ? this._tinted(fi, S, fx.color) : opt.loc && !fx ? anhLoc(S, opt.loc) : S.canvas;
        const scale = F[6] === 0.75 ? sc * 0.75 : sc;
        if (opt.silhouette && side >= 0) return r;
        if (yang && look.yangArmor && !fx && F[0].startsWith('wear/ymbow/')) {
          const body = fi === this.partFile(look, 'body', ai);
          if (body || fi === this.partFile(look, 'lhand', ai) || fi === this.partFile(look, 'rhand', ai)) {
            if (!opt.loc && !opt.silhouette) src = this._yangWear(S, !body);
            const ref = (ai === 75 || ai === 76) && S.rects[this.partFrame(F, dir, 0, n, null, own)];
            if (ref?.w && ref.h) {
              const x = Math.round(opt.x + ((body ? ref : r).ox - ax) * scale);
              const y = Math.round(opt.y + ((body ? ref : r).oy - ay) * scale);
              const shift = body ? Math.max(-2, Math.min(2, r.oy - ref.oy)) : 0;
              const waist = Math.floor(ref.h * 0.42);
              const strip = (top, h, offset = 0, height = h) => ctx.drawImage(src, ref.x, ref.y + top, ref.w, h, x, y + (top + offset) * scale, ref.w * scale, height * scale);
              ctx.save();
              ctx.imageSmoothingEnabled = false;
              if (shift && waist > 4) {
                strip(0, waist - 4, shift);
                strip(waist - 4, 4, shift, 4 - shift);
                strip(waist, ref.h - waist);
              } else strip(0, ref.h);
              ctx.restore();
              return r;
            }
          }
        }
        const wear = smoothVuHon && F[0].startsWith('wear/');
        if (fx || smoothVuHon) ctx.save();
        if (fx) ctx.globalCompositeOperation = "lighter";
        if (smoothVuHon) ctx.imageSmoothingEnabled = true;
        if (wear && !opt.loc && !opt.silhouette) ctx.filter = 'brightness(1.12)';
        const dy = wear && F[0].startsWith(`wear/${look.sex}_head_`) ? 2 * sc : 0;
        ctx.drawImage(src, r.x, r.y, r.w, r.h, Math.round(opt.x + (r.ox - ax) * scale + (side >= 0 && offsets ? offsets[gripIndex + side] * sc : 0)), Math.round(opt.y + ((r.oy - ay) * scale + dy + (side >= 0 && offsets ? offsets[gripIndex + side + 1] * sc : 0)) * heightScale), r.w * scale, r.h * scale * stretch * heightScale);
        if (fx || smoothVuHon) ctx.restore();
      }
      return r.torso ?? r;
    };
    if (opt.shadow !== false) {
      const sh = this.shadowFile(look, ai);
      if (sh) blit(sh, false);
      else if (smoothVuHon || yang) {
        if (!this._vuHonShadow) {
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = 192;
          this._vuHonShadow = canvas.getContext('2d');
        }
        const scratch = this._vuHonShadow;
        scratch.clearRect(0, 0, 192, 192);
        scratch.save();
        this.draw(scratch, { ...look, wing: 0 }, { ...opt, silhouette: true, shadow: false, shadowOnly: false, alpha: 1, x: 96, y: 96, scale: 1 });
        scratch.globalCompositeOperation = 'source-in';
        scratch.fillStyle = '#000';
        scratch.fillRect(0, 0, 192, 192);
        scratch.restore();
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.transform(sc * .94, 0, -.46 * sc, .28 * sc, opt.x - sc, opt.y - 2 * sc);
        ctx.globalAlpha *= .34;
        ctx.drawImage(scratch.canvas, -96, -96);
        ctx.restore();
      }
    }
    if (opt.shadowOnly) { ctx.globalAlpha = pa; ctx.imageSmoothingEnabled = ps; return null; }
    if (bow) {
      try {
        if (pending) this.ensure(originalLook, opt.act);
        return this._drawBow(ctx, originalLook, opt, ai, dir, k, sc);
      } finally {
        ctx.globalAlpha = pa;
        ctx.imageSmoothingEnabled = ps;
      }
    }
    const wing = look.wing && this._wingImage(look.wing).loaded, rear = dir >= 3 && dir <= 5;
    const rearDiagonal = rear && (dir === 3 || dir === 5) && look.wing === 6;
    const rearOnTop = rear && !rearDiagonal && (look.wing < 50 || (dir === 4 && (look.wing === 50 || look.wing === 51)));
    const bodyFile = wing && this.partFile(look, "body", ai);
    const split10 = look.wing === 10 && (dir === 1 || dir === 2 || dir === 6 || dir === 7) && wing?.layers;
    const split = (look.wing === 4 || look.wing === 5 || (look.wing === 8 && dir === 6)) && wing?.layers;
    const split06 = look.wing === 6 && wing?.layers;
    const new06 = look.wing === 6 && wing?.entry.revision === "2532e3da8b05";
    const front06 = new06 && (dir === 1 || dir === 7);
    const drawWing = (() => {
      const S = bodyFile && this._sheets.get(bodyFile);
      if (!S) return;
      const F = this.file(bodyFile), cell = S.rects[this.partFrame(F, dir, k, n, tOwn, F[2] === 1 && F[3] !== n)];
      const r = cell?.torso ?? cell;
      if (!r?.w || !r.h) return;
      if (split06) {
        const frame = this._wingFrame(wing.entry, opt.wingMs ?? performance.now());
        const ax = F.length > 4 ? F[4] : this.meta.anchor[0], ay = F.length > 5 ? F[5] : this.meta.anchor[1];
        const row = Math.max(0, Math.min(r.h - 1, Math.round(r.h * 0.15)));
        const angled = dir === 2 || dir === 3 || dir === 5 || dir === 6;
        const cache = angled ? (this._wing06Cores ??= new WeakMap()) : (this._wing06Shoulders ??= new WeakMap());
        let span = cache.get(r);
        if (!span) {
          span = [r.w / 2, r.w / 2];
          try {
            if (typeof OffscreenCanvas !== "undefined") {
              const sample = this._wingShoulderSample ??= new OffscreenCanvas(1, 1);
              sample.width = r.w; sample.height = 1;
              const scan = sample.getContext("2d", { willReadFrequently: true });
              const readRow = y0 => {
                scan.clearRect(0, 0, r.w, 1);
                scan.drawImage(S.canvas, r.x, r.y + y0, r.w, 1, 0, 0, r.w, 1);
                return scan.getImageData(0, 0, r.w, 1).data;
              };
              let collar = r.w / 2, top = -1;
              for (let y0 = 0; y0 < Math.min(r.h, 8); y0++) {
                const pixels = readRow(y0), xs = [];
                for (let x0 = 0; x0 < r.w; x0++) if (pixels[x0 * 4 + 3] >= 128) xs.push(x0);
                if (xs.length) { collar = (xs[0] + xs[xs.length - 1]) / 2; top = y0; break; }
              }
              const longest = opaque => {
                let best, bestWidth = 0, bestDistance = Infinity;
                for (let lo = 0; lo < r.w; lo++) {
                  if (!opaque(lo)) continue;
                  let hi = lo;
                  while (hi + 1 < r.w && opaque(hi + 1)) hi++;
                  const width = hi - lo + 1, distance = Math.abs((lo + hi) / 2 - collar);
                  if (width > bestWidth || (width === bestWidth && distance < bestDistance)) {
                    bestWidth = width; bestDistance = distance; best = [lo, hi];
                  }
                  lo = hi;
                }
                return best;
              };
              let core;
              if (angled) {
                const height = Math.min(r.h, Math.max(6, Math.min(10, Math.round(r.h * 0.16))));
                const start = Math.max(0, Math.min(r.h - height, row - Math.floor(height / 2)));
                const counts = new Uint8Array(r.w), min = Math.ceil(height * 2 / 3);
                for (let y0 = start; y0 < start + height; y0++) {
                  const pixels = readRow(y0);
                  for (let x0 = 0; x0 < r.w; x0++) if (pixels[x0 * 4 + 3] >= 128) counts[x0]++;
                }
                core = longest(i => counts[i] >= min);
              }
              if (!core && top >= 0) {
                const pixels = readRow(row);
                core = longest(i => pixels[i * 4 + 3] >= 128);
              }
              if (core) span = core;
            }
          } catch {}
          cache.set(r, span);
        }
        const originX = Math.round(opt.x + (r.ox - ax) * sc), originY = Math.round(opt.y + (r.oy - ay) * sc);
        const [hx, hy] = front06 ? WING06_FRONT_HINGES[dir] : new06 || wing.entry.revision === "d3687df1c264" ? WING06_HINGES[dir] : [80, 61];
        const fraction = dir === 2 ? 0.70 : dir === 6 ? 0.30 : dir === 3 ? 0.60 : dir === 5 ? 0.40 : 0.50;
        const shoulder = span[0] + (span[1] - span[0]) * fraction;
        const x = front06 ? Math.round(originX + (r.w / 2 + 5 * Math.sin(dir * Math.PI / 4) + (dir === 1 ? 1 : -1) - hx) * sc) : Math.round(originX + shoulder * sc - hx * sc), y = front06 ? Math.round(originY + (r.h * .23 - 2 * Math.cos(dir * Math.PI / 4) - 1 - hy) * sc) : Math.round(originY + row * sc - hy * sc);
        return indices => {
          for (const i of indices) {
            const layer = split06[i], src = opt.loc ? anhLoc(layer, opt.loc) : layer.canvas;
            ctx.drawImage(src, frame * 160, dir * 140, 160, 140, x, y, 160 * sc, 140 * sc);
          }
        };
      }
      const [ax, ay] = F.length > 4 ? [F[4], F[5]] : this.meta.anchor;
      // ponytail: sprite rect shoulder estimate; use per-frame joint metadata if a future pack provides it.
      const angle = dir * Math.PI / 4, shoulderY = r.h * 0.23 - 2 * Math.cos(angle);
      let wingX = r.ox - ax + r.w / 2 - 80 + 5 * Math.sin(angle);
      if (look.wing < 50 && (dir === 3 || dir === 5)) {
        // MU socket is on the back surface; fit to the opaque torso, not the frame bounds.
        const row = Math.max(0, Math.min(r.h - 1, Math.round(shoulderY)));
        const cache = this._wingShoulderRows ??= new WeakMap();
        let rows = cache.get(r);
        if (!rows) cache.set(r, rows = new Map());
        if (!rows.has(row)) {
          let span = null;
          if (typeof OffscreenCanvas !== "undefined") {
            const sample = (this._wingShoulderSample ??= new OffscreenCanvas(1, 1)).getContext("2d", { willReadFrequently: true });
            this._wingShoulderSample.width = r.w;
            sample.drawImage(S.canvas, r.x, r.y + row, r.w, 1, 0, 0, r.w, 1);
            const alpha = sample.getImageData(0, 0, r.w, 1).data;
            const opaque = i => alpha[i * 4 + 3] >= 128;
            let distance = Infinity;
            for (let lo = 0; lo < r.w; lo++) {
              if (!opaque(lo)) continue;
              let hi = lo;
              while (hi + 1 < r.w && opaque(hi + 1)) hi++;
              const d = Math.max(0, lo - (ax - r.ox), ax - r.ox - hi);
              if (d < distance) { distance = d; span = [lo, hi]; }
              lo = hi;
            }
          }
          rows.set(row, span);
        }
        const span = rows.get(row);
        if (span) wingX = r.ox - ax - 80 + (dir === 3 ? Math.max(span[0], span[1] - 1) : Math.min(span[1], span[0] + 1));
      }
      const offsets = look.wing < 50 ? ({ 0: [0, -4], 3: [3, 2], 4: [0, 4], 5: [-3, 2] }[dir] || [0, 0]) : [0, 0];
      const x = opt.x + (wingX + offsets[0]) * sc;
      const rise = look.wing === 6 && rearDiagonal ? 4 : 0;
      const y = opt.y + (r.oy - ay + r.h * 0.23 - 61 - 2 * Math.cos(angle) + offsets[1] - rise) * sc;
      const f = this._wingFrame(wing.entry, opt.wingMs ?? performance.now());
      const paint = (layer, dx = 0, dy = 0) => {
        const src = opt.loc ? anhLoc(layer, opt.loc) : layer.canvas;
        const px = Math.round(x + dx * sc), py = Math.round(y + dy * sc);
        ctx.drawImage(src, f * 160, dir * 140, 160, 140, px, py, 160 * sc, 140 * sc);
        if (effect && !opt.loc) this._paintWingEffect(ctx, layer.canvas, f, dir, px, py, sc, effect, opt.wingMs ?? performance.now());
      };
      if (split && look.wing === 8) return pass => paint(split[pass === "far" ? 0 : 1], -2, 0);
      if (!split) return pass => {
        const [back, rise] = WING_ATLAS_PLACEMENT[look.wing] || [0, 0];
        const near = dir < 4 ? 1 : 0;
        const layer = split10 ? split10[pass === "near" ? near : 1 - near] : wing;
        paint(layer, Math.round(back * Math.sin(angle)), Math.round(-back * 0.5 * Math.cos(angle)) - rise);
      };
      // Baked anatomical depth per phase; 6 px back shift belongs to 04, 2 px to 05.
      const near = (look.wing === 4 ? ["LLRRRRRLL", "LLLLLLLLL", "LLLLLLLLL", "LLLLLLLLL", "RRLLLLLRR", "RRRRRRRRR", "RRRRRRRRR", "RRRRRRRRR"] : ["LRRRLLLLL", "RRRRRRRRR", "RRRRRRRRR", "RRRRRRRRR", "RLLLRRRRR", "LLLLLLLLL", "LLLLLLLLL", "LLLLLLLLL"])[dir][f] === "L" ? 0 : 1;
      const [dx, dy] = (look.wing === 4 ? [[0, -3], [4, -2], [6, 0], [4, 2], [0, 3], [-4, 2], [-6, 0], [-4, -2]] : [[0, -1], [1, -1], [2, 0], [1, 1], [0, 1], [-1, 1], [-2, 0], [-1, -1]])[dir];
      return (pass) => {
        if (pass !== "near") paint(split[1 - near], dx, dy);
        if (pass !== "far") paint(split[near], dx, dy);
      };
    })();
    if (front06) { if (!look.parts.horseb) drawWing?.(dir === 1 ? [0, 1] : [1, 0]); }
    else if (split06) drawWing?.(WING06_BEFORE[dir]);
    else if (!rear) drawWing?.((split10 || split) && dir !== 0 ? "far" : undefined);
    if (rearDiagonal && !split06) drawWing?.();
    let drewBody = false;
    let order = opt.orderFn ? opt.orderFn(look.sex, ai, dir, g, k) : this.order(look.sex, this.outfitAct(look, ai), dir, g);
    if (v4 && look.parts.lweapon) {
      order = [...order];
      const weapon = this.meta.parts.lweapon.code;
      const from = order.indexOf(weapon);
      if (from >= 0) {
        order.splice(from, 1);
        let to = from;
        for (let i = 0; i < order.length; i++) {
          const part = this.codePart[order[i]];
          if (!look.parts[part]) continue;
          if (part === 'lhand' || part === 'body' || (dir < 4 && part === 'horsef')) {
            if (dir >= 4) { to = Math.min(from, i); break; }
            to = i + 1;
          }
        }
        order.splice(to, 0, weapon);
      }
    }
    for (const code of order) {
      const part = this.codePart[code];
      if (!part || !look.parts[part]) continue;
      const fi = this.partFile(look, part, ai);
      if (!fi) { missing.push(part); continue; }
      const F = this.file(fi);
      const stretch = v4 && look.riding && ai === 65 && dir >= 5 && part === 'lhand';
      const r = blit(fi, F[2] === 1 && F[3] !== n, null, stretch ? 1.2 : 1, part === 'lweapon' ? 0 : part === 'rweapon' ? 2 : -1);
      if (r && part === "horseb" && front06) drawWing?.(dir === 1 ? [0, 1] : [1, 0]);
      if (r && part === "body") drewBody = true;
      if (r && (part === "body" || part === "head" || part === "horsem") && r.h) {
        const png = part !== "horsem" && F[0].endsWith(".png");
        top = Math.min(top, (png ? (r.oy - F[5]) * sc * F[6] : (r.oy - this.meta.anchor[1]) * sc) * heightScale);
      }
      if (r && part === main) drewMain = true;
      if (rear && !rearOnTop && !rearDiagonal && wing && r && part === "body") drawWing?.();
      for (const fx of this.fxOf[part] || []) { const ff = this.partFile(look, fx, ai); if (ff) blit(ff, true, { color: this.fxColor(look, fx) }); }
    }
    if (split06) { if (!front06 && drewBody) drawWing?.(WING06_AFTER[dir]); }
    else if (wing && rearOnTop && drewBody) drawWing?.();
    if ((split || split10) && !rear && dir !== 0 && drewBody) drawWing?.("near");
    ctx.globalAlpha = pa;
    ctx.imageSmoothingEnabled = ps;
    if (pending) this.ensure(look, opt.act);
    return drewMain ? { act: name, ai, frame: k, n, g, top, missing } : null;
  }
}
