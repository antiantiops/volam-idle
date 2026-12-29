async () => {
  const {world:w, hero:h} = window.VL || {}, p = w?.player;
  const dummy = w?.mobs?.find(x => x.dummy);
  if (!p || !h || !dummy) return {missing:{player:!p, hero:!h, dummy:!dummy}};
  const ids = [1881,1887,1891,1896,1905,1909,1910,1911,1885,1894];
  const out = {}, x = p.x, y = p.y, mobs = w.mobs, random = Math.random;
  const missiles = 'mis';
  const fields = b => b && typeof b === 'object' ? Object.fromEntries(Object.entries(b).filter(([,v]) => typeof v === 'number').slice(0,12)) : b;
  try {
    h.lvl = 180;
    h.skills ??= {};
    h.books ??= {};
    for (const id of ids) {
      const s = w.skDef(id);
      if (!s) { out[id] = {missing:'skill'}; continue; }
      h.skills[id] = s.max || s.maxLevel || 20;
      if(s.exp===1 && !h.books.includes(id)) h.books.push(id);
    }
    w.refreshStats(false);
    for (const id of ids) {
      if (out[id]) continue;
      try {
        Object.assign(p,{x,y,mp:50000,mpMax:50000,cd:{},buffs:new Map(),cast:null});
        const e = Object.assign({...dummy},{x:x+18,y,dummy:false,alive:true,dead:false,kind:'mob',hp:1e8,hpMax:1e8});
        w.mobs = [e];
        if (missiles) w[missiles] = [];
        p.trigCd={}; Math.random = () => id===1894 ? 0.001 : 0.1;
        if (id === 1885) w.castStart(id,20,null,[p.x+30,p.y]);
        else w.castStart(id===1894?1905:id,20,e,null);
        const started = !!p.cast;
        w.castFire();
        let peak = 0;
        if (missiles) for (let frame=0; frame<30; frame++) {
          peak = Math.max(peak,w[missiles].length);
          for (const m of w[missiles].slice()) if (!m.done) w.misStep(m,1);
          w[missiles] = w[missiles].filter(m => !m.done);
        }
        out[id] = {started,damage:1e8-e.hp,mp:50000-p.mp,cd:p.cd[id] ?? null,peak:missiles ? peak : null,dx:p.x-x,buffs:[...p.buffs.keys()]};
        if (id === 1894) Object.assign(out[id],{buff1895:fields(p.buffs.get(1895) ?? p.buffs.get('1895')) ?? null,duration:p.buffs.get(1895)?.until-w.time,cooldown:p.trigCd[1894]-w.time,expected:{duration:7,cd:30}});
      } catch (err) { out[id] = {error:String(err)}; }
      finally { if (id === 1894) Math.random = random; }
    }
  } catch (err) { out.error = String(err); }
  finally { w.mobs = mobs; Math.random=random; }
  return {missiles:missiles ?? null,skills:out};
}
