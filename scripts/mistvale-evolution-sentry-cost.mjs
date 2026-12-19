// Freeze both public guard-cost tests before consuming the next block.
// Conditional branches are deterministic: rejection reuses the parent,
// acceptance reuses the exact joint rollout from the same decision.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {setup,receipt,readRow,revision as lab} from './mistvale-evolution-sentry-lab.mjs'
import {home} from './mistvale-evolution-sentry-lab.mjs'
import {preservation,constrained} from './mistvale-evolution-sentry-strike.mjs'
import {parent} from './mistvale-evolution-council-games.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'

const revision=version([import.meta.url,'mistvale-evolution-sentry-strike.mjs','mistvale-evolution-sentry-policy.mjs'])
export const location=join(home,'cost',digest([lab,revision]))
const plan={revision,lab,observed:[10],future:[11,13,14],rules:['armed','net'],reference:'joint'}
function capture(M,db,t){
  const {value:d,hash}=receipt(db,t,'scan')
  if(!d)return {hash,price:null}
  const {base,proof}=db.load(t)
  const g=open(proof.row.config)
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,base.combat)
    let remnant=false
    for(const [j,[k,r,a]] of base.trace.entries()){
      assert.equal(g.side,k)
      assert.equal(g.s.round,r)
      if(!remnant&&!g.s.units.some(v=>!v.side&&v.type==='leader')){
        g.remnantTurns[k]++
        remnant=true
      }
      if(j===d.offset){
        assert.deepEqual([k,r,a],[t.seat,d.round,d.pick.prior])
        const v=g.view()
        v.config.seed=0
        return {hash,price:preservation(M,v,d.pick)}
      }
      assert.ok(g.act(a))
      if(k!==g.side||a.kind==='end')remnant=false
    }
    throw Error('Missing decision')
  }finally{g.dispose()}
}
export function outcomes(rows,prices,rule){
  assert.equal(rows.length,prices.length)
  const score={base:0,wins:0,gained:0,lost:0,active:0,changed:0}
  for(const [j,t] of rows.entries()){
    assert.equal(prices[j].hash,t.links.scan)
    const accept=rule==='joint'?!!t.decision:!!prices[j].price?.[rule]
    const v=accept?t.joint:t.base
    score.base+=Number(t.base.win)
    score.active+=Number(accept)
    score.wins+=Number(v.win)
    score.gained+=Number(v.win&&!t.base.win)
    score.lost+=Number(!v.win&&t.base.win)
    score.changed+=Number(v.hash!==t.base.hash)
  }
  return score
}
function sample(M,db,rows,prices){
  const evidence=[]
  for(const rule of plan.rules){
    for(const approved of [false,true]){
      const candidates=rows.filter((t,j)=>t.decision&&!!prices[j].price?.[rule]===approved&&t.joint.hash!==t.base.hash)
      const r=candidates.sort((a,b)=>a.base.actions+a.joint.actions-b.base.actions-b.joint.actions)[0]
      if(!r)continue
      const {proof}=db.load(db.tasks[r.j]),calls=[]
      assert.equal(proof.row.rival,'v1312')
      const data=match(M,proof,ctx=>{
        const team=parent(ctx,db.policy)
        return checked(M,team,constrained(M,team,db.intent,rule,e=>calls.push(e)))
      })
      assert.deepEqual(calls,[{round:r.decision.round,pick:r.decision.pick,mode:approved?'joint':false,price:prices[r.j].price}])
      assert.equal(data.hash,approved?r.joint.hash:r.base.hash)
      evidence.push({rule,approved,i:r.i,seat:r.seat,hash:data.hash})
    }
  }
  return evidence
}
export function run(index,{verify=false,preflight=false,repeat=false}={}){
  assert.ok([...plan.observed,...plan.future].includes(index))
  write(location,'plan',plan,verify)
  const db=setup(index),dir=join(location,String(index))
  const M=runtime(),undo=installKnownForts(M)
  try{
    const prices=db.tasks.map(t=>capture(M,db,t))
    write(dir,'prices',prices,verify)
    console.log(JSON.stringify({location,index,priced:prices.filter(t=>t.price).length}))
    if(preflight)return
    const rows=db.tasks.map(t=>readRow(db,t)),src=read(join(db.dir,'summary.json'))
    assert.equal(src.hash,digest(rows))
    const summary={source:digest(src),hash:digest(prices),rules:Object.fromEntries(
      [plan.reference,...plan.rules].map(k=>[k,outcomes(rows,prices,k)]))}
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary))
    if(repeat){
      assert.doesNotMatch([...process.execArgv,process.env.NODE_OPTIONS].join(' '),/mistvale-v13-fast/)
      const evidence=sample(M,db,rows,prices)
      write(dir,'verified',{source:digest(summary),evidence},verify||existsSync(join(dir,'verified.json')))
      console.log(JSON.stringify(evidence))
    }
    return summary
  }finally{undo()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{indices:{type:'string'},verify:{type:'boolean'},preflight:{type:'boolean'},repeat:{type:'boolean'}}})
  for(const i of (v.indices??'10').split(','))run(Number(i),v)
}
