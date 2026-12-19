import assert from 'node:assert/strict'
import {family} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {boost} from './mistvale-evolution-inlet-harbor-pair-forest.mjs'
import {inputs} from './mistvale-evolution-inlet-harbor-pair-policy.mjs'
import {pair,choose} from './mistvale-evolution-inlet-quay-policy.mjs'

export const raw={margin:0,risk:0}
export const config={depth:3,rounds:56,step:.1,prior:8,seed:173}

// Shoal itself was fitted/calibrated on 184-204. Never condition these
// examples on which strategy it selected on a training map. Instead fit
// the complete pair table and ask about the incumbent only at inference.
export function examples(rows,names){
  const arms=Object.keys(rows[0].results).sort(),flip=[],direction=[]
  let sameTrace=0,missing=0,uniquePairs=0
  for(const {c,x,m,results:r} of rows){
    assert.deepEqual(Object.keys(r).sort(),arms)
    if(!x||!m){missing++;continue}
    const v=inputs(names,c,x,m),counts=new Map()
    for(const k of arms)counts.set(r[k].hash,1+(counts.get(r[k].hash)??0))
    const n=counts.size
    uniquePairs+=n*(n-1)/2
    for(let i=0;i<arms.length;i++)for(let j=0;j<i;j++){
      const a=arms[i],b=arms[j],y=r[a],z=r[b],diff=y.win!==z.win
      // Equal weight per map for flip. Retain same-command comparisons:
      // a live policy cannot know that an option will do nothing.
      const w=6/(c.n*arms.length*(arms.length-1))
      flip.push({x:pair(arms,a,b,1).concat(v),w,y:[+diff]})
      if(y.hash===z.hash){assert.equal(diff,false);sameTrace++}
      if(!diff)continue
      // For direction, identical traces share one vote. Both directions
      // together have the weight of one unordered pair of unique traces.
      const weight=3/(c.n*n*(n-1)*counts.get(y.hash)*counts.get(z.hash))
      direction.push({x:pair(arms,a,b,-1).concat(v),w:weight,y:[+y.win]},
        {x:pair(arms,b,a,-1).concat(v),w:weight,y:[+z.win]})
    }
  }
  return {arms,flip,direction,stats:{seats:rows.length,missing,pairs:flip.length,
    discordant:direction.length/2,sameTrace,uniquePairs}}
}

export function fit(rows,names){
  const groups={},stats={}
  for(const [key,rs] of Map.groupBy(rows,t=>family(t.c))){
    const e=examples(rs,names)
    stats[key]=e.stats
    groups[key]={arms:e.arms,flip:boost(e.flip,config),direction:boost(e.direction,config)}
  }
  return {model:{names,groups},stats}
}

export function calibrate(cal){
  const candidates=[{keep:true}]
  for(const margin of [0,.005,.015,.03])for(const risk of [0,.1,.25])candidates.push({margin,risk})
  const table=candidates.map(rule=>{
    let gain=0,loss=0,timeout=0,changes=0
    const byMap=new Map()
    for(const {i,results,pred} of cal){
      const k=choose(pred,rule),a=results[k],b=results[pred.anchor]
      changes+=+(k!==pred.anchor)
      gain+=+(a.win&&!b.win)
      loss+=+(!a.win&&b.win)
      timeout+=a.timeout-b.timeout
      byMap.set(i,(byMap.get(i)??0)+Number(a.win)-Number(b.win))
    }
    const noise=Math.sqrt([...byMap.values()].reduce((s,v)=>s+v*v,0))
    const score=gain-loss-.15*loss-.5*Math.max(0,timeout)-.5*noise
    return {rule,changes,gain,loss,timeout,score}
  })
  table.sort((a,b)=>b.score-a.score||a.loss-b.loss||a.changes-b.changes)
  return {rule:table[0].rule,table}
}
