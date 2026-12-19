"""Paired Mistvale learners. No engine, seed, opponent inventory or outcome in an input."""
import os
for _k in ('OMP_NUM_THREADS', 'OPENBLAS_NUM_THREADS', 'MKL_NUM_THREADS'):
    os.environ[_k] = '1'
import base64, gzip, hashlib, json, sys, time
from pathlib import Path
import numpy as np

HOME = Path(__file__).resolve().parents[1] / 'training/mistvale/evolution/inlet'
DATA = HOME / 'hex-data' / '41cd8a8f3dc9c18cf02967a384bb614e66c10bef1f41a2cc12e90d6d64247170'
ARMS = ['base', 'caravan', 'foundry', 'guild', 'line']
SEEDS = (5287, 8117)
ROUNDS = 12
sha = lambda b: hashlib.sha256(b).hexdigest()
load = lambda file: json.loads(file.read_bytes())
revision = sha(Path(__file__).read_bytes().replace(b'\r\n', b'\n'))
root = HOME / 'hex-fit' / revision

def write(d, name, obj, verify=False):
    b = json.dumps(obj, allow_nan=False, separators=(',', ':')).encode()
    path = d / (name + '.json')
    if not verify and not path.exists():
        d.mkdir(parents=True, exist_ok=True)
        temp = path.with_suffix('.' + str(os.getpid()) + '.tmp')
        temp.write_bytes(b)
        temp.rename(path)
    if path.read_bytes().rstrip() != b:
        raise ValueError('Mismatch ' + str(path))
    return sha(b)

def unpack(index, source):
    meta = load(DATA / f'page-{index}.json')
    b = gzip.decompress((DATA / f'batch-{index}.json.gz').read_bytes())
    assert (index, sha(b), source) == (meta['index'], meta['key'], meta['plan'])
    d = json.loads(b)
    assert d['index'] == index and d['revision'] == DATA.name and len(d['rows']) == 72
    edges = {k: np.asarray(t, dtype=np.int32).reshape(-1,6) for k,t in d['edges'].items()}
    return d['rows'], edges, sha(b)

def graph(q, edges):
    """First hop into each hex, then six region summaries after the learned convolution."""
    a = q['board']
    w,h,c = a['w'],a['h'],a['c']
    assert c == 32 and 0 <= a['anchor'] < w*h
    e = edges[f'{w}/{h}']
    x = np.frombuffer(base64.b64decode(a['values']), dtype=np.int8).reshape(w*h,c).astype('f') / 127
    known = x[:,0] > 0
    assert np.all(x[~known] == 0) and x[a['anchor'],15] == 1
    # Exclude off-board neighbours. The absolute neighbour count conveys
    # how exposed a cell is, including near a boundary or unexplored area.
    x0 = np.zeros((w*h+1,c),'f')
    x0[:-1] = x
    around = sum(x0[e[:,j]] for j in range(6)) / 6
    both = np.concatenate([x,around], axis=1)
    # Three steps of symmetric message propagation from friendly pieces.
    wave = np.zeros(w*h+1,'f')
    wave[:-1] = x[:,14] > .75
    for _ in range(3):
        wave[:-1] = (wave[:-1]+wave[e].sum(axis=1)/6)*known
    pool = np.stack([known, x[:,15]>.75, x[:,14]>.75, x[:,14]<-.75,
                     (x[:,10]>0)|(x[:,7]>0), wave[:-1]],axis=0).astype('f')
    pool /= np.maximum(1,pool.sum(axis=1,keepdims=True))
    return both[known],pool[:,known]

def labels(row):
    r = [row['results'][k] for k in ARMS]
    b = r[0]
    def gain(y):
        return y['win']-b['win']-.18*(y['timeout']-b['timeout'])
    def hit(y):
        return y['win'] and (not b['win'] or (y['rounds']<=b['rounds'] and
            y['losses']<=b['losses'] and (y['losses']<b['losses'] or y['rounds']<b['rounds'])))
    return [gain(y) for y in r[1:]]+[b['win']]+[hit(y) for y in r[1:]]+[
        y['timeout'] for y in r[1:]]

def batch(rows, phase, edges):
    # Pack only explored squares. Each sample pools within its own board.
    ts = [t for t in rows if t.get(phase)]
    boards = [graph(t[phase],edges) for t in ts]
    groups = []
    order = sorted(range(len(ts)),key=lambda j: boards[j][0].shape[0])
    for j in range(0,len(order),24):
        ix = order[j:j+24]
        size = max(len(boards[k][0]) for k in ix)
        z = np.zeros((len(ix),size,64),'f')
        p = np.zeros((len(ix),6,size),'f')
        for v,k in enumerate(ix):
            a,b = boards[k]
            z[v,:len(a)] = a
            p[v,:,:len(a)] = b
        groups.append((ix,z,p))
    x = np.array([t[phase]['x'] for t in ts],'f')
    y = np.asarray([labels(t) for t in ts],'f')
    mass = np.asarray([3/t['players'] for t in ts],'f')[:,None]
    return ts,x,y,mass,groups

def init(features, spatial, rng):
    def mat(i,j):
        return (rng.standard_normal((i,j))*np.sqrt(1.0/i)).astype('f')
    params = dict(U=mat(features+(48 if spatial else 0),32), b=np.zeros(32,'f'),
                  W=mat(32,13)*.1, d=np.zeros(13,'f'))
    params['d'][5:9] = -1.4
    params['d'][9:] = -2.9
    if spatial:
        params.update(G=mat(64,8),a=np.zeros(8,'f'))
    return params

def forward(m, x, z, pool):
    t = None
    if 'G' in m:
        t = np.tanh(z @ m['G'] + m['a'])
        x = np.concatenate([x,2*(pool @ t).reshape(len(x),-1)], axis=1)
    h = np.tanh(x @ m['U'] + m['b'])
    pred = h @ m['W'] + m['d']
    return pred, (x,h,t)

def grad(m,x,z,pool,y,mass,phase):
    pred,(v,h,t) = forward(m,x,z,pool)
    # Direct paired gain and auxiliary heads for baseline win, strict
    # search improvements, and timeout. Only legal late branches get loss.
    dz = np.zeros_like(pred)
    start = 0 if phase=='start' else 2
    dz[:,start:4] = pred[:,start:4] - y[:,start:4]
    prob = 1/(1+np.exp(-np.clip(pred[:,4:],-30,30)))
    dz[:,4:] = .13*(prob-y[:,4:])
    dz[:,5:5+start] = 0
    dz[:,9:9+start] = 0
    dz *= mass/len(x)
    dh = (dz @ m['W'].T)*(1-h*h)
    g = dict(W=h.T@dz, d=dz.sum(axis=0), U=v.T@dh,b=dh.sum(axis=0))
    if t is not None:
        dv = (dh @ m['U'][len(m['U'])-48:].T).reshape(len(x),6,8)*2
        dt = (pool.transpose(0,2,1) @ dv)*(1-t*t)
        g.update(G=(z.transpose(0,2,1) @ dt).sum(axis=0),a=dt.sum(axis=(0,1)))
    return g

def fit(data,phase,kind,seed,fraction=ROUNDS):
    rows,x,y,mass,groups=data
    rng = np.random.default_rng(seed)
    m=init(x.shape[1],kind=='hex',rng)
    v={k:np.zeros_like(t) for k,t in m.items()}
    s={k:np.zeros_like(t) for k,t in m.items()}
    step=0
    for ep in range(fraction):
        lr=.002*(1-.75*ep/fraction)
        for j in rng.permutation(len(groups)):
            ix,z,pool=groups[j]
            g=grad(m,x[ix],z,pool,y[ix],mass[ix],phase)
            step+=1
            for k in m:
                v[k]=.9*v[k]+.1*g[k]
                s[k]=.99*s[k]+.01*g[k]**2
                if m[k].ndim==2:
                    m[k]*=1-lr*.12
                m[k]-=lr*(v[k]/(1-.9**step))/(np.sqrt(s[k]/(1-.99**step))+1e-7)
        if ep+1 in (3,6,12,fraction):
            yield ep+1,m

def predict(m,data):
    rows,x,y,mass,groups=data
    z=np.zeros_like(y)
    for ix,q,p in groups:
        z[ix]=forward(m,x[ix],q,p)[0]
    return z

def outputs(z,rows):
    return [[t['i'],t['seat'],q.tolist()] for t,q in zip(rows,z)]

def run(smoke=False,verify=False):
    start=time.monotonic()
    plan=load(DATA/'plan.json')
    assert (plan['split'],plan['arms'],plan['scale'])==('search',ARMS,127)
    source=sha((DATA/'plan.json').read_bytes().rstrip())
    dest=root/('smoke' if smoke else 'full')
    print(dest,flush=True)
    last=185 if smoke else 210
    if not smoke:
        final=load(DATA/'summary.json')
        assert final['plan']==source
    ids=set()
    rows=[]; edges={};pages=[]
    for index in range(184,last+1):
        part,table,page=unpack(index,source)
        pages.append(page)
        for k,a in table.items():
            if k in edges:
                assert np.array_equal(a,edges[k])
            edges[k]=a
        for t in part:
            assert (t['i'],t['seat']) not in ids and t['index']==index
            ids.add((t['i'],t['seat']))
        rows.extend(part)
    if not smoke:
        assert final['pages']==pages
    train=[t for t in rows if t['index']<=200]
    assert not ({t['terrain'] for t in train}&{t['terrain'] for t in rows if t['index']>200})
    spec=dict(revision=revision,source=source,pages=pages,split='search',seeds=SEEDS,epochs=ROUNDS,
        train=len(train),selection='calibration only',usage='smoke' if smoke else 'retrospective',
        numpy=np.__version__,arms=ARMS)
    ticket=write(dest,'plan',spec,verify)
    for phase in ('start','draft'):
        data=batch(train,phase,edges)
        print('loaded',phase,len(data[0]),round(time.monotonic()-start,2),flush=True)
        for kind in ('table','hex'):
            for seed in SEEDS:
                name=f'{phase}-{kind}-{seed}'
                end=dest/(name+'-done.json')
                if end.exists() and not verify:
                    receipt=load(end)
                    assert receipt['plan']==ticket
                    for k,d in receipt['hashes'].items():
                        assert sha((dest/(k+'.json')).read_bytes().rstrip())==d
                    continue
                hashes={}
                for ep,model in fit(data,phase,kind,seed,3 if smoke else ROUNDS):
                    if (root/'STOP').exists() and not verify:
                        return
                    key=f'{name}-{ep}'
                    obj={k:v.tolist() for k,v in model.items()}
                    logits=predict(model,data)
                    assert np.isfinite(logits).all()
                    hashes[key]=write(dest,key,obj,verify)
                    hashes[key+'-sample']=write(dest,key+'-sample',outputs(logits[:8],data[0][:8]),verify)
                    print(key,round(time.monotonic()-start,2),flush=True)
                write(dest,name+'-done',dict(plan=ticket,hashes=hashes),verify)
        del data
    write(dest,'summary',dict(plan=ticket,finished=True),verify)

if __name__=='__main__':
    mode=sys.argv[1] if len(sys.argv)>1 else '--smoke'
    if mode not in ('--smoke','--run','--verify'):
        raise ValueError(mode)
    run(mode=='--smoke', mode=='--verify')
