// Once the strategic learner stalls, reserve one of its existing whole-game
// comparisons for a tactical mutation. History contains training pairs only.
import assert from 'node:assert/strict'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {evaluate} from './mistvale-v13-auto-gate.mjs'
import {rng} from './mistvale-v138-maps.mjs'

const initial={
  scout:{radius:8},position:{margin:8},field:{command:{ward:80,charge:145,heal:120,
    minimumHeal:14,inertia:7,insert:38}},screen:{min:2,early:true}
}
const bounds={
  scout:{radius:[6,12,1]},position:{margin:[0,36,2]},screen:{min:[1,6,1]},
  field:{ward:[30,160,15],charge:[65,210,15],heal:[70,190,10],
    minimumHeal:[5,35,4],inertia:[0,25,3],insert:[12,90,10]}
}
function value(g){
  const slowdown=Math.max(0,1-g.candidate.attacksPerTurn/Math.max(.01,g.base.attacksPerTurn))
  return g.delta+.12*g.scoreDelta-.5*(g.candidate.timeouts-g.base.timeouts)/g.games-.25*slowdown
}
function mutate(family,parent,random){
  const p=structuredClone(parent.patch[family]),leaf=family==='field'?p.command:p
  const spec=bounds[family],gate=parent.gate
  const less=gate.reason==='more-timeouts'||gate.reason==='slower-attacks'
  let key=random.pick(Object.keys(spec))
  if(less&&family==='field'&&random.u()<.65)key='insert'
  const [low,high,step]=spec[key]
  const reduce=family==='scout'||key==='ward'
  const direction=less&&random.u()<.75?(reduce?-1:1):(random.u()<.5?-1:1)
  leaf[key]=Math.max(low,Math.min(high,leaf[key]+direction*step*(1+Math.floor(random.u()*3))))
  return p
}
export function nextExperiment(history,champion,diagnosis,seed){
  if(diagnosis.variants<2)return null
  const random=rng(['adaptive-policy',history.length,seed])
  const records=history.flatMap(t=>t.experiment?[t.experiment]:[])
  const groups=Map.groupBy(records,r=>r.family)
  const seen=new Set(records.map(r=>digest(r.patch)))
  const ranked=Object.keys(initial).map(family=>{
    const rows=groups.get(family)??[]
    const merit=rows.length?rows.reduce((s,t)=>s+value(t.gate),0)/rows.length+
      .07*Math.sqrt(Math.log(1+records.length)/rows.length):Infinity
    return {family,rows,merit}
  }).sort((a,b)=>b.merit-a.merit)
  for(const {family,rows} of ranked){
    const parents=rows.toSorted((a,b)=>value(b.gate)-value(a.gate)).slice(0,3)
    for(let i=0;i<60;i++){
      const proposal=parents.length?mutate(family,random.pick(parents),random):initial[family]
      const patch={[family]:proposal}
      if(!seen.has(digest(patch))&&digest(champion[family]??null)!==digest(proposal))
        return {family,patch:structuredClone(patch)}
    }
  }
  return null
}
export function compareExperiment(proposal,rows,played){
  assert.ok(rows.length&&rows.length===played.length)
  const pairs=rows.map((r,i)=>{
    const c=played[i]
    assert.deepEqual(c.config,r.config)
    for(const key of ['i','seat','rival','terrain'])assert.equal(r[key],c[key])
    assert.ok(r.config.seed>0&&r.config.seed<0x80000000,'Training only')
    return {seed:r.config.seed,seat:r.seat,base:r.root,candidate:c.outcome}
  })
  const gate=evaluate(pairs)
  const changed=pairs.filter(t=>t.base.hash!==t.candidate.hash).length
  // This only grants an attempt on fresh maps. Never combine an untested
  // second policy change with the independently measured intervention.
  const selected=gate.maps===gate.games&&gate.games>=12&&gate.gained-gate.lost>=2&&
    gate.scoreDelta>0&&gate.candidate.timeouts<=gate.base.timeouts&&
    gate.candidate.attacksPerTurn>=.97*gate.base.attacksPerTurn
  return {...proposal,gate,changed,selected}
}
