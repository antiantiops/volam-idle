// Lôi Đài Công Bình Tử — luyện tập riêng 1vs1 (khu vực 3397).
"use strict";
const SAN_Z = 3397, VE_Z = 53, GRACE_MS = 30000;
const phong = new Map();
const loi = (msg) => { const e = new Error(msg); e.code = 400; throw e; };
const khong = () => loi("Chức năng này không có trong bản Võ Lâm Idle - HuyHuyy");
const rong = () => null, sai = () => false;
const khoa = (ten, o) => `${ten}#${o | 0}`;
const xoa = (ten, h) => { if (h !== undefined && h !== null) { phong.delete(khoa(ten, h)); return; } const p = `${String(ten || "")}#`; for (const k of phong.keys()) if (k.startsWith(p)) phong.delete(k); };
const so = (v, def, min, max, msg) => { const n = v === undefined || v === null || v === "" ? def : Number(v); if (!Number.isFinite(n)) loi(msg); const i = Math.trunc(n); if (i < min || i > max) loi(msg); return i; };
const mo = (h, b, ten) => {
  const d = b && typeof b === "object" ? b : {};
  if ((d.che === undefined ? 1 : Number(d.che)) !== 1 || (d.doiThu === undefined ? 1 : Number(d.doiThu)) !== 1 || (d.dongDoi === undefined ? 0 : Number(d.dongDoi)) !== 0) loi("Chỉ hỗ trợ luyện tập riêng 1vs1");
  const defCap = Math.min(200, Math.max(1, Math.trunc(Number(h && h.lvl) || 1)));
  const cap = so(d.cap, defCap, 1, 200, "Cấp không hợp lệ");
  const chuanBi = so(d.chuanBi, 10, 5, 300, "Thời gian chuẩn bị không hợp lệ");
  const thiDau = so(d.thiDau, 180, 30, 1800, "Thời gian thi đấu không hợp lệ");
  const ben = d.ben === undefined ? 0 : Number(d.ben);
  if (ben !== 0 && ben !== 1) loi("Bên không hợp lệ");
  const tri = so(d.tri, 3, 1, 3, "Trí tuệ không hợp lệ");
  let fac;
  if (d.fac !== undefined && d.fac !== null && d.fac !== "") {
    if (typeof d.fac !== "string" || !/^[a-zA-Z0-9_-]{1,32}$/.test(d.fac.trim())) loi("Môn phái không hợp lệ");
    fac = d.fac.trim();
  }
  const now = Date.now(), seed = (now ^ ((Math.random() * 0x7fffffff) | 0)) >>> 0;
  for (const [k, p] of phong) if (p.exp < now) phong.delete(k);
  phong.set(khoa(ten, d.o), { exp: now + (chuanBi + thiDau) * 1000 + GRACE_MS });
  const vao = { zone: SAN_Z, at: [1176, 1344], cap, chuanBi, thiDau, ben, seed, tri };
  if (fac) vao.fac = fac;
  return { vao, msg: "Đã mở phòng luyện tập Lôi Đài 1vs1" };
};
const thu = (h, b, ten) => { const v = String((b && (b.viec ?? b.action ?? b.cmd)) || "").trim(); if (v === "mo") return mo(h, b, ten); if (v === "huy") { xoa(ten, b.o); return { ve: { z: VE_Z } }; } return khong(); };
const lam = (h, b, ten) => { const v = String((b && (b.viec ?? b.action ?? b.cmd)) || "").trim(); if (v === "tapLuyen") { const d = require("./the-gioi").viTriNv(ten, h.name, 20000); const z = d && require("./do").NOI.ZONES.get(d.zone); if (!z || !["thành", "thôn"].includes(z.kind)) loi("Chỉ mở đấu tập tại thành thị hoặc thôn trấn"); return mo(h, b, ten); } if (v === "mo") return mo(h, b, ten); if (v === "dangNhap") { xoa(ten, b.o); return { ve: { z: VE_Z } }; } if (v === "roi") { xoa(ten, b.o); return { ve: { z: VE_Z } }; } return khong(); };
const nhip = (ten, o, h, zone) => { if (Number(zone) !== SAN_Z) return null; const k = khoa(ten, o), p = phong.get(k); if (!p || Date.now() > p.exp) { if (p) phong.delete(k); return { z: VE_Z }; } return null; };
module.exports = { lam, quanTri: khong, nhip, cungCho: sai, cpCua: rong, trongSan: sai, chan: sai, roiGame: xoa, soSanBan: () => 0,
  cf: () => ({ bat: false }), laSan: (z) => Number(z) === SAN_Z, KIND: "lôi đài", boNop: xoa, thu, sanTrong: () => 0, banTk: rong, moTiThi: khong, ttChoVao: rong, huyTiThi: rong };
