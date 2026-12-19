// Offline prefix selection on the 21 remaining elimination training seats.
// Preserve the old policy, not old move IDs. Only the selected turn and
// the controller parameters are provided to the new action generator.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,packed} from './mistvale-evolution-jobs.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {maneuver} from './mistvale-evolution-maneuver-policy.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {interrupt} from './mistvale-evolution-maneuver-interrupt.mjs'

export function chooseOrigin(records){
  return records.toSorted((a,b)=>a.actual.rank-b.actual.rank||b.actual.survived-a.actual.survived||
    a.actual.result.losses-b.actual.result.losses||a.mode.localeCompare(b.mode,'en'))[0]
}
export function parent(job,prior){
  const {seat}=job.proof.row
  const rows=prior.attempts.filter(r=>r.id===job.id)
  const records=[{mode:'base',link:job.base.hash,data:job.base,actual:outcome(job.base,seat),script:{kind:'base'}}]
  let tree
  const graph=()=>{
    if(!tree){
      const source=rows.find(t=>t.mode.startsWith('maneuver-search-'))
      tree=packed(join(root,source.file)).graph
    }
    return tree
  }
  for(const r of rows){
    const raw=packed(join(root,r.file))
    const {data,log,link}=r.index===undefined?raw:raw.results[r.index]
    assert.equal(link,r.link)
    assert.equal(link,digest([r.key,data,log]))
    const actual=outcome(data,seat)
    assert.deepEqual(actual.result,r.result)
    const [,kind,mode]=r.mode.split('-')
    let script
    if(kind==='fixed'){
      const start=data.trace.slice(0,log[0].cut).findLast(a=>a[0]===seat)[1]
      script={kind,mode,start,stop:start+4}
    }else if(kind==='staged'||kind==='interrupt')script={kind,mode:mode??null}
    else{
      assert.ok(['search','rejected'].includes(kind))
      const g=graph(),leaf=Number(r.mode.split('-').at(-1)),steps=[]
      for(let j=leaf;j>=0;j=g.nodes[j].parent){
        const node=g.nodes[j]
        steps.unshift(node.mode)
      }
      assert.equal(steps.length,log.length)
      script={kind:'branch',start:g.root.start,steps}
    }
    records.push({data,script,link,actual,mode:r.mode})
  }
  return chooseOrigin(records)
}
export function restore(M,ctx,script,model){
  const {kind,mode,start,stop,steps}=script
  if(kind==='fixed')return v=>v.round>=start&&v.round<=stop?maneuver(M,v,ctx,mode):ctx.fallback(v)
  if(kind==='staged')return staged(M,ctx,model,mode,[])
  if(kind==='interrupt')return interrupt(M,ctx,model,[])
  if(kind==='branch'){
    const deploy=staged(M,ctx,model,'deploy',[])
    return v=>start===null||v.round<start?deploy(v):maneuver(M,v,ctx,steps[v.round-start]??'base')
  }
  assert.equal(kind,'base')
  return v=>ctx.fallback(v)
}
export function windows(frames,first){
  const active=frames.filter(t=>t.chief>0)
  const at=active.findIndex(t=>t.round>=first)
  const contact=Math.max(0,at<0?active.length-1:at)
  const strength=t=>t?t.hp+38*t.n:0
  const peak=active.slice(Math.max(0,contact-1)).map(t=>{
    const i=frames.indexOf(t)
    const after=frames[i+2]
    const decline=Math.max(0,strength(t)-strength(after))
    return {t,decline,score:strength(t)+.72*decline}
  }).sort((a,b)=>b.score-a.score)[0]
  return {initial:active[Math.max(0,contact-1)],best:peak.t,decline:peak.decline}
}
export function analyze(M,job,source){
  const {seat,config}=job.proof.row
  const g=open(config),frames=[],seen=new Set(),trace=source.data.trace
  let first=null
  const orphan=new Map()
  try{
    for(const [n,[k,r,a]]of trace.entries()){
      assert.equal(g.side,k)
      assert.equal(g.s.round,r)
      if(!seen.has(k)){const v=g.view();v.config.seed=0;M.wildUnits(v);seen.add(k)}
      const units=g.s.units
      if(orphan.get(k)!==r&&!units.some(u=>!u.side&&u.type==='leader')){
        orphan.set(k,r)
        g.remnantTurns[k]++
      }
      if(k===seat&&frames.at(-1)?.round!==r){
        const line=units.filter(u=>!u.side&&u.hp>0&&!u.guard)
        const chief=line.find(t=>t.type==='leader')?.hp??0
        frames.push({round:r,offset:n,n:line.length,hp:line.reduce((n,u)=>n+u.hp,0),chief})
      }
      if(!first&&(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack')){
        const target=units.find(z=>z.id===a.target)
        const ours=(seat-k+config.races.length)%config.races.length
        if(target&&(k===seat&&target.side>0||k!==seat&&target.side===ours)){
          first={round:frames.at(-1)?.round??r,actorRound:r,offset:n,defending:k!==seat}
        }
      }
      g.act(a)
    }
    assert.deepEqual(g.result(),source.data.result)
  }finally{g.dispose()}
  const {initial,best,decline}=windows(frames,first?.round??frames.at(-1).round)
  const prefix=t=>({round:t.round,n:t.offset,hash:digest(trace.slice(0,t.offset))})
  const {actual,mode,script,link}=source
  return {id:job.id,seat,proof:digest(job.proof),mode,script,link,actual,first,frames,
    initial:prefix(initial),best:prefix(best),decline}
}
