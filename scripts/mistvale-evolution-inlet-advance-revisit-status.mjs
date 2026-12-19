import assert from 'node:assert/strict'
import {readdirSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {home,get,digest,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {audit} from './mistvale-evolution-inlet-advance-revisit-model.mjs'

const base=join(home,'../inlet-advance-revisit')
const exists=(d,k)=>existsSync(join(d,k+'.json'))
export function status(root){
  const plan=get(root,'plan')
  assert.equal(plan.split,'search')
  const out={root,active:alive(root),closed:0,complete:false,scheduled:0,processed:0,accepted:0,
    duplicates:0,totals:null,first:null,latest:null,lastHit:null}
  let chain=digest(plan),model
  for(let b=1;b<=6;b++){
    const dir=join(root,'block-'+b)
    if(!exists(dir,'plan'))break
    const spec=get(dir,'plan'),key=digest(spec)
    assert.equal(spec.chain,chain)
    model??=spec.prior
    assert.equal(spec.prior,model)
    out.scheduled+=spec.jobs.length
    out.duplicates+=spec.jobs.reduce((n,j)=>n+j.aliases.length,0)
    for(const [id,job] of spec.jobs.entries()){
      const route=id+1,folder=join(dir,'route-'+route)
      if(!exists(folder,'done')){
        out.next={b,route,i:job.i,seat:job.seat,arm:job.arm}
        return out
      }
      const page=get(folder,'done'),{row,totals}=page
      assert.deepEqual([page.key,page.chain,page.prior,row.job],[key,chain,model,job])
      const hits=audit(row)
      for(const a of row.attempts){
        assert.deepEqual(get(folder,a.label),a)
        assert.equal(a.confirmed,a.accepted)
      }
      out.processed++;out.accepted+=hits
      assert.deepEqual([totals.routes,totals.accepted],[out.processed,out.accepted])
      const score=y=>[y.rounds,y.losses]
      const item={b,route,i:job.i,seat:job.seat,arm:job.arm,tries:row.attempts.length,hits,
        before:score(job.y),after:score(row.best),link:row.link}
      out.first??=item
      out.latest=item;out.totals=totals
      if(hits)out.lastHit=item
      chain=digest(page);model=page.after
    }
    if(!exists(root,'closed-'+b))return out
    const seal=get(root,'closed-'+b)
    assert.deepEqual([seal.key,seal.chain,seal.previous,digest(seal.model)],[key,chain,spec.previous,model])
    chain=digest(seal)
    out.closed=b
  }
  if(out.closed===6&&exists(root,'summary')){
    const end=get(root,'summary')
    assert.deepEqual([end.chain,end.totals,digest(end.model)],[chain,out.totals,model])
    out.complete=true
  }
  return out
}
if(import.meta.main){
  const key=process.argv[2]
  if(key)assert.match(key,/^[a-f0-9]{64}$/)
  const roots=key?[key]:readdirSync(base).filter(n=>/^[a-f0-9]{64}$/.test(n))
  for(const k of roots)if(exists(join(base,k),'plan'))console.log(JSON.stringify(status(join(base,k)),null,2))
}
