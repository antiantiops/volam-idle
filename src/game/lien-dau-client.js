function donDep(w) {
  if (w.others) w.others.clear();
  if (w.ptKhac) w.ptKhac.clear();
  if (w.dongMinh) w.dongMinh.length = 0;
  if (w.phanThan) w.phanThan.length = 0;
  if (w.shots) w.shots.length = 0;
  if (w.fxs) w.fxs.length = 0;
  if (w.mis) w.mis.length = 0;
  if (w.vfx) w.vfx.length = 0;
}

const SNAP_EPS_SQ = 0.25;
const HARD_SNAP_SQ = 160 * 160;
const SMOOTH_RATE = 18;

function luotViTri(actor, dt) {
  if (!actor || actor._tx == null || actor._ty == null) return;
  if (actor.hp <= 0) {
    actor.x = actor._tx;
    actor.y = actor._ty;
    return;
  }
  const dx = actor._tx - actor.x;
  const dy = actor._ty - actor.y;
  const distSq = dx * dx + dy * dy;
  if (distSq <= SNAP_EPS_SQ || distSq > HARD_SNAP_SQ) {
    actor.x = actor._tx;
    actor.y = actor._ty;
    return;
  }
  const alpha = dt > 0 ? 1 - Math.exp(-SMOOTH_RATE * dt) : 0;
  actor.x += dx * alpha;
  actor.y += dy * alpha;
}

const ALLOW_ATK = new Set(["Attack1", "Attack2", "Magic"]);

function chepTrangThai(w, actor, s, isOpponent, isInit = false) {
  if (!actor || !s) return;
  if (s.dir != null) actor.dir = s.dir;
  if (s.hp != null) actor.hp = s.hp;
  if (s.hpMax != null) actor.hpMax = s.hpMax;
  if (s.mp != null) actor.mp = s.mp;
  if (s.mpMax != null) actor.mpMax = s.mpMax;
  if (isOpponent && s.ten != null) actor.name = s.ten;
  if (isOpponent) actor.alive = actor.hp > 0;
  const dead = actor.hp <= 0;
  if (Number.isFinite(s.x) && Number.isFinite(s.y)) {
    const dx = s.x - actor.x;
    const dy = s.y - actor.y;
    if (actor._tx == null || actor._ty == null || dead || (dx * dx + dy * dy) > HARD_SNAP_SQ) {
      actor.x = s.x;
      actor.y = s.y;
    }
    actor._tx = s.x;
    actor._ty = s.y;
  } else if (dead && actor._tx != null && actor._ty != null) {
    actor.x = actor._tx;
    actor.y = actor._ty;
  }
  const nextAct = dead ? "die" : (s.act || "stand");
  if (nextAct === "attack") {
    if (ALLOW_ATK.has(s.attack)) actor.attack = s.attack;
    if (Number.isFinite(s.atkDur) && s.atkDur > 0) actor.atkDur = s.atkDur;
    if (Number.isInteger(s.atkN) && s.atkN > 0) {
      if (isInit || actor._ldAtkN == null) {
        actor._ldAtkN = s.atkN;
      } else if (s.atkN > actor._ldAtkN) {
        actor._ldAtkN = s.atkN;
        if (actor.act === nextAct) actor.act = "";
      }
    }
  } else if (isInit && Number.isInteger(s.atkN) && s.atkN > 0) {
    actor._ldAtkN = s.atkN;
  } else if (actor._ldAtkN == null) {
    actor._ldAtkN = 0;
  }
  w.setAct(actor, nextAct);

  const sp = s.spell;
  if (sp && typeof sp === "object" && Number.isInteger(sp.n) && sp.n > 0) {
    if (isInit || actor._ldSpellN == null) {
      actor._ldSpellN = sp.n;
    } else if (sp.n > actor._ldSpellN) {
      actor._ldSpellN = sp.n;
      if (
        !dead &&
        Number.isInteger(sp.id) && sp.id > 0 &&
        Number.isInteger(sp.lv) && sp.lv > 0 &&
        Number.isFinite(sp.x) && Number.isFinite(sp.y) &&
        typeof w.chieuAo === "function"
      ) {
        w.chieuAo(sp.id, sp.lv, actor, [sp.x, sp.y]);
      }
    }
  } else if (actor._ldSpellN == null) {
    actor._ldSpellN = 0;
  }
}

export function ganLienDau(w, tran, gui) {
  const taIdx = tran && tran.ben ? 1 : 0;
  const dichIdx = 1 - taIdx;
  const doi = (tran && tran.doi) || [];
  const hinh = (tran && tran.hinh) || [];
  const d0 = doi[dichIdx] || {};
  const h0 = hinh[dichIdx] || {};
  const looks = h0.bot ? {} : h0.looks || {};
  const sex = h0.bot ? (h0.sex === "f" ? "m" : "f") : h0.sex ?? 0;

  const doiThu = {
    kind: "mob",
    tkb: 1,
    uid: 10000001,
    tkPhe: dichIdx,
    cp: 10 + dichIdx,
    alive: (d0.hp ?? 1) > 0,
    hp: d0.hp ?? 0,
    hpMax: d0.hpMax ?? 1,
    mp: d0.mp ?? 0,
    mpMax: d0.mpMax ?? 1,
    x: d0.x ?? 0,
    y: d0.y ?? 0,
    dir: d0.dir ?? 0,
    act: d0.act || "stand",
    t: 0,
    radius: 14,
    name: d0.ten || "",
    sex,
    series: h0.series ?? 0,
    lvl: h0.lvl ?? 1,
    look: w.P.jx.look({ sex, ...looks }),
    attack: "Attack1",
    atkDur: 1,
    fight: true,
    curse: [],
    deadT: 0,
  };

  w.tk = {
    loai: "ld",
    chu: false,
    hoa: false,
    phe: taIdx,
    bots: new Map([[1, doiThu]]),
    nguoi: new Map(),
    nhom: new Map(),
    local: true,
    khongDh: true,
  };
  w.mobs = [doiThu];
  donDep(w);

  w.auto = false;
  w.setOthers = () => {};

  w.update = (dt) => {
    w.time += dt;
    if (w.player) {
      w.player.t += dt;
      luotViTri(w.player, dt);
    }
    doiThu.t += dt;
    luotViTri(doiThu, dt);
    if (w.npcs) for (const n of w.npcs) n.t += dt;
    if (w.mis?.length) {
      for (const m of w.mis) if (m.src?.ao) w.misStep(m, dt * 18);
      w.mis = w.mis.filter(m => m.src?.ao && !m.done);
    }
    if (w.vfx?.length) {
      for (const f of w.vfx) f.t += dt;
      w.vfx = w.vfx.filter(f => f.t < f.dur);
    }
    if (w.others) w.others.clear();
    if (w.ptKhac) w.ptKhac.clear();
  };

  w.clickGround = (x, y) => {
    gui({ viec: "di", x, y });
  };
  w.ldDung = () => gui({ viec: "dung" });
  w.clickMob = (m) => {
    if (m === doiThu) gui({ viec: "danh", id: 1 });
  };
  w.castAt = (id, m, x, y) => {
    const msg = { viec: "chieu", id };
    if (m === doiThu) msg.dich = true;
    if (Number.isFinite(x) && Number.isFinite(y)) {
      msg.x = x;
      msg.y = y;
    }
    gui(msg);
    return true;
  };
  w.castSelf = (id) => {
    gui({ viec: "chieu", id });
    return true;
  };
  w.useLeft = (m, x, y) => {
    const id = w.hero.oChieu?.trai;
    if (id && w.skDef(id)) return w.castAt(id, m, x, y);
    if (m === doiThu) w.clickMob(m);
    return true;
  };
  w.clickNpc = () => {};
  w.clickDrop = () => {};
  w.khinhCong = () => false;
  w.teleport = () => false;
  w.sit = () => false;
  w.autoIdle = () => false;
  w.autoBuff = () => false;

  function capNhat(snapshot, isInit = false) {
    const ds = snapshot && (Array.isArray(snapshot) ? snapshot : snapshot.doi);
    if (!ds) return;
    chepTrangThai(w, w.player, ds[taIdx], false, isInit);
    chepTrangThai(w, doiThu, ds[dichIdx], true, isInit);
  }

  capNhat(tran, true);
  return { capNhat, doiThu };
}
