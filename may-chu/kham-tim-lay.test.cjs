'use strict';
const assert = require('node:assert/strict');
const { act } = require('./kham-tim-web-action');
const { webOreDefs, webRawDefs } = require('../src/game/kham-tim-web-catalog.js');
const rows = [1, 2, 3, 4].map(lv => ({ k:'acold', a:126, pre:1, se:-1, lv, p:[[lv * 10, lv * 10 + 9]], w:[1] }));
const balancedRows = [1, 2, 3, 4].map(lv => ({ k:'attackspeed_v', a:111, pre:1, se:-1, lv, p:[[10, 30]], w:[1] }));
const catalog = new Map([['meleeweapon:1', {t:0, gr:'xanh'}], ['ms:149', {ptc:149, cap:1, ktc:1}], ['ms:147:1', {cap:1, ktc:1}], ['qk:238', {ktc:1}], ['ms:122', {ktc:1}], ['ms:123', {ktc:1}], ['ms:124', {ktc:1}], ...webRawDefs(), ...webOreDefs(rows), ...Array.from({length:10},(_,i)=>[`ms:200:115:${i+1}`,{ptc:200,magic:115,cap:i+1,kc:1}])]);
const ids = Array.from({length:8}, (_, i) => 4 + i);
const seed = () => ({gold:100000, uN:20, equip:{}, bag:[
  {k:'meleeweapon:1',u:1,s:2,d:[['acold',10]]}, {k:'ms:149',u:2,n:1}, {k:'ms:147:1',u:3,n:1},
  ...ids.map(u => ({k:'qk:238',u,n:2,...(u === 4 ? {kbh:2} : {})})), {k:'ms:122',u:12,n:1},
]});
const body = {viec:'tach',u:1,raw:2,slot:1,extras:[]};
const h = seed();
const run = (bag, extra, roll, preview, stats = rows, defs = catalog) => act(bag, {...body,...extra}, defs, stats, 10, roll, preview);
const previewOnly = () => assert.fail('preview rolled RNG');
const balancedSeed = () => { const b=seed(); b.bag[0].d=[['attackspeed_v',20]]; return b; };
const { ORE_VALUES, sortedValueOdds } = require('./duc-do-tim');
const balanced = (bag, extra = {}, rng = previewOnly, preview = true) => act(bag, {...body,...extra}, catalog, balancedRows, 10, rng, preview);
const legacy = balancedSeed(), before = structuredClone(legacy);
assert.deepEqual(balanced(legacy).odds, require('./kham-tim-distill').distill(legacy, {u:1,raw:2}, catalog, previewOnly, true).odds);
assert.deepEqual(balanced(legacy,{crystal:3}).odds, sortedValueOdds(3010000, ORE_VALUES));
assert.notDeepEqual(balanced(legacy,{crystal:3}).odds, balanced(legacy).odds);
// 50m extras: first four 1.5m segments weighted 1/.9/.8/.7; remaining 44m weighted .6.
assert.deepEqual(balanced(legacy,{extras:[4]}).odds, sortedValueOdds(34500000, ORE_VALUES));
assert.deepEqual(balanced(legacy,{crystal:3,extras:[4]}).odds, sortedValueOdds(34515000, ORE_VALUES));
assert.throws(() => balanced(legacy,{extras:[4,4,4]}), {code:400});
assert.deepEqual(legacy,before);
const balancedMulti = balancedSeed();
balancedMulti.bag.find(it=>it.u===4).n=3;
const selected = {crystal:3,extras:[4,4]};
const quote = balanced(balancedMulti,selected);
assert.equal(quote.fee,5000);
const result = balanced(balancedMulti,selected,()=>.01,false);
assert.equal(result.level,quote.odds.findIndex(p=>p>=.01)+1);
assert.deepEqual(balancedMulti.bag.find(it=>it.u===21),{k:`ms:200:115:${result.level}`,n:1,u:21,x:undefined,y:undefined,kbh:2});
assert.equal(balancedMulti.gold,95000);
assert.equal(balancedMulti.bag.find(it=>it.u===4).n,1);
assert.ok(!balancedMulti.bag.some(it=>[1,2,3].includes(it.u)));
assert.deepEqual(h, seed());
const absentCrystal = seed();
assert.notDeepEqual(run(absentCrystal,{},previewOnly,true).odds,run(absentCrystal,{crystal:3},previewOnly,true).odds);
assert.deepEqual(absentCrystal,seed());
const even = seed();
even.bag[0].d.push(['acold',20]);
even.bag[1].k='ms:ht-raw:2:1';
const evenRows = [{...rows[1],pre:0,se:2}];
const evenDefs = new Map([...catalog,...webOreDefs(evenRows)]);
const wrongSeries = structuredClone(even);
assert.throws(() => run(even,{slot:2},previewOnly,true,evenRows,evenDefs),{code:400});
assert.deepEqual(even,wrongSeries);
even.bag[1].k='ms:ht-raw:2:2';
assert.equal(run(even,{slot:2},previewOnly,true,evenRows,evenDefs).slot,2);
const rawIds = ['ms:149', ...Array.from(webRawDefs(), ([k]) => k)];
const shop = require('../src/game/ky-tran-cac-hang.json').find(section => section.n === 'Bảo Thạch').hang;
assert.deepEqual(shop.filter(item => rawIds.includes(item.k)).map(item => item.k).sort(), rawIds.slice().sort());
assert.ok(shop.filter(item => rawIds.includes(item.k)).every(item => item.gia === 40));
assert.ok(shop.some(item => item.k === 'ms:122' && item.gia === 2));
assert.ok(shop.some(item => item.k === 'ms:123' && item.gia === 4));
assert.ok(shop.some(item => item.k === 'ms:124' && item.gia === 10));
assert.ok(!shop.some(item => ['ms:147:5','ms:147:6'].includes(item.k)));
const lockedRaw = seed(); lockedRaw.bag[1].kbh = 2;
const lockedRawBefore = structuredClone(lockedRaw);
run(lockedRaw,{},previewOnly,true);
assert.deepEqual(lockedRaw,lockedRawBefore);
const lockedRawCommit = seed(); lockedRawCommit.bag[1].kbh = 2;
run(lockedRawCommit,{},()=>0,false);
assert.equal(lockedRawCommit.bag.find(item => item.u === 21).kbh,2);
const badRawLock = seed(); badRawLock.bag[1].kbh = 1;
assert.throws(() => run(badRawLock,{},previewOnly,true), {code:400});
for (const invalid of [{extras:[4,4,4]},  {extras:[...ids,12]}, {extras:Array(1)}, {extras:[2]}, {extras:[3]}, {extras:[99]}, {extras:[true]}, {extras:[4],additive:12}, {raw:3}, {crystal:2}]) {
  assert.throws(() => run(h,invalid,previewOnly,true), {code:400});
  assert.deepEqual(h,seed());
}
const xuSeed = seed(); xuSeed.bag.push({k:'ms:123',u:30,n:1,kbh:2});
const xuBody = {...body,viec:'tach',extras:[30]};
assert.equal(act(xuSeed,xuBody,catalog,rows,10,previewOnly,true).odds[3],1);
assert.equal(xuSeed.bag.find(it=>it.u===30).n,1);
const xuCommit = seed(); xuCommit.bag.push({k:'ms:123',u:30,n:1,kbh:2});
assert.equal(act(xuCommit,xuBody,catalog,rows,10,()=>1,false).level,4);
assert.ok(!xuCommit.bag.some(it=>it.u===30));
assert.equal(xuCommit.bag.find(it=>it.u===21).kbh,2);
for (const badLock of [1,3,true]) {
  const bad = seed(); bad.bag.push({k:'ms:123',u:30,n:1,kbh:badLock});
  assert.throws(() => act(bad,xuBody,catalog,rows,10,previewOnly,true), {code:400});
}
for (const flag of ['dt','temporary']) {
  const locked = seed(); locked.bag[3][flag] = true;
  assert.throws(() => run(locked,{extras:[4]},previewOnly,true), {code:400});
}
const equipped = seed(); equipped.equip.test = equipped.bag[3];
assert.throws(() => run(equipped,{extras:[4]},previewOnly,true), {code:400});
assert.equal(run(h,{extras:[4,4]},previewOnly,true).odds[3],1);
assert.deepEqual(h, seed());
assert.equal(run(h,{extras:[4,4]},()=>1,false).level,4);
assert.equal(h.bag.find(it=>it.u===21).k,'ms:ht-stone:1:2:acold:4');
assert.equal(h.bag.find(it=>it.u===21).kbh,2);
assert.ok(!h.bag.some(it=>it.u===4));
const remain = seed();
assert.equal(run(remain,{extras:[4]},previewOnly,true).odds[3],1);
assert.deepEqual(remain,seed());
assert.equal(run(remain,{extras:[4]},()=>1,false).level,4);
assert.equal(remain.bag.find(it=>it.u===4).n,1);
assert.throws(() => run(seed(),{extras:[4,4,4]},previewOnly,true), {code:400});
const oneUnit = seed(); oneUnit.bag[3].n = 1;
assert.throws(() => run(oneUnit,{extras:[4,4]},previewOnly,true), {code:400});
const full = seed();
assert.equal(run(full,{extras:ids},previewOnly,true).odds[3],1);
assert.deepEqual(full,seed());
assert.equal(run(full,{extras:ids},()=>1,false).level,4);
assert.ok(ids.every(u=>full.bag.find(it=>it.u===u).n===1));
const fail = seed(); fail.bag[0].d[0][1]=60;
const grade6 = {...rows[3],lv:6,p:[[60,69]]};
const failCatalog = new Map([...catalog,...webOreDefs([grade6])]);
// Native ID 126 has 500k BASE_VALUE at lv6; even with a dew, grade 6 costs 11.314m.
assert.equal(run(fail,{extras:[12]},previewOnly,true,[grade6],failCatalog).odds.every(p=>p===0),true);
assert.equal(run(fail,{extras:[12]},()=>0,false,[grade6],failCatalog).ok,0);
assert.equal(fail.gold,95000);
assert.ok(!fail.bag.some(it=>it.u===1 || it.u===2 || it.u===12));
