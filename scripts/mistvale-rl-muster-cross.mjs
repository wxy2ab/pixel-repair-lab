// Swap whole turns, with the original combat stream and all other drivers
// reset. A diagnostic intervention, not a frozen evaluation of playing strength.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {get,save,home,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {mapAt,check} from './mistvale-rl-arena.mjs'
import {policy} from './mistvale-rl-muster-worker.mjs'
import {network} from './mistvale-rl-actor.mjs'

const eq=assert.deepEqual
const training=join(home,'../rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/tempo-ppo-a9955d3b32140432219d/5')
const parent=join(home,'../rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/muster-9a551c13e918e96af71b')
const round=6
function playOne({M,mask},m,k,net,seed,first){
  const g=open(m.config),trace=[],forced=[],switches=[]
  try{
    const combat=g.s.rng=g.s.rng>>>0,view=g.view
    eq(digest(M.mapOf(view()).tiles),m.terrain)
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const players=m.seats.map(i=>{
      const base={...M.v1312Model,memory:{}}
      const old=v=>M.v1312Turn(v,base)
      if(k!==i)return mask.wrap(old)
      const prior=policy(M,net,(seed+Math.imul(i+1,0x9e3779b9))>>>0,null,r=>forced.push(r))
      return mask.wrap(v=>{
        if(v.round>=round&&!switches.length)switches.push(trace.length)
        return ((v.round<round)===(first==='muster')?prior:old)(v)
      })
    })
    const result=play(g,players,undefined,(v,seat,a)=>trace.push([seat,v.round,a]))
    return {data:{combat,trace,result,hash:traceHash(trace)},forced,switches}
  }finally{g.dispose()}
}
export function compare(data,ref,k,switches){
  eq(data.combat,ref.combat)
  const i=switches[0]??ref.trace.length
  eq(data.trace.slice(0,i),ref.trace.slice(0,i))
  if(switches.length===0)eq(data.result,ref.result)
  else{
    eq(switches.length,1)
    eq(data.trace[i].slice(0,2),[k,round])
    eq(ref.trace[i].slice(0,2),[k,round])
  }
  return i
}
function outcome(d,k){
  return {win:d.result.winner===k,rounds:d.result.rounds,out:d.result.outAt[k],
    timeout:d.result.reason==='timeout',remnant:d.result.remnantTurns[k],hash:d.hash}
}
export function run(){
  const weights=get(join(training,'trial-0'),'policy'),net=network(weights)
  const prior=get(parent,'prior/summary')
  eq(get(parent,'plan').split,'search')
  const code=version(['mistvale-rl-muster-cross.mjs','mistvale-rl-muster-worker.mjs',
    'mistvale-rl-muster.mjs','mistvale-rl-tempo.mjs','mistvale-rl-arena.mjs','mistvale-rl-actor.mjs',
    'mistvale-rl-observe.mjs','mistvale-rl-field.mjs','mistvale-rl-town.mjs','mistvale-rl-menu.mjs'])
  const plan={engine:environment(),code,split:'search',model:digest(weights),prior:digest(prior),round,
    maps:[84,85,86],rule:'Reset each driver once. Play rounds 1-5 with first, next controlled turn onward with the other. Never pass hidden state between players.'}
  const out=join(parent,'cross-'+digest(plan).slice(0,18))
  save(out,'plan',plan)
  console.log(out)
  const rt=runtime(),rows=[]
  try{
    for(const j of plan.maps){
      const m=mapAt(j)
      const teacher=get(join(training,'vs-v1312','v1312',String(j)),'control')
      eq([teacher.meta.j,teacher.meta.map,teacher.meta.seat,teacher.meta.rival],[j,digest(m),null,'v1312'])
      check(rt,m,teacher.data)
      for(const k of m.seats){
        const pupil=get(join(parent,'prior',j+'-'+k),'episode')
        eq([pupil.meta.weights,pupil.meta.map,pupil.meta.active,pupil.meta.seed],[plan.model,digest(m),[k],681926+j])
        const row={j,k,baseline:outcome(teacher.data,k),prior:outcome(pupil.data,k)}
        for(const first of ['muster','v1312']){
          const ref=first==='muster'?pupil.data:teacher.data
          const key=[j,k,first].join('-')
          const one=existsSync(join(out,key+'.json'))?get(out,key):playOne(rt,m,k,net,pupil.meta.seed,first)
          check(rt,m,one.data)
          const i=compare(one.data,ref,k,one.switches)
          save(out,key,one)
          row[first]={...outcome(one.data,k),i,switched:!!one.switches.length,limits:one.forced.length}
          console.log(j,k,first,'first',i,row[first].switched,one.data.result.winner,one.data.result.rounds)
        }
        rows.push(row)
      }
    }
    const summary=Object.fromEntries(['baseline','prior','muster','v1312'].map(key=>[key,{
      wins:rows.filter(t=>t[key].win).length,timeout:rows.filter(t=>t[key].timeout).length,
      switched:rows.filter(t=>t[key].switched).length}]))
    save(out,'summary',{summary,rows})
    console.log(JSON.stringify(summary))
  }finally{rt.close()}
}
if(import.meta.main)run()
