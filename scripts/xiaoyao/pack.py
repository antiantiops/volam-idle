import hashlib, json, struct, subprocess
from pathlib import Path

web = Path('assets/web')
files = [web / p for p in ('skill/skills.json','vocong/vocong.json','icon/skill-icons.json')]
catalog, pack, icons = docs = [json.loads((Path('baseline') / p).read_bytes()) for p in files]
levels = json.loads(Path('levels.json').read_bytes())
assert len(levels) == 30 and all(k.isdecimal() for k in levels)

def rows(name, col, ids):
    result = {}
    for line in Path(f'sv/settings/{name}.txt').read_bytes().split(b'\n')[1:]:
        row = [b''] + line.rstrip(b'\r').split(b'\t')
        if len(row) > col and row[col].strip().isdigit():
            key = str(int(row[col]))
            if key in ids:
                assert key not in result, (name, key)
                result[key] = row
    assert result.keys() == set(ids), (name, set(ids)-result.keys())
    return result

def vi(raw):
    return subprocess.check_output(['iconv','-f','TCVN','-t','UTF-8'],input=raw).decode().strip()

out = {}
def fx(raw, kind):
    if not raw:
        return None
    ext = '.spr' if kind == 'spr' else '.wav'
    data = Path('fx/'+raw.hex()+ext).read_bytes()
    key = hashlib.sha256(data).hexdigest()[:10]
    path = web / 'vocong' / kind / (key+ext)
    if kind == 'spr':
        assert data[:3] == b'SPR', raw
        w,h,cx,cy,n,colors,dirs,interval = struct.unpack_from('<8H',data,4)
        meta = {'from':raw.decode('gbk'),'w':w,'h':h,'cx':cx,'cy':cy,'n':n,'dirs':dirs,'interval':interval,'blend':'alpha'}
    else:
        assert data[:4] == b'RIFF' and data[8:12] == b'WAVE', raw
        meta = key+ext
    if key in pack[kind]:
        if path in out:
            assert out[path] == data
        else:
            old = pack[kind][key]
            assert old == meta or (kind == 'spr' and all(old.get(k)==v for k,v in meta.items() if k!='from')), (key,old,meta)
            return key
    else:
        pack[kind][key] = meta
    out[path] = data
    return key

tiers = {10:[1881,1905,1882,1906],20:[1883],30:[1885,1907],40:[1887,1909],50:[1888],60:[1889,1890]}
books = {90:[1891,1910],120:[1894],150:[1896,1911],180:[1901]}
req = {i:l for group in (tiers,books) for l,ids in group.items() for i in ids}
assert len(req)==18 and set(map(str,req)) <= levels.keys()
assert not any(f['id']==12 or f['key']=='xiaoyao' for f in catalog['factions'])
catalog['factions'].append(dict(id=12,key='xiaoyao',n='Tiêu Dao',series=4,rank=98,camp=3,campVi='trung lập',sex='both',minLevel=10,nhap=1,skills=list(req),tiers={str(l):ids for l,ids in tiers.items()},books={str(l):ids for l,ids in books.items()}))
source = rows('skills',3,levels)
mis = {}
for k,r in source.items():
    assert k not in catalog['skills'] and k not in pack['sk'], k
    def c(i): return int(r[i].strip() or 0)
    i = int(k)
    common = dict(n=vi(r[1]),style=c(5),state=c(10),aura=c(12),radius=c(15),base=c(24),anim=c(25),melee=c(27),wait=c(28),phys=c(34),series=c(69))
    target = dict(only=c(35),enemy=c(36),ally=c(37),self=c(38))
    ev = {name:c(j+1) for name,j in [('start',44),('fly',46),('collide',49),('vanish',51)] if c(j)}
    child = c(21)
    if i == 1885:
        assert child == 537
        child = 1886  # Native startup skill carries missile 537.
    lv = {}
    for j in range(1,len(levels[k])+1):
        attrs = levels[k][str(j)]
        assert j==1 or attrs.keys()==lv.keys()
        for name,triple in attrs.items():
            assert isinstance(triple,list) and len(triple)==3
            lv.setdefault(name,[]).append(triple)
    catalog['skills'][k] = dict(id=i,**common,prop=vi(r[2]),attrib=c(4),desc='',script='',lv=lv,target=target,missileN=c(23),missileLevel=c(22),cost=dict(type=c(30),v=c(31)),sub=dict(child=child,start=0,fly=0,collide=0,vanish=0) | ev,req=req.get(i,c(53)),max=c(54),eqt=c(55),horse=c(56),exp=1 if i == 1910 else c(68))  # Web book marker only; no XP table.
    s = pack['sk'][k] = dict(**common,form=c(20),gen=c(17),genData=c(18),num=c(23),kidLv=c(22),tpc=c(32),useAR=c(43),byMis=c(42),lr=c(13),shadow=c(14),evLv=c(26),doHurt=c(57),p=[c(59),c(61)],tgt=target,pre=fx(r[7],'spr'),snd=[fx(raw,'snd') for raw in r[8:10]],ev=ev)
    if child:
        s['mis' if s['base'] else 'kid'] = child
        if s['base'] and str(child) not in pack['mi']:
            mis.setdefault(str(child),s['n'])
    if i in req:
        assert k not in icons['skills'], k
        filename = f'td-{i}.png'
        data = (Path('icons') / filename).read_bytes()
        assert data.startswith(b'\x89PNG\r\n\x1a\n')
        icons['skills'][k] = 'skill/'+filename
        out[web/'icon'/'skill'/filename] = data

for k,r in rows('missles',1,mis).items():
    names = 'move follow colFollow h colR range dmgR dmgInt life speed zs za loop subLoop subStart subStop destroy colVanish slow friend explode miss multi'.split()
    fields = [*range(3,19),*range(20,26),29]
    m = pack['mi'][k] = dict(n=mis[k],p=[int(v or 0) for v in r[26:29]],a=[],b=[],snd=[])
    m.update({name:int(r[j] or 0) for name,j in zip(names,fields,strict=True)})
    for j in range(30,54,3):
        anim = None
        if r[j]:
            n,dirs,interval = map(int,r[j+1].split(b','))
            anim = dict(spr=fx(r[j],'spr'),n=n,dirs=dirs,interval=interval)
        m['a' if j<42 else 'b'].append(anim)
        m['snd'].append(fx(r[j+2],'snd'))

for k in source:
    s = pack['sk'][k]
    for ref in [s.get('kid'),*s['ev'].values()]:
        if ref and str(ref) not in pack['sk']:
            print('unresolved skill',k,s['n'],ref)
for path,doc in zip(files,docs):
    out[path] = json.dumps(doc,ensure_ascii=False,separators=(',',':'),allow_nan=False).encode()
    assert json.loads(out[path]) == doc
for path,data in out.items():
    dest = Path('overlay') / path
    if dest.resolve() != dest.absolute() or (dest.exists() and dest.stat().st_nlink > 1):
        raise ValueError(f'Unsafe overlay path: {dest}')
    dest.parent.mkdir(parents=True,exist_ok=True)
    dest.write_bytes(data)
    assert dest.read_bytes()==data
print('skills',len(source),'missiles',sorted(mis),'files',{ext:sum(p.suffix==ext for p in out) for ext in ('.png','.json','.spr','.wav')})
