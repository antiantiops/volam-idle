function donDep(w) {
  if (w.others) w.others.clear();
  if (w.ptKhac) w.ptKhac.clear();
  if (w.dongMinh) w.dongMinh.length = 0;
  if (w.phanThan) w.phanThan.length = 0;
  if (w.shots) w.shots.length = 0;
  if (w.fxs) w.fxs.length = 0;
}

function chepTrangThai(w, actor, s, isOpponent) {
  if (!actor || !s) return;
  if (s.x != null) actor.x = s.x;
  if (s.y != null) actor.y = s.y;
  if (s.dir != null) actor.dir = s.dir;
  if (s.hp != null) actor.hp = s.hp;
  if (s.hpMax != null) actor.hpMax = s.hpMax;
  if (s.mp != null) actor.mp = s.mp;
  if (s.mpMax != null) actor.mpMax = s.mpMax;
  if (isOpponent && s.ten != null) actor.name = s.ten;
  if (isOpponent) actor.alive = actor.hp > 0;
  w.setAct(actor, actor.hp <= 0 ? "die" : (s.act || "stand"));
}

export function ganLienDau(w, tran, gui) {
  const taIdx = tran && tran.ben ? 1 : 0;
  const dichIdx = 1 - taIdx;
  const doi = (tran && tran.doi) || [];
  const hinh = (tran && tran.hinh) || [];
  const d0 = doi[dichIdx] || {};
  const h0 = hinh[dichIdx] || {};
  const looks = h0.looks || {};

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
    sex: h0.sex ?? 0,
    series: h0.series ?? 0,
    lvl: h0.lvl ?? 1,
    look: w.P.jx.look({ sex: h0.sex ?? 0, ...looks }),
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
    if (w.player) w.player.t += dt;
    doiThu.t += dt;
    if (w.npcs) for (const n of w.npcs) n.t += dt;
    if (w.others) w.others.clear();
    if (w.ptKhac) w.ptKhac.clear();
  };

  w.clickGround = (x, y) => {
    gui({ viec: "di", x, y });
  };
  w.clickMob = (m) => {
    if (m === doiThu) gui({ viec: "danh", id: 1 });
  };
  w.castAt = (id) => {
    gui({ viec: "chieu", id });
    return true;
  };
  w.castSelf = (id) => {
    gui({ viec: "chieu", id });
    return true;
  };
  w.useLeft = (m) => {
    const id = w.hero.oChieu?.trai;
    if (id && w.skDef(id)) return w.castAt(id);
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

  function capNhat(snapshot) {
    const ds = snapshot && (Array.isArray(snapshot) ? snapshot : snapshot.doi);
    if (!ds) return;
    chepTrangThai(w, w.player, ds[taIdx], false);
    chepTrangThai(w, doiThu, ds[dichIdx], true);
  }

  capNhat(tran);
  return { capNhat, doiThu };
}
