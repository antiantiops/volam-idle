const TILE = 768;
const sourceCache = new WeakMap();
const cacheJobs = [];
let cacheScheduled = false;
const objectCache = new WeakMap();
let reducedMotion;
const frostIds = new Set([84,85,87,97,107,120,124,128,131,180,181,185,187,188,189,190,198,199,226,229,230,236,248,249,250,260,273,278,279]);
const foliageIds = new Set([0,1,2,3,4,5,19,21,23,26,27,28,43,44,49,50,52,53,54,55,56,57,58,60,61,62,63,64,66,67,68,69,73,76,77,82,86,90,91,92,93,94,98,100,101,118,119,121,122,123,129,130,132,133,136,139,148,149,170,173,200,204,205,208,209,210,211,212,213,231,252,258,261,265,266,267,268,269,270,271,272,276,277,296,309,312,313,315,317,318,319,320,328,331,332,333,334,335,336,337,338,339,340,341,342,343,344,345]);
const capIds = new Set([9,11,12,14,15,16,20,22,24,45,47,48,51,65,70,71,72,74,75,88,89,140,147,253,264,314,327]);
const plaza = [[6983,4020],[7443,3791],[7895,3927],[7828,3982],[7933,4010],[7438,4258]];
const stairFlights = [[6977,4148,7034,4176],[7054,4185,7128,4224],[7138,4228,7205,4263]];

function hash(x, y) {
  let n = (Math.imul(x | 0, 0x1f123bb5) ^ Math.imul(y | 0, 0x5f356495)) | 0;
  n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
  n = Math.imul(n ^ (n >>> 12), 0x297a2d39);
  return ((n ^ (n >>> 15)) >>> 0) / 4294967295;
}
function smooth(a,b,v) { v=Math.max(0,Math.min(1,(v-a)/(b-a))); return v*v*(3-2*v); }
function noise(x,y,step) {
  const gx=Math.floor(x/step), gy=Math.floor(y/step), fx=smooth(0,1,x/step-gx), fy=smooth(0,1,y/step-gy);
  const a=hash(gx,gy), b=hash(gx+1,gy), c=hash(gx,gy+1), d=hash(gx+1,gy+1);
  return (a+(b-a)*fx)*(1-fy)+(c+(d-c)*fx)*fy;
}
function inside(x,y) {
  let yes=false;
  for(let i=0,j=plaza.length-1;i<plaza.length;j=i++) {
    const a=plaza[i],b=plaza[j];
    if(((a[1]>y)!==(b[1]>y))&&(x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])) yes=!yes;
  }
  return yes;
}
function edgeDistance(x,y) {
  let d=Infinity;
  for(let i=0;i<plaza.length;i++) {
    const a=plaza[i],b=plaza[(i+1)%plaza.length], dx=b[0]-a[0],dy=b[1]-a[1];
    const t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)));
    d=Math.min(d,Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy));
  }
  return d;
}
function snowAmount(x,y) {
  const signed=edgeDistance(x,y)*(inside(x,y)?1:-1);
  const perturbed=signed+(noise(x,y,45)-.5)*60+(noise(x,y,19)-.5)*20;
  const rolloff=1-smooth(0,300,Math.max(0,-perturbed));
  const ground=(.78+.20*smooth(.59,.79,noise(x,y,64)))*rolloff;
  const field=(4*noise(x,y,256)+2*noise(x,y,128)+noise(x,y,64))/7;
  const outside=1-smooth(0,340,Math.max(0,-signed));
  const drift=smooth(.41,.59,field+(noise(x+43,y-71,37)-.5)*.16)*outside*.68;
  const worldCoat=.35+.34*smooth(.28,.73,field);
  return Math.max(ground,drift,worldCoat)+.035*(.5-noise(x,y,8));
}
function gradeAndSnow(ctx,w,h,tx,ty,o) {
  const im=ctx.getImageData(0,0,w,h), p=im.data, step=4;
  const frosted=!!o&&frostIds.has(o.i), foliage=!!o&&foliageIds.has(o.i), cap=!!o&&capIds.has(o.i);
  const originY=o&&(o.i===187||o.i===188||o.i===189||o.i===190)?3554:o?.y;
  const cols=tx==null?0:Math.ceil(w/step)+1, rows=tx==null?0:Math.ceil(h/step)+1, field=tx==null?null:new Float32Array(cols*rows);
  const sx=tx==null?0:Math.floor(tx*TILE/step), sy=ty==null?0:Math.floor(ty*TILE/step);
  if(field) for(let gy=0;gy<rows;gy++) for(let gx=0;gx<cols;gx++) field[gy*cols+gx]=snowAmount((sx+gx)*step,(sy+gy)*step);
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
    const i=(y*w+x)*4, r=p[i],g=p[i+1],b=p[i+2];
    if(p[i+3]) {
      const neutral=(r+g+b)/3, chroma=.55, dim=1;
      p[i]=neutral+(r-neutral)*chroma-dim;
      p[i+1]=neutral+(g-neutral)*chroma-dim+1;
      p[i+2]=neutral+(b-neutral)*chroma-dim+5;
      if(field) {
        const originalLum=.2126*r+.7152*g+.0722*b;
        const fx=x/step, fy=y/step, ax=Math.floor(fx), ay=Math.floor(fy), u=fx-ax,v=fy-ay;
        const a=field[ay*cols+ax], bb=field[ay*cols+ax+1], c=field[(ay+1)*cols+ax], d=field[(ay+1)*cols+ax+1];
        const raw=(a+(bb-a)*u)*(1-v)+(c+(d-c)*u)*v;
        let coverage=smooth(.37,.70,raw)*(.20+.66*smooth(22,170,originalLum));
        const water=g>r+16&&g>b+4, voidPixel=originalLum<22;
        const protection=water||voidPixel?0:1;
        // Three traced stair flights: suppress blanket coat, then coat tread bands only.
        const wx=sx*step+x, wy=sy*step+y;
        for(const [x0,y0,x1,y1] of stairFlights) {
          const dx=x1-x0, dy=y1-y0, along=((wx-x0)*dx+(wy-y0)*dy)/(dx*dx+dy*dy);
          const h=(wy-y0)-.52*(wx-x0);
          if(along>=-.04&&along<=1.04&&h>=-2&&h<=27) {
            const ends=smooth(-.04,.08,along)*(1-smooth(.92,1.04,along));
            const t1=smooth(1,3,h)*(1-smooth(8,10,h)), t2=smooth(11,13,h)*(1-smooth(18,20,h)), t3=smooth(21,23,h)*(1-smooth(28,30,h));
            const tread=Math.max(t1,t2,t3);
            coverage=Math.max(smooth(.48,.52,raw)*.08,Math.max(0,raw)*tread*ends*.98);
          }
        }
        coverage*=protection;
        if(coverage>0) {
          const rim=smooth(.26,.72,coverage), alpha=Math.min(.88,coverage*.90), texture=.78+.22*originalLum/255;
          const snowR=181+(238-181)*rim, snowG=201+(245-201)*rim, snowB=223+(252-223)*rim;
          p[i]=p[i]*(1-alpha)+snowR*texture*alpha; p[i+1]=p[i+1]*(1-alpha)+snowG*texture*alpha; p[i+2]=p[i+2]*(1-alpha)+snowB*texture*alpha;
        }
      }
      if(frosted||foliage||cap) {
        const worldX=o.x+x, worldY=o.y+y;
        const fbm=(4*noise(worldX,worldY,48)+2*noise(worldX+17,worldY-29,24)+noise(worldX-11,worldY+7,12))/7;
        const luminance=(.2126*r+.7152*g+.0722*b)/255;
        const grooves=smooth(.025,.38,luminance), top=1-smooth(0,300,worldY-originY);
        const alphaMask=p[i+3]/255;
        const amount=(foliage
          ?Math.min(.72,1.28*smooth(.27,.64,fbm)*smooth(.18,.47,luminance)*(1-smooth(.45,.92,luminance))*(.22+.78*top))
          :cap
            ?Math.min(.46,Math.max(0,(fbm-.26)*.90*grooves*(.78+.22*top)*(1-smooth(42,110,y))))
            :Math.min(.67,1.02*smooth(.27,.67,fbm)*grooves*(.78+.22*top)))*alphaMask;
        const gradedR=p[i],gradedG=p[i+1],gradedB=p[i+2];
        p[i]=gradedR+(232-gradedR)*amount; p[i+1]=gradedG+(241-gradedG)*amount; p[i+2]=gradedB+(250-gradedB)*amount;
      }
    }
  }
  ctx.putImageData(im,0,0);
}
function canvasFor(image,tx,ty,o) {
  const w=image?.width,h=image?.height;
  if(!image||!w||!h||w*h>16_000_000) return null;
  const c=document.createElement('canvas'); c.width=w;c.height=h;
  const ctx=c.getContext('2d',{willReadFrequently:true});
  if(!ctx) return null;
  try { ctx.drawImage(image,0,0,w,h);gradeAndSnow(ctx,w,h,tx,ty,o); }
  catch { return null; }
  return c;
}
function cached(image,entry,key,tx,ty,o) {
  if(entry.has(key)) return entry.get(key);
  entry.set(key,image);
  cacheJobs.push({image,key,tx,ty,o,entry});
  if(!cacheScheduled) {
    schedule();
  }
  return image;
}
function schedule() {
  cacheScheduled=true;
  if(globalThis.requestIdleCallback) globalThis.requestIdleCallback(runCacheJob,{timeout:200});
  else setTimeout(runCacheJob,0);
}
function runCacheJob() {
  cacheScheduled=false;
  const job=cacheJobs.shift(); if(!job)return;
  const c=canvasFor(job.image,job.tx,job.ty,job.o); if(c) job.entry.set(job.key,c);
  if(cacheJobs.length&&!cacheScheduled) schedule();
}
/** Return graded, world-continuous ground tile canvas; fall back to source on unsupported/readback failure. */
export function winterGround(image,x,y) {
  if(!image||!Number.isFinite(x)||!Number.isFinite(y)) return image;
  const tx=Math.floor(x/TILE),ty=Math.floor(y/TILE);
  let entry=sourceCache.get(image);
  if(!entry) sourceCache.set(image,entry=new Map());
  const key=`${tx},${ty}`;
  return cached(image,entry,key,tx,ty,null);
}

/** Grade Ba Lăng static environment; only tagged roof sprites receive snow. */
export function winterObject(image,o) {
  if(!image||!o||!Number.isFinite(o.i)||!Number.isFinite(o.x)||!Number.isFinite(o.y)) return image;
  const key=frostIds.has(o.i)||foliageIds.has(o.i)||capIds.has(o.i)?`${o.i}:${o.x}:${o.y}:${image.width}x${image.height}`:'env';
  let variants=objectCache.get(image);
  if(!variants) objectCache.set(image,variants=new Map());
  return cached(image,variants,key,null,null,o);
}

/** Draw three batched, capped snow layers after world bodies and before UI. */
export function winterFlakes(ctx,time,cam,vw,vh) {
  if(!ctx||!cam||!Number.isFinite(time)||!Number.isFinite(vw)||!Number.isFinite(vh)||vw<=0||vh<=0||vw*vh>16_000_000) return;
  if(reducedMotion===undefined) reducedMotion=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
  if(reducedMotion?.matches) return;
  const count=Math.min(420,Math.max(24,Math.ceil(vw*vh/5200))), t=time;
  const cx=Number(cam.x)||0, cy=Number(cam.y)||0;
  for(let layer=0;layer<3;layer++) {
    const speed=.18+layer*.19, radius=.7+layer*.55;
    ctx.beginPath();
    for(let i=0;i<count;i++) {
      const seed=i+layer*count, x=((hash(seed,1)*vw-t*(8+layer*6)+cx*.018*(layer+1))%vw+vw)%vw;
      const y=((hash(seed,2)*vh+t*(22+layer*27)+cy*.014*(layer+1))%vh+vh)%vh;
      ctx.moveTo(x+radius,y);ctx.arc(x,y,radius,0,Math.PI*2);
    }
    ctx.fillStyle=`rgba(238,245,252,${.18+speed*.28})`;ctx.fill();
  }
}
