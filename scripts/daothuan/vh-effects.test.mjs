import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';

const root=process.cwd();
const game='file://'+root+'/src/game/';
const {World}=await import(game+'world.js');
const {VoCongPack,suaVoCong}=await import(game+'vocong.js');
const {noiCapChieu}=await import(game+'rules.js');
const assets=root+'/assets/web/vocong';
const data=JSON.parse(readFileSync(assets+'/vocong.json','utf8'));
const original275=structuredClone(data.mi[275]);
const pack=new VoCongPack('',data);
const audio=new Set(readdirSync(assets,{recursive:true,withFileTypes:true})
  .filter(f=>f.isFile() && /\.(wav|mp3|ogg|m4a|webm|opus)$/i.test(f.name))
  .map(f=>f.name.split('.')[0]));
function checkSounds(actual,expected,label) {
  assert.deepEqual(actual,expected,label);
  for(const key of expected) if(key!==null) assert.ok(audio.has(key),`${label}: missing sound ${key}`);
}
for(const [ids,male,female] of [
  [[1963,1967,1969],'1b3a67c4d4','578992fccb'],
  [[1971],'1b3a67c4d4','40802e13e4'],
  [[1972],'cca2547228',null],
  [[1974,1977,1978,1979,1981,1982,1983,1985,1992],'124f014f34','52f174fc57'],
]) for(const id of ids) checkSounds(pack.sk(id).snd,[male,female],`cast ${id}`);
for(const [id,start,hit] of [
  [442,'0ffcd4e2b2','1d5d4a9a8f'],
  [446,'bb8abbb5a0','e3c77d2158'],
  [447,'0ffcd4e2b2','e3c77d2158'],
  [448,'0ffcd4e2b2','e3c77d2158'],
  [449,'a72c4f224b','1d5d4a9a8f'],
]) {
  const {snd}=pack.mi(id);
  checkSounds([snd[1],snd[3]],[start,hit],`missile ${id}`);
}
for(const [slot,spr,n] of [[1,'bbce619e1e',12],[3,'66a123dbe3',9]]) {
  const phase=pack.mi(453).a[slot];
  assert.deepEqual([phase.spr,phase.n],[spr,n],`453 phase ${slot}`);
}
assert.equal(pack.mi(445).a[1],null);
assert.equal(pack.sk(1965).ev.fly,1966);
assert.ok(original275);
assert.deepEqual(pack.mi(275),original275);
for(const [skill,state,part,spr] of [
  [1982,238,'Body','038d893ef2'],[1987,239,'Body','baeb37ef85'],
  [1991,241,'Foot','7cff4a6c1b'],[1988,242,'Body','3907535f9f'],
  [1973,243,'Head','d3c5bdad07'],[1968,244,'Head','d3c5bdad07'],[1970,244,'Head','d3c5bdad07'],
]) {
  assert.equal(pack.sk(skill).state,state,`skill ${skill}`);
  assert.deepEqual([pack.st(state).part,pack.st(state).spr],[part,spr]);
}
assert.equal(pack.st(310).spr,'7c19ea3e67');
const player={kind:'hero',hp:1,buffs:new Map(),x:0,y:0};
const world={hero:{},player,time:0,P:{vc:pack},riding:()=>false};
const states=e=>World.prototype.vcStateList.call(world,e);
player.vh310Until=10;
assert.ok(states(player).includes(310),'310 active');
world.time=11;
assert.ok(!states(player).includes(310),'310 expired');
const mob={kind:'mob',hp:1,alive:true,curse:[{id:1968,st:244,until:20},{id:1970,st:244,until:20}]};
assert.equal(states(mob).filter(id=>id===244).length,1,'duplicate mob state 244');
for(const [id,count] of [[238,35],[239,12]]) {
  const draws=[];
  const vc={st:key=>pack.st(key),draw:(_,spr,frame)=>draws.push([spr,frame])};
  const fake={P:{vc},riding:()=>false,vcStateList:()=>[id]};
  for(let dir=0;dir<8;dir++) for(const time of [0,1,10,100,1000]) {
    draws.length=0;
    fake.time=time;
    World.prototype.vcDrawStates.call(fake,{}, {...player,dir},false);
    assert.equal(draws.length,1);
    const [[spr,frame]]=draws;
    assert.equal(spr,pack.st(id).spr);
    assert.ok(Number.isInteger(frame) && frame>=dir*count && frame<(dir+1)*count,`state ${id} dir ${dir} frame ${frame}`);
    if(time===0) assert.equal(frame,dir*count);
  }
}

const {skills}=JSON.parse(readFileSync(root+'/assets/web/skill/skills.json','utf8'));
const db=noiCapChieu(suaVoCong(skills));
const nearby=[{alive:true,hp:1,x:119,y:80},{alive:true,hp:1,x:121,y:80}];
for(const mobs of [nearby,[]]) {
  const calls=[];
  const dashWorld=Object.assign(Object.create(World.prototype),{
    P:{vc:pack,skillDb:db},player:{...player,x:120,y:80},mobs,
    fire:(...args)=>calls.push(['fire',...args]),
    dashHit:(id,lv,kid,kl,e)=>calls.push(['dashHit',e]),
  });
  dashWorld.dashEnd({id:1977,lv:20});
  assert.deepEqual(calls,[
    ['fire',1988,20,{root:1977,x:120,y:80,pt:[120,80],depth:2}],
    ...mobs.map(e=>['dashHit',e]),
  ],`1977 dashEnd with ${mobs.length} mobs`);
}
