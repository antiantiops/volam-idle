import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {World}=await import('file://'+process.cwd()+'/src/game/world.js');
const {VoCongPack,lvAttrs}=await import('file://'+process.cwd()+'/src/game/vocong.js');
const json=path=>JSON.parse(readFileSync(`${process.cwd()}/${path}`,'utf8'));
const db=json('assets/web/skill/skills.json').skills;
const pack=new VoCongPack('',json('assets/web/vocong/vocong.json'));
const noop=()=>{}, zero=()=>0, one=()=>1;
function world(skills){
  return Object.assign(Object.create(World.prototype),{
    P:{skillDb:db,vc:pack},time:0,hero:{fac:11,facKey:'wuhuntang',skills,equip:{}},
    player:{x:0,y:0,hp:100,maxHp:1000,hpMax:1000,mp:100,maxMp:1000,mpMax:1000,dmg:[100,100],ar:10000,crit:0,elem:{},elemMagic:{},enh:{},buffs:new Map(),tkBua:[],cd:{}},
    mobs:[],enemies:[],missiles:[],mis:[],traps:[],zones:[],effects:[],pets:[],npcs:[],projectiles:[],summons:[],
    mobRes:zero,serK:one,noiK:one,kyK:one,hoaK:one,
    xoayVong:noop,vongCapNhat:noop,vongKiem:noop,refreshStats:noop,riding:()=>false,fx:noop,float:noop,text:noop,sound:noop,log:noop,recalc:noop,updateStats:noop,
  });
}
function tick(w,dt){w.time+=dt;w.vcUpdate(dt);}
const random=Math.random;
try {
  for(let lv=1;lv<=20;lv++) {
    const w=world({1976:lv});
    for(const n of [2,4,5]) {tick(w,3);assert.equal(w.player.vhRage,n)}
  }
  for(const [id,cost] of [[1965,4],[1977,2],[1982,1]]) for(let lv=1;lv<=db[id].max;lv++) {
    const w=world({[id]:lv}), p=w.player;
    p.vhRage=cost-1;assert.equal(w.castPay(id,lv),false);assert.equal(p.vhRage,cost-1);assert.equal(p.mp,100);
    p.vhRage=cost;assert.equal(w.castPay(id,lv),true);assert.equal(p.vhRage,0);
  }
  const w=world({1984:20}),p=w.player;
  w.quaiVC={giat:25}; Math.random=()=>.22;
  w.buffOn(1965,20); w.giatHero({series:0},{v:10});assert.notEqual(p.act,'hurt');
  assert.equal(w.vhResist('anti_enhancehit_rate'),5);
  tick(w,2);w.giatHero({series:0},{v:10});assert.equal(p.act,'hurt');
  w.buffOn(1982,30);assert.equal(p.buffs.get(1982).lockUntil,6);assert.equal(w.giaiXau(),1);
  tick(w,1);assert.equal(w.giaiXau(),0);w.heroChoang(18);assert.ok(!p.stunUntil);
  tick(w,3);assert.equal(p.hp,100);tick(w,.4);assert.equal(p.hp,610);
  const e={},m={src:{id:1978,root:1977,lv:20}},refresh={src:{id:1985,lv:27}};
  w.vhHit(m,e,{});assert.equal(w.mobMod(e,'lifereplenish_dec_p'),17);
  tick(w,4);w.vhHit(refresh,e,lvAttrs(db[1985],27));tick(w,1);assert.equal(w.mobMod(e,'lifereplenish_dec_p'),17);
  tick(w,4);w.vhHit(refresh,e,lvAttrs(db[1985],27));assert.equal(w.mobMod(e,'lifereplenish_dec_p'),0);
  w.curseOn(e,1973,20,lvAttrs(db[1973],20));assert.equal(w.skEnhK({id:1,who:e}),.8);
  tick(w,5);assert.equal(w.skEnhK({id:1,who:e}),1);
} finally { Math.random=random; }
console.log('Vu Hon skills OK');
