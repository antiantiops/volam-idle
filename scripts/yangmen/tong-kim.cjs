'use strict';
const fs = require('node:fs');
process.env.VL_DU_LIEU = fs.mkdtempSync('/tmp/ym-tk-');
const assert = require('node:assert/strict');
const path = require('node:path');

(async () => {
  const tk = require(path.resolve('may-chu/tong-kim.js'))._thu;
  const soBot = tk.PHAI.length;
  tk.moTran({ baoDanh: 0, soBot });
  if (!tk.D.batDau) {
    tk.D.dk.set('ym-test', { phe: 0 });
    tk.batDau(Date.now());
  }
  assert.equal(tk.D?.batDau, true);
  console.log('Khai chiến', { soBot, data: process.env.VL_DU_LIEU });
  const { P } = await require(path.resolve('may-chu/lien-dau-du-lieu.js')).napDuLieu();
  const { heroBot } = await import(path.resolve('src/game/tkbot.js'));
  const DX = require(path.resolve('assets/data/dong-xanh.json'));
  for (const phe of [0, 1]) {
    const bots = [...tk.D.bot.values()].filter(b => b.phe === phe);
    assert.equal(bots.length, soBot);
    const bot = bots.find(b => (b.fac ?? b.phai) === 'yangmen');
    assert.ok(bot, `Phe ${phe} thiếu Yangmen`);
    const fac = bot.fac ?? bot.phai;
    console.log({ phe, bots: bots.length, fac });
    for (const sex of ['m', 'f']) for (const seed of [80, 81]) {
      const h = heroBot(P, DX, fac, sex, 150, seed, null, false);
      assert.equal(h.fac, 13);
      assert.equal(h.sex, sex);
      const weapons = JSON.stringify(h.equip).match(/(?:range|melee)weapon:\d+/g) ?? [];
      const skill = seed % 2 ? 1784 : 1783;
      const pattern = seed % 2 ? /^meleeweapon:(3[1-9]|40)$/ : /^rangeweapon:(4[1-9]|50)$/;
      assert.ok(weapons.length && weapons.every(w => pattern.test(w)), `seed ${seed}: ${JSON.stringify(h.equip)}`);
      assert.ok(Object.hasOwn(h.skills, skill), `Thiếu chiêu ${skill}`);
      assert.ok(!Object.hasOwn(h.skills, 1770), 'Có chiêu 1770');
      console.log({ phe, sex, seed, id: h.fac, weapons, skill, has1770: false });
    }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
