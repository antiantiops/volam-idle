import argparse, hashlib, json, struct, subprocess, sys
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('--preview', action='store_true', help='Allow missing FX as null in overlay')
preview = parser.parse_args().preview
if not __debug__:
    raise RuntimeError('Pack validation requires assertions')

def unique(pairs):
    obj = {}
    for key,value in pairs:
        if key in obj:
            raise ValueError(f'Duplicate JSON key: {key}')
        obj[key] = value
    return obj

web = Path('assets/web')
files = [web / p for p in ('skill/skills.json','vocong/vocong.json','icon/skill-icons.json')]
catalog, pack, icons = docs = [json.loads((Path('baseline') / p).read_bytes(),object_pairs_hook=unique) for p in files]
levels = json.loads(Path('levels.json').read_bytes(),object_pairs_hook=unique)
assert levels.keys() == set(map(str,range(1737,1766)))
assert '224' in pack['sk']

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
missing = set()
def fx(raw, kind):
    if raw in (b'',b'0'):
        return None
    ext = '.spr' if kind == 'spr' else '.wav'
    src = Path('fx/'+raw.hex()+ext)
    try:
        data = src.read_bytes()
    except FileNotFoundError:
        missing.add(src)
        return None
    key = hashlib.sha256(data).hexdigest()[:10]
    path = web / 'vocong' / kind / (key+ext)
    if kind == 'spr':
        assert data[:3] == b'SPR', raw
        w,h,cx,cy,n,colors,dirs,interval = struct.unpack_from('<8H',data,4)
        name = raw.decode('utf-8')
        if not name.isascii():
            name = name.encode('cp1258').decode('gbk')
        meta = {'from':name,'w':w,'h':h,'cx':cx,'cy':cy,'n':n,'dirs':dirs,'interval':interval,'blend':'alpha'}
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

tiers = {10:[1737,1749],20:[1738,1750],30:[1740,1751],40:[1757,1765],50:[1739,1753],60:[1741,1748,1752],70:[1743,1744,1754,1755]}
books = {90:[1747,1758],120:[1759],150:[1761,1762]}
req = {i:l for group in (tiers,books) for l,ids in group.items() for i in ids}
assert len(req)==22 and set(map(str,req)) <= levels.keys()
assert not any(f['id']==14 or f['key']=='mingjiao' for f in catalog['factions'])
catalog['factions'].append(dict(id=14,key='mingjiao',n='Minh Giáo',series=1,rank=114,camp=3,campVi='trung lập',sex='both',minLevel=10,nhap=1,skills=list(req),tiers={str(l):ids for l,ids in tiers.items()},books={str(l):ids for l,ids in books.items()}))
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
    lv = {}
    for j in range(1,len(levels[k])+1):
        attrs = levels[k][str(j)]
        assert j==1 or attrs.keys()==lv.keys()
        for name,triple in attrs.items():
            assert isinstance(triple,list) and len(triple)==3
            lv.setdefault(name,[]).append(triple)
    catalog['skills'][k] = dict(id=i,**common,prop=vi(r[2]),attrib=c(4),desc='',script='',lv=lv,target=target,missileN=c(23),missileLevel=c(22),cost=dict(type=c(30),v=c(31)),sub=dict(child=child,start=0,fly=0,collide=0,vanish=0) | ev,req=req.get(i,c(53)),max=c(54),eqt=c(55),horse=c(56),exp=c(68))
    if k in ('1741', '1743', '1748', '1759'):
        descriptions = catalog['skills'][k]['lvDesc'] = []
        for level in range(1, len(levels[k]) + 1):
            key = str(level)
            prefix = ''
            if k == '1759':
                rate = levels[k][key]['autoattackskill'][2] & 255
                slow = 10 + 90 * (level - 1) // 19
                seconds = levels['1760'][key]['fastwalkrun_p'][1] // 18
                prefix = (f'Xác suất <color=orange>{rate}%<color> làm <color=blue>[ Định Thân ]<color> mục tiêu trúng đòn\n'
                          f'Trong trạng thái này, tốc độ di chuyển của mục tiêu bị giảm <color=orange>{slow}% điểm<color>\n'
                          'Mục tiêu vẫn có thể tấn công bình thường\n')
            elif k == '1748':
                seconds = levels[k][key]['addpoisondamage_v'][1] // 18
            else:
                seconds = levels['1741'][key]['manareplenish_v'][1] // 18
            descriptions.append(prefix + f'Thời gian duy trì: <color=orange>{seconds} giây<color>\n' + ('\n' if prefix else ''))
    s = pack['sk'][k] = dict(**common,form=c(20),gen=c(17),genData=c(18),num=c(23),kidLv=c(22),tpc=c(32),useAR=c(43),byMis=c(42),lr=c(13),shadow=c(14),evLv=c(26),doHurt=c(57),p=[c(59),c(61)],tgt=target,pre=fx(r[7],'spr'),snd=[fx(raw,'snd') for raw in r[8:10]],ev=ev)
    if child:
        s['mis' if s['base'] else 'kid'] = child
        if s['base'] and str(child) not in pack['mi']:
            mis.setdefault(str(child),s['n'])
    if i in req:
        assert k not in icons['skills'], k
        filename = f'mj-{i}.png'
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
        sprite = fx(r[j],'spr')
        if sprite is not None:
            n,dirs,interval = map(int,r[j+1].split(b','))
            anim = dict(spr=sprite,n=n,dirs=dirs,interval=interval)
        m['a' if j<42 else 'b'].append(anim)
        m['snd'].append(fx(r[j+2],'snd'))

if missing:
    for src in sorted(missing):
        print(f'Missing FX: {src}',file=sys.stderr)
    if not preview:
        # #43304: tolerate only these known missing FX in release.
        unexpected = missing - {
            Path('fx/5c736f756e645c736b696c6c5cc2b5c2b6c2bdc2a3c2b4cc80c396c490c389c3b92e776176.wav'),
            Path('fx/5c736f756e645c736b696c6c5ceeb8b5c9b7662e776176.wav'),
            Path('fx/5c736f756e645c736b696c6c5ceeb8b5c9b76d2e776176.wav'),
            Path('fx/5c7370725c6b69656d7468655c6669676874736b696c6c5c6d696e676a69616f5c736c5f39305f68736c685f642e737072.spr'),
            Path('fx/5c7370725c6b69656d7468655c6669676874736b696c6c5c6d696e676a69616f5c74725f37305f6e7a786a5f642e737072.spr'),
        }
        if unexpected:
            raise SystemExit(f'Release blocked: {len(unexpected)} unexpected missing FX files')
for k in source:
    s = pack['sk'][k]
    for ref in [*([s['kid']] if 'kid' in s else []),*s['ev'].values()]:
        if not ref or str(ref) not in pack['sk']:
            raise ValueError(('unresolved skill',k,s['n'],ref))
for path,doc in zip(files,docs):
    out[path] = json.dumps(doc,ensure_ascii=False,separators=(',',':'),allow_nan=False).encode()
    assert json.loads(out[path]) == doc
for path,data in out.items():
    dest = Path('overlay') / path
    if dest.resolve() != dest.absolute() or (dest.exists() and dest.stat().st_nlink > 1):
        raise ValueError(f'Unsafe overlay path: {dest}')
    dest.parent.mkdir(parents=True,exist_ok=True)
    dest.write_bytes(data)
