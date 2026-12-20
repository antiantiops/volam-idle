const { randomUUID } = require("node:crypto");

const CHO_SAN_SANG_MS = 30_000;
const SONG_TTL_MS = 300_000;

function layGio(now) {
  return Number.isFinite(now) ? now : Date.now();
}

function taoPhong({ batDau } = {}) {
  const phongTheoId = new Map();
  const phongTheoTk = new Map();

  function hetHan(now) {
    const t = layGio(now);
    const daXoa = [];
    for (const [id, phong] of phongTheoId) {
      if (t < phong.han) continue;
      phongTheoId.delete(id);
      for (const nhom of phong.doi) {
        for (const m of nhom) {
          if (!m.bot && phongTheoTk.get(m.taiKhoan) === id) {
            phongTheoTk.delete(m.taiKhoan);
          }
        }
      }
      daXoa.push(id);
    }
    return daXoa;
  }

  function timThanhVien(phong, tk, o) {
    if (typeof tk !== "string" || !tk || !Number.isInteger(o) || o < 0) return null;
    for (let ben = 0; ben < phong.doi.length; ben++) {
      for (const m of phong.doi[ben]) {
        if (!m.bot && m.taiKhoan === tk && m.o === o) return { ben, m };
      }
    }
    return null;
  }

  function taoGocNhin(phong, ben) {
    return {
      id: phong.id,
      che: phong.che,
      suat: phong.suat,
      pha: phong.pha,
      ben,
      doi: phong.doi.map((nhom) =>
        nhom.map((m) => (m.bot ? { bot: true } : { ten: m.ten, sanSang: m.sanSang }))
      ),
    };
  }

  function mo(keHoach, now) {
    hetHan(now);
    if (!keHoach || typeof keHoach.che !== "string" || !keHoach.che) return null;
    if (!Array.isArray(keHoach.doi) || keHoach.doi.length !== 2) return null;

    const t = layGio(now);
    const daThayTk = new Set();
    const doi = [];
    let soNguoi = 0;

    for (const nhom of keHoach.doi) {
      if (!Array.isArray(nhom) || nhom.length === 0) return null;
      const banSaoNhom = [];
      for (const m of nhom) {
        if (m && m.bot === true) {
          banSaoNhom.push({ bot: true });
          continue;
        }
        if (
          !m ||
          typeof m.taiKhoan !== "string" ||
          !m.taiKhoan ||
          !Number.isInteger(m.o) ||
          m.o < 0 ||
          typeof m.ten !== "string"
        ) {
          return null;
        }
        if (daThayTk.has(m.taiKhoan) || phongTheoTk.has(m.taiKhoan)) return null;
        daThayTk.add(m.taiKhoan);
        soNguoi++;
        banSaoNhom.push({ taiKhoan: m.taiKhoan, o: m.o, ten: m.ten, sanSang: false });
      }
      doi.push(banSaoNhom);
    }

    if (soNguoi === 0) return null;

    const id = randomUUID();
    const phong = {
      id,
      che: keHoach.che,
      suat: keHoach.suat,
      pha: "cho",
      han: t + CHO_SAN_SANG_MS,
      doi,
    };
    phongTheoId.set(id, phong);
    for (const tk of daThayTk) phongTheoTk.set(tk, id);
    return taoGocNhin(phong, -1);
  }

  function sanSang(tk, o, id, now) {
    hetHan(now);
    if (typeof id !== "string" || !id) return null;
    const phong = phongTheoId.get(id);
    if (!phong) return null;
    const tim = timThanhVien(phong, tk, o);
    if (!tim) return null;

    if (phong.pha === "cho") {
      const daSanSangTruoc = tim.m.sanSang;
      tim.m.sanSang = true;
      const tatCaSanSang = phong.doi.every((nhom) =>
        nhom.every((m) => m.bot || m.sanSang)
      );
      if (tatCaSanSang) {
        const t = layGio(now);
        if (typeof batDau === "function") {
          try {
            batDau(
              {
                id: phong.id,
                che: phong.che,
                suat: phong.suat,
                doi: phong.doi.map((nhom) =>
                  nhom.map(({ sanSang: _sanSang, ...m }) => m)
                ),
              },
              t
            );
          } catch (err) {
            tim.m.sanSang = daSanSangTruoc;
            throw err;
          }
        }
        phong.pha = "song";
        phong.han = t + SONG_TTL_MS;
      }
    }
    return taoGocNhin(phong, tim.ben);
  }

  function xem(tk, o, id, now) {
    hetHan(now);
    if (typeof id !== "string" || !id) return null;
    const phong = phongTheoId.get(id);
    if (!phong) return null;
    const tim = timThanhVien(phong, tk, o);
    if (!tim) return null;
    return taoGocNhin(phong, tim.ben);
  }

  return { mo, sanSang, xem, hetHan };
}

module.exports = { taoPhong };
