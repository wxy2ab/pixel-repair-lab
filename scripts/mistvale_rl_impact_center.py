from pathlib import Path
"""Orthogonalize realized battle shocks against the real pre-exchange odds.

This adjusts the training target only. Observations, player weights and
deployed option scores never use the concealed simulator forecast.
"""
from mistvale_rl_impact import D,HOME,archive,read,raw,vector,np,model,checked,sha,save,arrays,revision
LABELS=D/'labels-1c67c76a0162bd560f92086381233898d33712242d7fd21c507382ed98843f71'
N=180
def labels(n):
    spec=read(LABELS/'plan.json')
    if spec['split']!='search' or not spec['offlineOnly'] or spec['input']!=raw(D/'plan.json'):
        raise ValueError('Not a training label archive')
    prev=raw(LABELS/'plan.json')
    for j in range(n):
        path=LABELS/f'case-{j}.json'
        item=read(path)
        parent=raw(D/f'case-{j}.json')
        if (j,prev,parent)!=(item['j'],item['prev'],item['parent']):raise ValueError('Incorrect label chain')
        prev=raw(path)
        for q in item['labels']:yield j,q
    if dict(prev=prev,parent=parent,n=n)!=read(LABELS/f'through-{n}.json'):raise ValueError('Missing seal')

def attach(rows,n):
    for r,(j,q) in zip(rows,labels(n),strict=True):
        if (r['map'],r['i'])!=(j,q['i']):raise ValueError('Wrong combat offset')
        r['full']=q

def corrected(rows):
    x,_,y,ids=arrays(rows)
    def z(t):
        key=t['x'],t['r'],t['n'],t['leaders']
        return vector(*key,t['y'])-vector(*key,t['full'])
    return x,np.stack([z(t) for t in rows]),y,ids

def scope(rows):
    a=[(t['x'],t['full'],t['y']) for t in rows]
    return dict(n=len(rows),diff=sum(any(abs(x[k]-q[k])>1e-7 for k in y) for x,q,y in a),
         totals={k:[sum(x[j][k] for x in a) for j in range(3)] for k in ('kill','loss','dealt','taken')})

def folder():
    return HOME/revision()/str(N)/('labels-'+sha(Path(__file__))[:14])

def fit():
    rows,games=archive(N)
    attach(rows,N)
    d=folder()
    data=corrected(rows)
    cut=data[-1]<120
    diag=checked([x[cut] for x in data],[x[~cut] for x in data])
    weights,_=model(data)
    out={str(f):scope([t for t in rows if t['context'][-1]==f]) for f in [0,1]}
    if out['0']['diff']!=0:raise ValueError('Check non-fog predictions')
    save(d/'model.json',dict(terminal=weights[:,0].tolist(),exchange=weights[:,1].tolist()))
    if read(d.parent/'terrain.json')!=games:raise ValueError('Wrong training maps')
    save(d/'plan.json',dict(split='search',source=sha(d.parent/'plan.json'),label=raw(LABELS/'through-180.json'),
        code=sha(Path(__file__)),model=sha(d/'model.json'),protocol='public x, training residual = result minus full pre-exchange expectation'))
    save(d/'report.json',dict(n=len(rows),totals=out,test=diag))
    print(d)
    print(out,diag)
if __name__=='__main__':fit()
