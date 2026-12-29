"use strict";

const { randomInt } = require("node:crypto");
const classicKeys = ["shaolin", "tianwang", "tangmen", "wudu", "emei", "cuiyan", "gaibang", "tianren", "wudang", "kunlun", "wuhuntang"];

function taoTranBot({ World: WorldCtor, map, zone, P }, build, seed = randomInt(1, 2 ** 31)) {
  if (!WorldCtor || !map || !zone || !P || !build) throw new TypeError("World, map, zone, P, build required");
  let spell = null, spellN = 0, botSpell = null, botSpellN = 0;
  const w = new WorldCtor(P, map, zone, structuredClone(build), {
    at: [1176, 1344],
    suKien: true,
    quaiVC: { bat: true, hieuUngToiDa: 27 },
  });
  w.onChieu = (id, lv, _ox, _oy, [x, y]) => { spell = { n: ++spellN, id, lv, x, y }; };
  w.tk = { loai: "ld", chu: true, hoa: false, phe: 0, tri: 3, hs: 0.2, khongDh: true, bots: new Map(), nguoi: new Map(), nhom: new Map(), local: true, canSuc: true, onBotChieu: (botId, id, lv, [x, y]) => { if (botId === 1) botSpell = { n: ++botSpellN, id, lv, x, y }; } };
  w.refreshStats(false);
  const T = w.tk;
  const candidates = classicKeys.filter(key => key !== build.facKey && (key !== "wuhuntang" || P.factions?.some(f => f.id === 11 && f.key === key)));
  const botFacKey = candidates[randomInt(candidates.length)];
  const b = w.tkTaoBot([1, "Đệ tử Công Bình · Bot", 1, botFacKey, build.sex, build.lvl, seed, 0, -1], require("../assets/data/dong-xanh.json"), 1512, 1344);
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
  function lenh(a, onUong) {
    if (xong || !a || typeof a !== "object") return false;
    const p = w.player;
    if (a.viec === "uong") {
      if (p.hp <= 0 || typeof onUong !== "function") return false;
      const x = onUong(a.u);
      return x ? w.drink(x) === true : false;
    }
    if (a.viec === "di" && Number.isFinite(a.x) && Number.isFinite(a.y) && map.walkable(a.x, a.y)) {
      w.clickGround(a.x, a.y);
      return true;
    }
    if (a.viec === "danh") return danh(a.id);
    if (a.viec === "dung") {
      if (p.hp <= 0) return false;
      p.path = [];
      p.goal = null;
      return true;
    }
    if (a.viec === "chieu" && Number.isSafeInteger(a.id) && a.id > 0 && w.skLv(a.id) > 0 && b.alive && p.hp > 0) {
      if (a.dich !== undefined && typeof a.dich !== "boolean") return false;
      if (a.dich === true) return w.castAt(a.id, b, b.x, b.y) === true;
      const hasX = a.x !== undefined, hasY = a.y !== undefined;
      if (hasX || hasY) {
        if (!hasX || !hasY || !Number.isFinite(a.x) || !Number.isFinite(a.y) || Math.abs(a.x) > 1e6 || Math.abs(a.y) > 1e6) return false;
        return w.castAt(a.id, null, a.x, a.y) === true;
      }
      if (a.dich === false) return false;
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
    const dto = (e, hp, hpMax, mp, mpMax, ten) => ({ x: e.x, y: e.y, dir: e.dir, act: e.act, attack: e.attack, atkN: e.atkN, atkDur: e.cast ? e.castDur : e.atkDur, hp, hpMax, mp, mpMax, ten });
    return { xong, thang, doi: [{ ...dto(p, p.hp, p.hpMax, p.mp, p.mpMax, build.name || build.ten || "Người chơi"), spell }, { ...dto(b, b.hp, b.hpMax, b.mp, b.mpMax, b.name), spell: botSpell }] };
  }
  return { buoc, lenh, xem, botFacKey };
}

module.exports = { taoTranBot };
