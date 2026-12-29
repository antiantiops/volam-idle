// From game root: node - < /path/to/pvp.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const { taoTranNguoi } = require(path.resolve('may-chu/lien-dau-tran-nguoi.js'));
const DX = require(path.resolve('assets/data/dong-xanh.json'));

(async () => {
  const env = await require(path.resolve('may-chu/lien-dau-du-lieu.js')).napDuLieu();
  const { heroBot } = await import(path.resolve('src/game/tkbot.js'));
  const builds = ['m', 'f'].map((sex, i) => {
    const h = heroBot(env.P, DX, 'yangmen', sex, 150, 42 + i);
    h.name = i ? 'YangSpear' : 'YangBow';
    h.skills[1783 + i] = 20;
    h.oChieu.trai = 1783 + i;
    return h;
  });
  for (const side of [0, 1]) {
    const id = 1783 + side;
    const match = taoTranNguoi(env, builds);
    const hp = match.xem().doi[1 - side].hp;
    const accepted = match.lenh(side, { viec: 'chieu', id, dich: true });
    assert.equal(accepted, true, `Rejected skill ${id}`);
    let ticks = 0, observed = false, drop = 0;
    while (ticks < 720 && !(observed && drop > 0)) {
      match.buoc();
      ticks++;
      const { doi, xong } = match.xem();
      const spell = doi[side].spell;
      observed ||= spell?.id === id && spell.lv === 20;
      drop = hp - doi[1 - side].hp;
      if (xong) break;
    }
    console.log({ side, id, accepted, observed, drop, ticks });
    assert.ok(observed, `Missing skill ${id} level 20`);
    assert.ok(drop > 0, `No target damage from ${id}`);
  }
})();
