// Read only signed River training batches, submitted model and aggregate
// scorecard. Never use the promotion decision in learning or label sampling.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,read,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {M} from './mistvale-v13-auto-search.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {assignments} from './mistvale-evolution-quota-source.mjs'
import {river} from './mistvale-evolution-rank-repair-cohort.mjs'
import {support} from './mistvale-evolution-concert-repair-audit.mjs'
import {strategyMenu} from './mistvale-evolution-support.mjs'
import {home} from './mistvale-evolution-ledger-river-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'

const revision=version([import.meta.url,...['jobs','concert-repair-audit','support','quota-source']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
const group=(rows,key,f)=>Object.fromEntries([...Map.groupBy(rows,key)].map(([id,xs])=>[id,f(xs)]))
const count=(xs,f)=>xs.filter(f).length
const brief=xs=>({n:xs.length,original:count(xs,t=>t.win)})
// Later rewinds erase earlier edits at and beyond this decision index.
// An edit above threshold may still be beaten by another menu option.
export function auditPath(trials,index,model){
  const chain=[]
  let ceiling=Infinity
  while(index>=0){
    const t=trials[index]
    assert.ok(t.accepted&&t.parent<index)
    if(t.at<ceiling){
      ceiling=t.at
      const head=model.heads[t.kind],b=t.default??t.natural??t.b
      assert.equal(t.naturalIndex??0,0)
      const value=head?M.v13AutoEdge(head.trees,t.a.x,b.x):null
      const above=head?value>head.margin:false
      let picked=null
      if(t.kind==='strategy'){
        const options=strategyMenu(b.x)
        assert.deepEqual(options[t.choice].x,t.a.x)
        picked=M.v13AutoPick(t.kind,options,model)===t.choice
      }
      chain.unshift({index,kind:t.kind,at:t.at,choice:t.choice,round:t.round,from:b.name,to:t.a.name,
        value,margin:head?.margin??null,above,picked})
    }
    index=t.parent
  }
  assert.ok(chain.length)
  const budget=count(chain,t=>t.kind==='strategy')<=(model.strategyLimit??Infinity)
  return {chain,budget,possible:budget&&chain.every(t=>t.above&&t.picked!==false)}
}
export function capture(r,model){
  const win=r.root.win,final=(r.trials[r.best]?.after??r.root).win
  const row={seed:r.config.seed,seat:r.seat,sides:r.config.sides,rival:r.rival,i:r.i,win,final}
  if(!win&&final){
    const first=r.trials.findIndex(t=>t.accepted&&t.after.win)
    assert.ok(first>=0)
    row.first=auditPath(r.trials,first,model)
    row.best=auditPath(r.trials,r.best,model)
  }
  return row
}
const summarise=xs=>({...brief(xs),final:count(xs,t=>t.final),rescued:count(xs,t=>t.first),
  broken:count(xs,t=>t.win&&!t.final),firstPossible:count(xs,t=>t.first?.possible),
  finalPossible:count(xs,t=>t.best?.possible)})
function rescueRank(xs){
  const trials=xs.map(r=>r.first.chain.at(-1))
  return {n:xs.length,multi:count(xs,t=>t.first.chain.length>1),
    above:count(trials,t=>t.above),picked:count(trials,t=>t.picked),possible:count(xs,t=>t.first.possible)}
}
export function gap(verify=false){
  const upto=37,dir=stagePath(river,upto),config=read(join(river,'config.json'))
  const reported=read(join(dir,'summary.json')),model=read(join(dir,'model.json'))
  assert.equal(digest(model),reported.hashes.model)
  const roots=[],samples=[],commits=[],current=[]
  let previous
  for(let stage=32;stage<=upto;stage++){
    const folder=stagePath(river,stage),s=read(join(folder,'summary.json'))
    if(previous)assert.equal(s.hashes.prev,previous)
    assert.equal(s.champion,0)
    assert.equal(s.source,reported.source)
    const rows=assignments(config,stage).map(job=>{
      assert.ok(job.config.seed>0&&job.config.seed<0x80000000)
      const {row,hash}=packed(join(folder,'search',job.i+'.json.gz'))
      for(const k of ['i','rival','seat','config'])assert.deepEqual(row[k],job[k])
      assert.equal(digest(row),hash)
      return row
    })
    assert.equal(s.hashes.search,digest(rows))
    const data=packed(join(folder,'examples.json.gz'))
    assert.equal(s.hashes.data,digest(data))
    roots.push(...rows.map(t=>({stage,seed:t.config.seed,i:t.i,seat:t.seat,rival:t.rival,win:t.root.win})))
    samples.push(...data.player)
    if(stage===upto)current.push(...rows.map(t=>capture(t,model)))
    previous=digest(s)
    commits.push({stage,commit:previous})
  }
  assert.equal(new Set(roots.map(t=>t.seed)).size,roots.length)
  const vote=support(roots,samples,model)
  assert.deepEqual(vote.stats,reported.training.strategy.menu.final.stats)
  const rescues=current.filter(r=>r.first)
  const training=summarise(current)
  assert.equal(training.original,reported.originalWins)
  assert.equal(training.final,reported.revisedWins)
  const {observations,...counts}=vote
  const plan={revision,commits,model:reported.hashes.model},key=digest(plan)
  const summary={key,plan,training,bySide:group(current,t=>t.sides,summarise),
    byRival:group(current,t=>t.rival,summarise),rescues:rescueRank(rescues),
    byKind:group(rescues,r=>r.first.chain.at(-1).kind,rescueRank),
    allRoots:brief(roots),championRoots:brief(roots.filter(t=>t.rival==='champion')),
    switches:brief(observations),vote:counts,
    reportedGate:reported.gate,paths:digest(current),observations:digest(observations)}
  const folder=join(home,'gap',key)
  for(const [k,data] of Object.entries({current,observations,summary}))write(folder,k,data,verify)
  return summary
}
if(import.meta.main){
  const {plan,...s}=gap(process.argv.includes('--verify'))
  console.log(JSON.stringify(s,null,2))
}
