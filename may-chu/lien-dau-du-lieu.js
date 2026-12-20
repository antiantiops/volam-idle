const path = require("node:path");
const { readFile } = require("node:fs/promises");
const { pathToFileURL } = require("node:url");

const LIEN_DAU_ZONE_ID = 3397;
const noop = () => {};

async function napDuLieu(root = path.resolve(__dirname, "..")) {
  const rootDir = path.resolve(root);
  const readJson = async (relPath) => {
    const absPath = path.resolve(rootDir, relPath);
    const raw = await readFile(absPath, "utf8");
    return JSON.parse(raw);
  };
  const modUrl = (relPath) => pathToFileURL(path.resolve(rootDir, relPath)).href;

  const [
    { World },
    { GameMap },
    { ItemDB },
    { FxPack },
    { VoCongPack, suaVoCong },
    { noiCapChieu, datLuyen },
  ] = await Promise.all([
    import(modUrl("src/game/world.js")),
    import(modUrl("src/game/map.js")),
    import(modUrl("src/game/itemdb.js")),
    import(modUrl("src/game/fx.js")),
    import(modUrl("src/game/vocong.js")),
    import(modUrl("src/game/rules.js")),
  ]);

  const [, maps, chr, skills, fxMeta, vcMeta, phiPhongSkills] = await Promise.all([
    ItemDB.load(readJson),
    readJson("assets/web/map/map.json"),
    readJson("assets/data/char.json"),
    readJson("assets/web/skill/skills.json"),
    readJson("assets/web/fx/fx.json"),
    readJson("assets/web/vocong/vocong.json"),
    readJson("src/game/phi-phong-skills.json"),
  ]);

  const zone = Array.isArray(maps?.zones) ? maps.zones.find((z) => z && z.id === LIEN_DAU_ZONE_ID) : null;
  if (!zone) throw new Error(`Khong tim thay zone ${LIEN_DAU_ZONE_ID} trong assets/web/map/map.json`);

  const mapKey = zone.map;
  const mapMeta = mapKey && maps.maps ? maps.maps[mapKey] : null;
  if (!mapMeta) throw new Error(`Khong tim thay metadata ban do '${mapKey}' cho zone ${LIEN_DAU_ZONE_ID}`);

  const jmoKey = zone.jmo || mapMeta.jmo;
  const jmo = jmoKey && maps.jmo ? maps.jmo[jmoKey] : null;
  if (!jmo || !jmo.obs) throw new Error(`Khong tim thay JMO '${jmoKey}' cho zone ${LIEN_DAU_ZONE_ID}`);

  const map = new GameMap(mapKey, mapMeta, jmo, null, maps);
  if (!map.grid) throw new Error(`Ban do '${mapKey}' thieu luoi vat can (grid)`);

  const factions = skills?.factions;
  if (Array.isArray(factions) && !factions.some((f) => f && (f.id === 10 || f.key === "huashan"))) {
    factions.push({
      id: 10,
      key: "huashan",
      n: "Hoa Sơn phái",
      series: 2,
      camp: 3,
      campVi: "trung lập",
      nhap: 1,
      skills: [1347, 1372],
      tiers: { 10: [1347, 1372] },
      books: {},
    });
  }
  const skillDb = noiCapChieu(suaVoCong(skills?.skills));
  datLuyen(skillDb, factions);

  const P = {
    maps,
    chr,
    factions,
    skillDb,
    fx: new FxPack(fxMeta, {}),
    vc: new VoCongPack("assets/web/vocong/", vcMeta),
    jx: { look: () => null },
    audio: { play: noop, npc: noop, missile: noop },
  };
  P.vc.napPhiPhong(phiPhongSkills);

  return { World, map, zone, P };
}

module.exports = { napDuLieu };
