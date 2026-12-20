"use strict";

const SPAWNS = [[1176, 1344], [1512, 1344]];
const SCALARS = ["x", "y", "hp", "hpMax", "dir", "act", "lvl", "series", "ar", "def"];

function taoTranNguoi({ World: WorldCtor, map, zone, P }, builds) {
  if (typeof WorldCtor !== "function" || !map || !zone || !P || !Array.isArray(builds) || builds.length !== 2 || !builds[0] || !builds[1]) {
    throw new TypeError("World, map, zone, P, builds[2] required");
  }

  const names = builds.map((b, i) => b.name || b.ten || `Người chơi ${i + 1}`);
  const queues = [[], []];
  const spells = [null, null];
  const spellSeq = [0, 0];
  const worlds = builds.map((b, i) => {
    const w = new WorldCtor(P, map, zone, structuredClone(b), { at: SPAWNS[i], suKien: true, quaiVC: { bat: true, hieuUngToiDa: 27 } });
    w.onChieu = (id, lv, _ox, _oy, [x, y]) => { spells[i] = { n: ++spellSeq[i], id, lv, x, y }; };
    const ownName = w.player.name || names[i];
    names[i] = ownName;
    w.tk = {
      loai: "ld",
      chu: true,
      hoa: false,
      phe: i,
      hs: 0.2,
      bots: new Map(),
      nguoi: new Map(),
      nhom: new Map(),
      local: true,
      danhNguoi(_name, d, _ref, st) {
        if (_name !== names[1 - i]) return;
        const v = typeof d === "number" ? d : d && d.v;
        if (!Number.isFinite(v)) return;
        const crit = !!(d && d.crit);
        const cold = d && d.cold > 0;
        queues[1 - i].push({
          tu: ownName,
          ref: ownName,
          v,
          crit,
          st: st || (cold ? { cm: 27 } : null)
        });
      }
    };
    if (typeof w.refreshStats === "function") w.refreshStats(false);
    return w;
  });

  const proxies = worlds.map((w, i) => {
    const proxy = { kind: "mob", tkn: names[1 - i], tkPhe: 1 - i, alive: true, curse: [], radius: 14 };
    w.mobs.push(proxy);
    w.tk.nguoi.set(proxy.tkn, proxy);
    return proxy;
  });

  function syncProxy(i) {
    const other = worlds[1 - i], op = other.player, proxy = proxies[i];
    for (const k of SCALARS) {
      if (op[k] !== undefined) proxy[k] = op[k];
    }
    const thu = typeof other.tkThu === "function" ? other.tkThu() : null;
    if (thu && typeof thu === "object") {
      for (const [k, v] of Object.entries(thu)) {
        if (v !== null && typeof v !== "object") proxy[k] = v;
      }
      if (thu.res && typeof thu.res === "object") proxy.res = structuredClone(thu.res);
    } else if (op.res && typeof op.res === "object") {
      proxy.res = structuredClone(op.res);
    }
    proxy.resGoc = null;
    proxy.resCap = null;
    proxy.curse = [];
    proxy.alive = op.hp > 0;
  }

  syncProxy(0);
  syncProxy(1);

  let xong = false, thang = null;

  function lenh(ben, a, onUong) {
    if (xong || (ben !== 0 && ben !== 1) || !a || typeof a !== "object") return false;
    const w = worlds[ben], p = w.player, proxy = proxies[ben];
    if (a.viec === "uong") {
      if (p.hp <= 0 || typeof onUong !== "function") return false;
      const x = onUong(a.u);
      return x ? w.drink(x) === true : false;
    }
    if (a.viec === "di" && Number.isFinite(a.x) && Number.isFinite(a.y) && map.walkable(a.x, a.y)) {
      w.clickGround(a.x, a.y);
      return true;
    }
    if (a.viec === "danh") {
      if (!proxy.alive || p.hp <= 0) return false;
      w.clickMob(proxy);
      return true;
    }
    if (a.viec === "dung") {
      if (p.hp <= 0) return false;
      p.path = [];
      p.goal = null;
      return true;
    }
    if (a.viec === "chieu" && Number.isSafeInteger(a.id) && a.id > 0 && w.skLv(a.id) > 0 && proxy.alive && p.hp > 0) {
      if (a.dich !== undefined && typeof a.dich !== "boolean") return false;
      if (a.dich === true) return w.castAt(a.id, proxy, proxy.x, proxy.y) === true;
      if (a.x !== undefined || a.y !== undefined) {
        if (!Number.isFinite(a.x) || !Number.isFinite(a.y) || Math.abs(a.x) > 1e6 || Math.abs(a.y) > 1e6) return false;
        return w.castAt(a.id, null, a.x, a.y) === true;
      }
      return w.castAt(a.id, proxy, proxy.x, proxy.y) === true;
    }
    return false;
  }

  function buoc() {
    if (xong) return thang;
    syncProxy(0);
    syncProxy(1);
    worlds[0].update(1 / 18);
    worlds[1].update(1 / 18);
    const batch = [queues[0].splice(0), queues[1].splice(0)];
    for (let i = 0; i < 2; i++) {
      for (const hit of batch[i]) worlds[i].tkTrungThang(hit);
    }
    const alive0 = worlds[0].player.hp > 0, alive1 = worlds[1].player.hp > 0;
    if (!alive0 || !alive1) {
      xong = true;
      thang = alive0 === alive1 ? null : alive0 ? 0 : 1;
      worlds[0].tk.hoa = true;
      worlds[1].tk.hoa = true;
    }
    return xong ? thang : null;
  }

  function xem() {
    const dto = (i) => {
      const p = worlds[i].player;
      return {
        x: p.x,
        y: p.y,
        dir: p.dir,
        act: p.act,
        hp: p.hp,
        hpMax: p.hpMax,
        mp: p.mp,
        mpMax: p.mpMax,
        ten: names[i],
        attack: p.attack,
        atkN: p.atkN,
        atkDur: p.cast ? p.castDur : p.atkDur,
        spell: spells[i]
      };
    };
    return { xong, thang, doi: [dto(0), dto(1)] };
  }

  return { buoc, lenh, xem };
}

module.exports = { taoTranNguoi };
