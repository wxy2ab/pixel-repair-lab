// Grow the data one complete block at a time. Seal selections before
// opening the next block, then keep *all* branches as training data.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readdirSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,sample,pinned} from './mistvale-evolution-cairn-arena.mjs'
import {recipes,block} from './mistvale-evolution-cairn-blend.mjs'
import {model} from './mistvale-evolution-cairn-fit.mjs'
import {arms,policy,fixed,evaluate,improves} from './mistvale-evolution-cairn-rank.mjs'
const revision=version(['mistvale-evolution-cairn-roll.mjs','mistvale-evolution-cairn-rank.mjs','mistvale-evolution-campaign-stats.mjs'])
const origin=version([...sources('mistvale-evolution-cairn-blend.mjs')])
const sum=(xs,f)=>xs.reduce((n,x)=>n+Number(f(x)),0)
const count=(xs,f)=>Object.fromEntries(Object.entries(Object.groupBy(xs,f)).map(([k,v])=>[k,v.length]))

export function validate(b,bank){
  const {key,plan,rows,games,summary}=b
  assert.equal(digest(plan),key)
  assert.equal(plan.split,'search')
  assert.deepEqual([summary.key,summary.hash,summary.links,summary.repairs],[key,digest(rows),digest(games),0])
  const by=new Map(games.map(g=>[[g.i,g.seat,g.arm].join('/'),g]))
  assert.equal(by.size,games.length)
  assert.equal(games.length,plan.maps.length+arms.length*rows.length)
  assert.equal(rows.length,plan.maps.reduce((n,t)=>n+t.players,0))
  const seen=new Set()
  for(const m of plan.maps){
    assert.ok(m.config.seed<0x80000000&&m.config.seed>0&&!bank.has(m.terrain)&&!bank.has(m.config.seed))
    bank.add(m.terrain);bank.add(m.config.seed)
    for(const seat of m.seats){
      const r=rows.find(r=>r.i===m.i&&r.seat===seat)
      assert.ok(r&&!seen.has(r))
      seen.add(r)
      assert.deepEqual([r.index,r.players,r.fog,r.richness],[m.index,m.players,m.config.fog,m.config.richness])
      const hashes=new Map()
      for(const a of ['base',...arms]){
        const g=by.get([m.i,a==='base'?null:seat,a].join('/'))
        assert.equal(g.link,r.links[a])
        const result=a==='base'?g.result[seat]:g.result
        assert.deepEqual(result,r.results[a])
        if(hashes.has(result.hash))assert.deepEqual(hashes.get(result.hash),result)
        hashes.set(result.hash,result)
      }
    }
  }
}
async function archive(start,bank){
  const maps=await sample(start,start+5),risk=model(63),root=join(home,'series')
  const matching=readdirSync(root).filter(k=>{
    const dir=join(root,k)
    if(!existsSync(join(dir,'summary.json')))return false
    const p=get(dir,'plan')
    return p.revision===origin&&p.maps[0].index===start&&p.source===risk.key&&p.engine===environment()
  })
  assert.equal(matching.length,1,'Expected one complete six-batch search series at '+start)
  const key=matching[0],dir=join(root,key)
  const plan=get(dir,'plan'),rows=get(dir,'rows'),games=get(dir,'games'),summary=get(dir,'summary')
  assert.deepEqual([plan.maps,plan.weights,plan.options,plan.model],[maps,pinned,recipes,digest(risk.m)])
  validate({key,plan,rows,games,summary},bank)
  return {key,hash:summary.hash,rows}
}
export function analysis(rows){
  const trial=['ordered','constant','spread']
  const detail=ts=>({n:ts.length,any:sum(ts,t=>t.candidates.length>0),
    ...Object.fromEntries(trial.map(k=>[k,{improved:sum(ts,t=>t[k].improved),
      attempts:sum(ts,t=>t[k].log.length),distinct:sum(ts,t=>t[k].distinct)}]))})
  return {picks:count(rows,t=>t.pick),rescue:detail(rows.filter(t=>!t.results.base.win)),
    refine:detail(rows.filter(t=>t.results.base.win)),...report(rows,['base','chosen','fixed','spread','ranked'])}
}
export function catalogue(rows){
  const result={}
  for(const name of arms){
    const t=rows.filter(t=>improves(t.results.base,t.results[name]))
    result[name]={wins:sum(rows,t=>t.results[name].win),gained:sum(t,t=>!t.results.base.win),
      lost:sum(rows,t=>t.results.base.win&&!t.results[name].win),unique:sum(t,x=>!x.results.base.win&&
      !arms.some(a=>a!==name&&x.results[a].win)),different:sum(rows,t=>t.results.base.hash!==t.results[name].hash)}
  }
  return {n:rows.length,base:sum(rows,t=>t.results.base.win),arms:result,
    distinct:count(rows,t=>new Set(Object.values(t.results).map(v=>v.hash)).size-1),
    solved:sum(rows,t=>Object.values(t.results).some(r=>r.win)),
    refined:sum(rows,t=>t.results.base.win&&arms.some(a=>improves(t.results.base,t.results[a])))}
}
export async function evolve(last,{run=false,verify=false,inspect=false}={}){
  assert.ok(Number.isInteger(last)&&last>=69&&last<=129&&(last-69)%6===0&&!(run&&verify))
  const history=[],parents=[],tests=[],bank=new Set()
  let latest
  for(let start=64;start<=last;start+=6){
    if(run)await block(start,start+5)
    const {key,hash,rows}=await archive(start,bank)
    const audit=history.length?evaluate(history,rows):[]
    tests.push(...audit)
    parents.push({key,hash})
    history.push(...rows)
    const plan={revision,origin,split:'search',through:start+5,parents:parents.slice(),previous:latest?.key??null,
      rule:'Prequential. Same-seat base game, two additional executions including repeats. Stop on first improvement.'}
    const id=digest(plan),dir=join(home,'roll',id)
    const chooser={policy:policy(history),fixed:[fixed(history,false),fixed(history,true)]}
    const summary={key:id,model:digest(chooser),attempts:digest(audit),batch:catalogue(rows),total:catalogue(history),
      current:audit.length?analysis(audit):null,forward:tests.length?analysis(tests):null}
    for(const [k,v] of Object.entries({plan,chooser,audit,summary}))write(dir,k,v,verify)
    latest={key:id,dir,summary,chooser}
    if(!inspect)console.log(JSON.stringify({through:start+5,key:id,solved:summary.total.solved,
      rescue:summary.current?.rescue,refine:summary.current?.refine,selected:summary.current?.all.arms.chosen.wins}))
  }
  return latest
}
if(import.meta.main)await evolve(Number(process.argv[2]),{run:process.argv.includes('--run'),verify:process.argv.includes('--verify')})
