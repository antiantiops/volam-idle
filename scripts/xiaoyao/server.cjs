'use strict';
const assert = require('node:assert/strict');
const DO = require('./may-chu/do.js');
const BL = require('./may-chu/nhap-ba-lang.js');
const data = require('./assets/web/skill/skills.json');
const rows = data.skills ?? data;
const f = data.factions.find(f=>f.id===12);assert.equal(f.key,"xiaoyao");
const npc = {ok:true, role:'nhap:12', zone:53};
function hero(lvl=180, sex='m') {
  return {name:'test',sex,series:4,lvl,bag:[],skills:{},equip:{},attr:{str:0,dex:0,vit:0,eng:0},slot:0,v:1,dpV:0,books:[],sachV:1};
}
function joined(lvl, sex) {
  const h = BL.join(hero(lvl,sex),f,npc);
  assert.equal(h.fac,12);
  assert.equal(h.facKey,f.key);
  assert.equal(h.dpV,1);
  DO.chuan(h);
  return h;
}
for (const sex of ['m','f']) {
  const h = joined(10,sex);
  assert.equal(h.sex,sex);
  assert.throws(() => BL.join(h,f,npc), /đã thuộc/);
}
assert.throws(() => BL.join(hero(10),f,{...npc,role:'nhap:11'}), /người tiếp nhận/);
assert.throws(() => BL.join({...hero(10),series:3},f,npc), /Ngũ hành|hệ/);
assert.throws(() => BL.join(hero(9),f,npc), /điều kiện|cấp/);

function denied(run, label) {
  let result;
  try { result = run(); }
  catch (e) {
    if (e instanceof TypeError || e instanceof ReferenceError || e instanceof RangeError || e instanceof assert.AssertionError) throw e;
    return;
  }
  assert.ok(result === false || result?.ok === false || result?.error, label);
}
const books = [[5217,1891],[5218,1910],[1125,1894],[61500,1896],[61500,1911],[61800,1901]];
const hidden = new Set(books.map(([,id]) => id));
for(const id of Object.values(f.tiers).flat()){const s=rows[id]; for(const lvl of [s.req-1,s.req,180]){const h=joined();h.lvl=lvl;h.skills[id]=99;DO.hamChieu(h);assert.equal(h.skills[id]??0,lvl<s.req?0:lvl===s.req?1:s.max,`${id} at ${lvl}`)}}
for(const id of [...hidden,1884,1886,1892,1893,1895,1897,1898,1902,1903,1908,1912,1928]){const h=joined();h.skills[id]=1;DO.hamChieu(h);assert(!h.skills[id],String(id))}
function use(h,key,id,reject=false) {
  const label = `${key}/${id} cấp ${h.lvl}`;
  h.bag = [{k:'ms:'+key,u:1,n:1,x:0,y:0}];
  const run = () => DO.lam(h,{act:'dung',u:1,chon:id});
  if (reject) {
    const bag = structuredClone(h.bag), skills = structuredClone(h.skills);
    denied(run,label);
    assert.deepEqual(h.bag,bag,label);
    assert.deepEqual(h.skills,skills,label);
  } else {
    run();
    assert.equal(h.bag.length,0,label);
  }
}
for (const [key,id] of [...books,[2424,1891],[2424,1910],[2425,1894],[61501,1896],[61501,1911],[61801,1901]]) {
  const daiThanh = [2424,2425,61501,61801].includes(key);
  const h = joined();
  if(daiThanh){use(h,key,id,true);use(h,books.find(x=>x[1]===id)[0],id)}
  use(h,key,id);
  const level = daiThanh ? 20 : 1;
  assert.equal(h.skills[id],level,`${key}/${id}`);
  DO.chuan(h);
  assert.equal(h.skills[id],level,`Chuẩn hóa ${key}/${id}`);
  use(h,key,id,true);
  use(joined(10),key,id,true);
}
