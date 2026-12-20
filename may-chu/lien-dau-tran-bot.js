"use strict";

function taoTranBot({ World: WorldCtor, map, zone, P }, build, seed = 42) {
  if (!WorldCtor || !map || !zone || !P || !build) throw new TypeError("World, map, zone, P, build required");
  const w = new WorldCtor(P, map, zone, structuredClone(build), { at: [1176, 1344], suKien: true, quaiVC: { bat: true, hieuUngToiDa: 27 } });
  w.tk = { loai: "ld", chu: true, hoa: false, phe: 0, tri: 3, hs: 0.2, khongDh: true, bots: new Map(), nguoi: new Map(), nhom: new Map(), local: true, canSuc: true, mauBot: [structuredClone(build)] };
  w.refreshStats(false);
  const T = w.tk;
  const b = w.tkTaoBot([1, "Đệ tử Công Bình · Bot", 1, build.facKey, build.sex, build.lvl, seed, w.player.hpMax, 0], require("../assets/data/dong-xanh.json"), 1512, 1344);
  delete T.mauBot;
  b.B.binh = b.B.binhNl = b.B.hoanT = 0;
  b.toc = w.tkTocBot(b);
  T.bots.set(1, b);
  w.mobs.push(b);
  let xong = false, thang = null;

  function danh(id) {
    if (id !== 1 || !b.alive || w.player.hp <= 0) return false;
    w.clickMob(b);
    return true;
  }
  function lenh(a) {
    if (xong || !a || typeof a !== "object") return false;
    const p = w.player;
    if (a.viec === "di" && Number.isFinite(a.x) && Number.isFinite(a.y) && map.walkable(a.x, a.y)) {
      w.clickGround(a.x, a.y);
      return true;
    }
    if (a.viec === "danh") return danh(a.id);
    if (a.viec === "chieu" && Number.isSafeInteger(a.id) && a.id > 0 && w.skLv(a.id) > 0 && b.alive && p.hp > 0) {
      return w.castAt(a.id, b, b.x, b.y) === true;
    }
    return false;
  }
  function buoc() {
    if (xong) return thang;
    w.update(1 / 18);
    const playerAlive = w.player.hp > 0, botAlive = b.alive && b.hp > 0;
    if (!playerAlive || !botAlive) {
      xong = true;
      thang = playerAlive === botAlive ? null : playerAlive ? 0 : 1;
      w.tk.hoa = true;
    }
    return xong ? thang : null;
  }
  function xem() {
    const p = w.player;
    const dto = (e, hp, hpMax, mp, mpMax, ten) => ({ x: e.x, y: e.y, dir: e.dir, act: e.act, hp, hpMax, mp, mpMax, ten });
    return { xong, thang, doi: [dto(p, p.hp, p.hpMax, p.mp, p.mpMax, build.name || build.ten || "Người chơi"), dto(b, b.hp, b.hpMax, b.mp, b.mpMax, b.name)] };
  }
  return { buoc, lenh, xem };
}

module.exports = { taoTranBot };
