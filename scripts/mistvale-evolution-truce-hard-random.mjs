// Strictly diagnostic. Only the immediate attack exchange is sampled.
// Never pass changed combat streams to the fixed training archive.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {shots,actions} from './mistvale-evolution-sequence-volley.mjs'
import {home,sources} from './mistvale-evolution-truce-hard-games.mjs'
import {groups} from './mistvale-evolution-truce-hard-review.mjs'
const revision=version([import.meta.url,'mistvale-evolution-truce-hard-review.mjs',
  'mistvale-v138-ffa.mjs','mistvale-v136-forks.mjs','mistvale-evolution-sequence-volley.mjs'])
export function probe(M,g,goal,ranks){
  const view=()=>{const v=g.view();v.config.seed=0;return v}
  const hp=()=>g.s.units.find(t=>t.id===goal)?.hp??0
  const line=[],events=[]
  for(const rank of ranks){
    const q=shots(M,view(),goal)
    if(!q?.best.length)break
    assert.ok(q.best[rank]&&!q.buff)
    const choice=q.best[rank],before=hp()
    const selection=q.best.map(t=>[t.u.id,t.out,t.counter])
    const a=actions(choice,goal)
    for(const act of a){assert.ok(g.act(act));line.push(act)}
    events.push({rank,id:choice.u.id,selection,before,after:hp()})
    if(!hp())break
  }
  const us=g.s.units.filter(t=>!t.side&&t.hp>0)
  return {line,events,hp:hp(),n:us.length,force:us.reduce((n,t)=>n+t.hp,0)}
}
export function run(verify=false){
  const {job}=sources().roots['1-125']
  const files=['tide-3','strike-1'].map(arm=>packed(join(home,groups[arm.split('-')[0]],arm,'1-125.json.gz')))
  const [p,c]=files.map(t=>t.data.trace),offset=p.findIndex((a,i)=>digest(a)!==digest(c[i]))
  assert.ok(offset>0);assert.deepEqual(p.slice(0,offset),c.slice(0,offset))
  const mark=files[0].data.events.find(t=>t.reason==='opening')
  assert.equal(mark.offset,offset)
  const plan={revision,links:files.map(t=>t.link),offset,goal:mark.target,
    variants:[[0,0,0],[2,1,0]],count:16,scope:'local combat only, no promotion'}
  const key=digest(plan),dir=join(home,'diagnostic',key)
  write(dir,'plan',plan,verify)
  const M=runtime(),release=installKnownForts(M),g=open(job.proof.row.config)
  const rows=[]
  try{
    for(const [k,r,a]of p.slice(0,offset)){
      assert.deepEqual([k,r],[g.side,g.s.round]);assert.ok(g.act(a))
    }
    const base=g.snapshot()
    for(let stream=0;stream<=plan.count;stream++){
      const state=(base.s.rng+Math.imul(stream,0x9e3779b9))>>>0
      const pair=plan.variants.map((order,i)=>{
        g.restore(base);g.s.rng=state
        const out=probe(M,g,plan.goal,order)
        if(!stream)assert.deepEqual(out.line,files[i].data.trace.slice(offset,offset+out.line.length).map(t=>t[2]))
        return out
      })
      rows.push({stream,state,pair})
    }
    const trials=rows.slice(1)
    const group=plan.variants.map((order,i)=>{
      const q=trials.map(t=>t.pair[i])
      return {order,kill:q.filter(t=>!t.hp).length,total:q.length,
        meanHP:q.reduce((n,t)=>n+t.hp,0)/q.length,meanForce:q.reduce((n,t)=>n+t.force,0)/q.length}
    })
    const paired={both:0,onlyDefault:0,onlyAlternate:0,neither:0}
    for(const {pair:[a,b]}of trials)paired[a.hp?(b.hp?'neither':'onlyAlternate'):(b.hp?'onlyDefault':'both')]++
    const summary={key,hash:digest(rows),offset,natural:rows[0].pair.map(t=>t.hp),group,paired}
    write(dir,'rows',rows,verify);write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary))
    return {rows,summary}
  }finally{g.dispose();release()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
