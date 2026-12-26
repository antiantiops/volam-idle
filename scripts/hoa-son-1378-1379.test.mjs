import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { World } from '../src/game/world.js';
import { kindOf, lvAttrs } from '../src/game/vocong.js';
const require = createRequire(import.meta.url);
const DO = require('../may-chu/do.js');
const { hamChieu } = DO;
const db = JSON.parse(readFileSync(new URL('../assets/web/skill/skills.json', import.meta.url))).skills;
const regular = [1347,1349,1350,1351,1354,1355,1358,1360,1370,1372,1374,1375,1376,1378,1379,1380];
const exp = [1364,1382,1365,1369,1384];
const hero = (skills, lvl = 150, fac = 10, facKey = 'huashan') => ({ lvl, fac, facKey, series: 2, skills });
for (const id of regular) {
  const req = db[id].req;
  for (const [lvl, rank] of [[req-1, undefined],[req,1],[150,db[id].max]]) {
    const h = hero({[id]:99},lvl); hamChieu(h); assert.equal(h.skills[id],rank,`${id} at ${lvl}`);
  }
}
const h = hero(Object.fromEntries([...regular,...exp,1368,1420,1421].map(id=>[id,1]))); hamChieu(h);
assert.deepEqual(Object.keys(h.skills).map(Number).sort((a,b)=>a-b), [...regular,...exp].sort((a,b)=>a-b));
assert.equal(DO.laLuyen(1370), false);
const untrained = hero({});
DO.chuan(untrained);
assert.equal(untrained.skills[1370], undefined);
const invested = hero({1370:7});
for (let i=0;i<2;i++) {
  DO.chuan(invested);
  assert.equal(invested.skills[1370], 7);
  assert.equal(DO.diemDaDung(invested), 7);
}
for (const [id,req] of [[1370,10],[1378,40],[1379,50]]) {
  assert.equal(db[id].req,req); assert.equal(db[id].max,20); assert.equal(kindOf(db[id],db),'passive');
  for (const [fac,key] of [[1,'huashan'],[10,'other']]) { const x=hero({[id]:20},150,fac,key);hamChieu(x);assert.equal(x.skills[id],undefined); }
}
for (let i=0;i<20;i++) {
  for(const key of ['meleedamagereturnmana_p','rangedamagereturnmana_p']) assert.deepEqual(db[1378].lv[key][i],[10+Math.floor(10*i/19),-1,0]);
  assert.deepEqual(db[1379].lv.manareplenish_v[i],[1+Math.floor(9*i/19),-1,0]);
  assert.deepEqual(db[1379].lv.addcoldmagic_v[i],[35+Math.floor(715*i/19),-1,0]);
}
assert.ok(!('manatoskill_enhance' in db[1379].lv));
function world(rank, mp=100, fac=10, key='huashan') {
  const w=Object.create(World.prototype), p={kind:'hero',hp:1000,hpMax:1000,mp,mpMax:100,act:'run',buffs:new Map(),dmg:[100,100],elem:{},elemMagic:{},vsSeries:{},crit:0};
  Object.assign(w,{hero:hero({1378:rank,1379:rank,1372:1},150,fac,key),player:p,dev:{},P:{skillDb:db,vc:{sk:()=>({})}},time:0,hao:[0,0],text(){},trigAuto(){}});
  return w;
}
function loss(rank, flags={}, fac=10,key='huashan') {
  const w=world(rank,100,fac,key); w.hit({kind:'mob'},w.player,{v:100,noi:true,xa:true,...flags}); return 1000-w.player.hp;
}
for(const xa of [false,true]) {assert.equal(loss(1,{xa}),90);assert.equal(loss(20,{xa}),80);}
assert.equal(loss(0),100);assert.equal(loss(20,{noi:false}),100);assert.equal(loss(20,{noi:undefined}),100);assert.equal(loss(20,{poison:true}),100);assert.equal(loss(20,{reflect:true}),100);assert.equal(loss(20,{miss:true}),0);assert.equal(loss(20,{none:true}),0);assert.equal(loss(20,{},1),100);assert.equal(loss(20,{},10,'other'),100);
const s=db[1372], src={id:1372,root:1372,lv:1}, A={physicsdamage_v:[100,0,100]}, e={series:2,res:{phys:0},curse:[]};
for(let rank=0;rank<=20;rank++) for(let mp=0;mp<=100;mp++) {
  const w=world(rank,mp);assert.equal(w.hoaK(s,src),1);assert.equal(w.hoaK({...s,phys:1},src),1);assert.equal(w.hoaK(s,{root:1354,id:1354}),1);
  const d=w.skDamage(s,A,src,e);assert.equal(d.v,100);assert.equal(d.noi,true);
  assert.deepEqual(w.handDamage(1372),world(0,mp).handDamage(1372));
}
assert.equal(world(20,100,1).hoaK(s,src),1);
console.log('hoa-son-1378-1379: 21 playable; gates, curves, direct combat and exclusions passed');
