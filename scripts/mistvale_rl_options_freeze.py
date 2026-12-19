"""Freeze before requesting any new DEV games. No evaluation imports."""
from mistvale_rl_options import HOME,DATA,sha,load,fit,predict,choose,save
from pathlib import Path

def freeze():
    plan,batches=load()
    rows=[r for v in batches.values() for r in v]
    if len(rows)!=4212 or len(batches)!=39 or list(batches)[-1]!=12:raise ValueError('Wrong training panel')
    model,search=fit(rows,plan['schema'],plan['menus'],True)
    # Frozen challenger: direct expected return policy, with a nonzero
    # improvement margin. Selected on historical SEARCH, not a DEV result.
    model.update(ratio=1.,margin=.04)
    code=[sha(Path(__file__)),sha(Path(__file__).with_name('mistvale_rl_options.py'))]
    # v1 remains pinned to the archived source files and weights.
    root=HOME/('options-refit-'+code[0][:10]+'-'+code[1][:10])
    check=[]
    for t in rows:
        b=t['shoal']
        q,a=predict(model,t['c'],t['x'],b)
        check.append(choose(q,a,b,model['ratio'],model['margin']))
    save(root/'opening.json',model)
    save(root/'ordering.json',search)
    save(root/'check.json',check)
    save(root/'fit.json',dict(batches=list(batches),split='search',input=sha(DATA/'summary.json'),rows=len(rows),
         code=code,
         opening=sha(root/'opening.json'),ordering=sha(root/'ordering.json'),check=sha(root/'check.json')))
    print(root,len(check),'changed',sum(v!=r['shoal'] for v,r in zip(check,rows)))
if __name__=='__main__':freeze()
