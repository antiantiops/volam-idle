// Lôi Đài Công Bình Tử — chế độ đấu tập 1vs1 cục bộ với bot (không gửi mạng trận đấu).
import { napDong } from "./do-toc-do.js";
import { ganLienDau } from "./lien-dau-client.js";

export const laLd = (z) => !!z && z.id === 3397;

const fmtSec = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

function chonPhai(w, vao) {
  const facs = (w.P.factions || []).map((f) => f.key);
  const fac = vao.fac && (!facs.length || facs.includes(vao.fac))
    ? vao.fac
    : facs.length ? facs[Math.abs(vao.seed | 0) % facs.length] : "shaolin";
  const sex = fac === "emei" || fac === "cuiyan" ? "f" : fac === "shaolin" ? "m" : (vao.seed & 1) ? "f" : "m";
  return { fac, sex };
}

const ldLaTinhHang = (tran, vao) => {
  return typeof tran?.suat === "string" && tran.suat.length > 0;
};

function ldLyDoKetThuc(tran, vao) {
  const tinhHang = ldLaTinhHang(tran, vao);
  const goc = (tran && tran.lyDo) || "Trận đấu kết thúc";
  if (!tinhHang) return `${goc} (Luyện tập — không ghi điểm)`;
  const gd = tran && tran.ghiDiem;
  if (gd === true || gd === "ok" || (gd && typeof gd === "object" && gd.ok)) {
    return `${goc} (Tính hạng — đã ghi điểm)`;
  }
  if (gd === false && !tran.canGhi) {
    return `${goc} (Tính hạng — không ghi điểm)`;
  }
  return `${goc} (Tính hạng — đang chờ ghi điểm)`;
}

function dongBang(w, e) {
  if (!e) return;
  e.poison = null;
  e.curse = [];
  e.tkBua = [];
  e.cast = null;
  e.matNoi = null;
  e.hlUntil = 0;
  e.don = null;
  e.path = null;
  e.fight = false;
  e.target = null;
  if (e.B) { e.B.muc = null; e.B.buoc = null; }
  if (e.hp > 0 && e.act === "attack" && w && w.setAct) w.setAct(e, "stand");
}

export const LoiDai = {
  api: null,
  autoTruoc: null,
  veCho: null,
  tuZ: null,
  st: null,
  w: null,
  _hud: null,
  _roiBtn: null,

  chuanBi(vao, ve) {
    this._xoaHud();
    this.veCho = ve || null;
    this.st = vao ? {
      vao: { ...vao },
      ve: ve || null,
      ben: vao.ben ? 1 : 0,
      pha: "tai",
      bot: null,
      t0: 0,
      tDau0: 0,
      prepMs: Math.max(0, (+vao.chuanBi || 10) * 1000),
      fightMs: Math.max(1000, (+vao.thiDau || 180) * 1000),
      raLuc: 0,
      daVe: false,
      playerChet: false,
      xem: false,
    } : null;
  },

  laTo() {
    return !!(this.st && this.w && laLd(this.w.zone));
  },

  laTuyenThu() {
    return this.laTo() && !this.st.xem;
  },

  thanhNguoiXem() {
    if (this.st) this.st.xem = true;
    if (this.w && this.w.tk) this.w.tk.xem = true;
  },

  capNhat() {},
  trung() {},
  mm() { return null; },

  ganWorld(w) {
    if (!w || !laLd(w.zone)) {
      this._xoaHud();
      this.w = null;
      this.st = null;
      this.veCho = null;
      return;
    }
    const st = this.st;
    if (!st) { this.w = null; this._xoaHud(); return; }
    try { this.api && this.api.dongKq && this.api.dongKq(); } catch {}
    this.w = w;
    w.mobs = [];
    w.phanThan = [];
    w.dongMinh = [];
    w.player.poison = null;
    w.player.tkBua = [];
    w.player.potHp = w.player.potMp = null;
    if (st.vao && typeof st.vao.lienDau === "string" && st.vao.lienDau && st.vao.tran) {
      const room = st.vao.lienDau;
      const tran = st.vao.tran;
      const adapter = ganLienDau(w, tran, (a) => {
        if (this.st === st && !st.daVe && st.pha !== "xong" && a) {
          if (a.viec === "di" || a.viec === "dung") st.ldChoDi = a;
          else {
            st.ldCho = a;
            st.ldChoDi = null;
          }
        }
      });
      if (tran.ben != null) st.ben = tran.ben ? 1 : 0;
      st.ldRoom = room;
      st.ld = adapter;
      st.ldTinhHang = ldLaTinhHang(tran, st.vao);
      st.ldCho = st.ldChoDi = st.ldChoUong = null;
      st.ldDang = false;
      st.ldUongDang = false;
      st.ldLan = 0;
      st.ldOkLuc = Date.now();
      st.ldGhiDiemCho = false;
      st.bot = adapter.doiThu;
      st.pha = "dau";
      st.tDau0 = Date.now();
      st.fightMs = 300000;
      st.seq = 0;
      this._veHud();
      return;
    }
    const T = {
      loai: "ld",
      chu: true,
      hoa: true,
      phe: st.ben,
      tri: st.vao.tri != null ? st.vao.tri : 3,
      hs: 0.2,
      khongDh: true,
      bots: new Map(),
      nguoi: new Map(),
      nhom: new Map(),
      local: true,
      canSuc: st.vao.canSuc === true,
    };
    w.tk = T;
    w.refreshStats(false);
    const h = T.canSuc ? w.hero : null;
    const mau = h ? JSON.parse(JSON.stringify({ lvl: h.lvl, sex: h.sex, series: h.series, fac: h.fac, facKey: h.facKey, start: h.start, attr: h.attr, skills: h.skills, equip: h.equip, looks: h.looks || {}, oChieu: h.oChieu, danh: h.auto && h.auto.danh })) : null;
    const mauHp = mau && Number.isFinite(w.player && w.player.hpMax) && w.player.hpMax > 0 ? w.player.hpMax : 0;
    this._veHud();

    napDong().then((DX) => {
      if (!this.st || this.st !== st || this.w !== w || w.tk !== T || !laLd(w.zone) || st.pha === "xong" || st.bot) return;
      const cap = Math.max(1, ((mau && mau.lvl) | 0) || (st.vao.cap | 0) || (w.hero && w.hero.lvl) || 1);
      const seed = st.vao.seed != null ? st.vao.seed : (Date.now() & 0x7fffffff);
      const fb = chonPhai(w, { ...st.vao, fac: (mau && mau.facKey) || st.vao.fac, seed });
      const fac = mau ? mau.facKey : fb.fac;
      const sex = mau ? (mau.sex === "f" ? "f" : "m") : fb.sex;
      const ten = (w.P.factions.find((f) => f.key && f.key === fac)?.n || "Đệ tử Công Bình") + " · Bot";
      let bot;
      if (mau) T.mauBot = [mau];
      try {
        bot = w.tkTaoBot([1, ten, 1 - st.ben, fac, sex, cap, seed, mauHp, mau ? 0 : -1], DX, 1512, 1344);
      } finally {
        if (mau) delete T.mauBot;
      }
      bot.B.binh = bot.B.binhNl = bot.B.hoanT = 0;
      bot.toc = w.tkTocBot(bot);
      w.mobs.push(bot);
      T.bots.set(bot.tkb || 1, bot);
      st.bot = bot;
      st.t0 = Date.now();
      if (st.prepMs > 0) {
        st.pha = "cb";
        T.hoa = true;
      } else {
        st.pha = "dau";
        st.tDau0 = st.t0;
        T.hoa = false;
      }
      this._capNhatHud();
    }).catch(() => {
      if (!this.st || this.st !== st || this.w !== w || st.daVe) return;
      if (this.api && this.api.canh) this.api.canh("Không tải được dữ liệu đối thủ lôi đài");
      this._ve("Rời sân do lỗi tải dữ liệu lôi đài");
    });
  },

  uong(u) {
    const st = this.st;
    if (!st || !this.w || st.daVe || !st.ldRoom || st.pha !== "dau") return false;
    if (!Number.isInteger(u) || u < 0) return false;
    if (st.ldChoUong || st.ldUongDang) return false;
    st.ldChoUong = { viec: "uong", u };
    return true;
  },

  _canhUong(st, msg) {
    const now = Date.now();
    if (now - (st.ldUongCanhLuc || 0) < 1500) return;
    st.ldUongCanhLuc = now;
    if (this.api && this.api.canh) this.api.canh(msg || "Không thể uống thuốc lúc này");
  },

  _pollLienDau(st, w, now) {
    const room = st.ldRoom;
    if (!room) return;
    if (st.pha !== "xong" && now - st.ldOkLuc > 8000) {
      st.ldCho = st.ldChoDi = st.ldChoUong = null;
      st.ldUongDang = false;
      this._ve("Mất kết nối máy chủ Liên Đấu");
      return;
    }
    if (st.ldDang || now - st.ldLan < 100 || !this.api || !this.api.ldCall) return;
    st.ldDang = true;
    st.ldLan = now;
    const a = st.pha === "xong" ? null : (st.ldChoUong || st.ldCho || st.ldChoDi);
    if (a && a === st.ldChoUong) {
      st.ldChoUong = null;
      st.ldUongDang = true;
    } else if (a && a === st.ldCho) {
      st.ldCho = null;
    } else if (a && a === st.ldChoDi) {
      st.ldChoDi = null;
    }
    const body = a
      ? { viec: "lenh", id: room, seq: ++st.seq, a }
      : { viec: "xem", id: room };
    Promise.resolve(this.api.ldCall(body)).then((res) => {
      st.ldDang = false;
      if (a && a.viec === "uong") st.ldUongDang = false;
      if (this.st !== st || this.w !== w || st.daVe) return;
      if (!res) return;
      if (res.status === 409 || res.code === 409) {
        if (a && a.viec === "uong") this._canhUong(st, res.msg || res.error);
        return;
      }
      if (!a && res.cho === null && !res.tran) {
        this._ve("Phòng Liên Đấu đã đóng");
        return;
      }
      const tran = res.tran;
      if (!tran) return;
      if ((!a && res.cho?.id !== room) || (tran.id && tran.id !== room)) {
        this._ve("Sai phòng Liên Đấu");
        return;
      }
      st.ldOkLuc = Date.now();
      if (tran.suat != null || tran.tinhHang != null) {
        st.ldTinhHang = ldLaTinhHang(tran, st.vao);
      }
      if (st.ld && st.pha !== "xong") st.ld.capNhat(tran);
      if (tran.xong) {
        const tinhHang = ldLaTinhHang(tran, st.vao);
        const gd = tran.ghiDiem;
        const choGhiDiem = tinhHang && tran.canGhi && gd !== true;
        if (st.pha !== "xong") {
          st.ldCho = st.ldChoDi = st.ldChoUong = null;
          st.ldUongDang = false;
          st.ldGhiDiemCho = choGhiDiem;
          this._ketThuc(tran.thang ?? -1, ldLyDoKetThuc(tran, st.vao));
        } else if (st.ldGhiDiemCho && !choGhiDiem) {
          st.ldGhiDiemCho = false;
          if (this.api && this.api.msg) this.api.msg(ldLyDoKetThuc(tran, st.vao), "#ffd97d");
        }
      }
    }, (err) => {
      st.ldDang = false;
      if (a && a.viec === "uong") st.ldUongDang = false;
      if (this.st !== st || this.w !== w || st.daVe) return;
      if (a && err && (err.status === 409 || err.code === 409)) {
        if (a.viec === "uong") this._canhUong(st, err.msg || err.error);
        return;
      }
    });
  },

  tick() {
    if (!this.laTo()) { this._xoaHud(); return; }
    const st = this.st, w = this.w, now = Date.now();
    if (st.ldRoom) {
      if (st.pha === "xong") {
        this._capNhatHud();
        if (st.raLuc && now >= st.raLuc && !st.daVe) { this._ve(null); return; }
        if (st.ldGhiDiemCho) this._pollLienDau(st, w, now);
        return;
      }
      this._pollLienDau(st, w, now);
      this._capNhatHud();
      return;
    }
    if (st.pha === "xong") {
      this._capNhatHud();
      if (st.raLuc && now >= st.raLuc && !st.daVe) this._ve(null);
      return;
    }
    if (!st.bot) { this._capNhatHud(); return; }
    if (st.pha === "cb" && now - st.t0 >= st.prepMs) {
      st.pha = "dau";
      st.tDau0 = st.t0 + st.prepMs;
      if (w.tk) w.tk.hoa = false;
      if (this.api && this.api.msg) this.api.msg("Trận đấu bắt đầu!", "#7dff8a");
    }
    if (!w.player || w.player.hp <= 0 || st.playerChet) {
      this._ketThuc(1 - st.ben, "Bạn đã bị hạ");
      return;
    }
    if (!st.bot.alive || st.bot.hp <= 0) {
      this._ketThuc(st.ben, "Đối thủ đã bị hạ");
      return;
    }
    if (st.pha === "dau" && now - st.tDau0 >= st.fightMs) {
      const rMe = w.player.hpMax > 0 ? w.player.hp / w.player.hpMax : 0;
      const rBot = st.bot.hpMax > 0 ? st.bot.hp / st.bot.hpMax : 0;
      if (Math.abs(rMe - rBot) < 1e-6) this._ketThuc(-1, "Hết giờ — hai bên hòa");
      else if (rMe > rBot) this._ketThuc(st.ben, "Hết giờ — thắng theo tỉ lệ sinh lực");
      else this._ketThuc(1 - st.ben, "Hết giờ — thua theo tỉ lệ sinh lực");
      return;
    }
    this._capNhatHud();
  },

  chet() {
    if (!this.laTo() || !this.st || this.st.pha === "xong") return;
    if (this.st.ldRoom) return;
    this.st.playerChet = true;
    this._ketThuc(1 - this.st.ben, "Bạn đã bị hạ");
  },

  roiNgay() {
    if (!this.st) return;
    this._ve("Đã rời sân lôi đài");
  },

  thoat() {
    this._xoaHud();
    this.st = null;
    this.w = null;
    this.veCho = null;
    this.autoTruoc = null;
    this.tuZ = null;
  },

  _ketThuc(thang, lyDo) {
    const st = this.st, w = this.w;
    if (!st || st.pha === "xong") return;
    st.pha = "xong";
    if (w && w.tk) { w.tk.hoa = true; w.mis = []; }
    dongBang(w, w && w.player);
    dongBang(w, st.bot);
    st.raLuc = Date.now() + 6000;
    const tenMinh = (this.api && this.api.ten && this.api.ten()) || (w && w.hero && w.hero.name) || "Bạn";
    const tenBot = (st.bot && st.bot.name) || "Đối thủ";
    const meSong = !!(w && w.player && w.player.hp > 0 && !st.playerChet);
    const botSong = !!(st.bot && st.bot.alive && st.bot.hp > 0);
    const kq = {
      thang,
      lyDo,
      ds: [
        [tenMinh, st.ben, botSong ? 0 : 1, meSong ? "Còn trụ" : "Bị hạ"],
        [tenBot, 1 - st.ben, meSong ? 0 : 1, botSong ? "Còn trụ" : "Bị hạ"],
      ],
    };
    if (this.api && this.api.ketQua) {
      this.api.ketQua(kq, { che: 1, ve: st.ve, ra: st.raLuc, ten: tenMinh });
    }
    this._capNhatHud();
  },

  _ve(cau) {
    const st = this.st;
    if (!st || st.daVe) return;
    st.daVe = true;
    st.ldCho = st.ldChoDi = null;
    const ve = st.ve;
    const ldRoom = st.ldRoom;
    this._xoaHud();
    this.st = null;
    this.w = null;
    try {
      if (ldRoom) {
        Promise.resolve(this.api && this.api.ldCall && this.api.ldCall({ viec: "roi", id: ldRoom })).catch(() => {});
      } else {
        Promise.resolve(this.api && this.api.roi && this.api.roi()).catch(() => {});
      }
    } catch {}
    if (this.api && this.api.veVe) this.api.veVe(ve, cau);
  },

  _veHud() {
    if (typeof document === "undefined" || this._hud) return;
    const el = document.createElement("div");
    el.style.cssText = "position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:900;display:flex;align-items:center;gap:10px;padding:6px 12px;border-radius:6px;background:rgba(12,14,18,0.85);border:1px solid rgba(255,215,120,0.4);color:#f3ead2;font:13px/1.3 sans-serif;pointer-events:auto";
    const txt = document.createElement("span");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "Rời sân";
    btn.setAttribute("aria-label", "Rời sân");
    btn.style.cssText = "padding:3px 9px;border-radius:4px;border:1px solid #d4a64a;background:#3a2b12;color:#ffe69b;cursor:pointer;font-size:12px";
    btn.onclick = () => this.roiNgay();
    el.append(txt, btn);
    document.body.appendChild(el);
    this._hud = txt;
    this._roiBtn = el;
    this._capNhatHud();
  },

  _capNhatHud() {
    if (!this._hud || !this.st || !this.w) return;
    const st = this.st, w = this.w, now = Date.now();
    let trangThai = "Đang tải đối thủ...";
    if (st.pha === "cb") trangThai = `Chuẩn bị · ${fmtSec(st.prepMs - (now - st.t0))}`;
    else if (st.pha === "dau") trangThai = `Thi đấu · ${fmtSec(st.fightMs - (now - st.tDau0))}`;
    else if (st.pha === "xong") trangThai = `Kết thúc · về sau ${fmtSec(st.raLuc - now)}`;
    const meHp = w.player && w.player.hpMax > 0 ? Math.max(0, Math.round((w.player.hp / w.player.hpMax) * 100)) : 0;
    const botHp = st.bot && st.bot.hpMax > 0 ? Math.max(0, Math.round((st.bot.hp / st.bot.hpMax) * 100)) : 100;
    if (st.ldRoom) {
      const cheDo = st.ldTinhHang ? "Tính hạng" : "Luyện tập";
      const tenDich = (st.bot && st.bot.name) || "Đối thủ";
      this._hud.textContent = `Liên Đấu · ${cheDo} · ${trangThai} · Bạn ${meHp}% vs ${tenDich} ${botHp}%`;
    } else {
      this._hud.textContent = `Lôi đài 1vs1 · ${trangThai} · Bạn ${meHp}% vs Bot ${botHp}%`;
    }
  },

  _xoaHud() {
    if (this._roiBtn && this._roiBtn.parentNode) this._roiBtn.parentNode.removeChild(this._roiBtn);
    this._hud = null;
    this._roiBtn = null;
  },
};
