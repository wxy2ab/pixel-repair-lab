import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {home} from './mistvale-evolution-truce-games.mjs'
import {frames} from './mistvale-evolution-truce-frames.mjs'
import {forecast,learner} from './mistvale-evolution-truce-radar.mjs'
const revision=version([import.meta.url,'mistvale-evolution-truce-frames.mjs','mistvale-evolution-truce-radar.mjs'])
const id=t=>t.i+'/'+t.seat
function measure(rows){
  const targeted=rows.filter(t=>t.attack)
  const brier=(k,y)=>rows.reduce((s,t)=>s+(t[k]-Number(t[y]))**2,0)/rows.length
  const alert=k=>{
    const flags=rows.filter(t=>t[k]>=.25)
    const correct=flags.filter(t=>t.attack)
    return {flags:flags.length,correct:correct.length,bursts:correct.filter(t=>t.burst).length,
      loss:flags.filter(t=>!t.win).length}
  }
  return {rounds:rows.length,attacks:targeted.length,bursts:targeted.filter(t=>t.burst).length,
    wins:rows.filter(t=>t.win).length,
    brier:{clock:brier('schedule','attack'),position:brier('danger','attack'),
      outlook:brier('outlook','win'),victory:brier('victory','win')},
    direct:alert('direct'),schedule:alert('schedule'),danger:alert('danger')}
}
function setup(){
  const g=frames()
  const plan={revision,data:g.key,hash:g.summary.hash,first:33,end:42,threshold:.25}
  const key=digest(plan),dir=join(home,'survey',key)
  return {g,plan,key,dir}
}
export function survey(){
  const {plan,key,dir}=setup(),rows=get(dir,'rows'),models=get(dir,'models'),summary=get(dir,'summary')
  assert.deepEqual(plan,get(dir,'plan'))
  assert.equal(key,summary.key)
  assert.equal(digest(rows),summary.hash)
  assert.equal(digest(models),summary.models)
  return {plan,key,dir,rows,models,summary}
}
export function run(verify=false){
  const {g,plan,key,dir}=setup(),models={},rows=[],history=[],terrains=new Set()
  const events={frames:0,updates:0,intent:0,roles:0,partners:0,redirect:0}
  for(let n=33;n<=42;n++){
    const block=g.rows.filter(t=>t.index===n)
    assert.equal(block.length,54)
    for(const terrain of new Set(block.map(t=>t.terrain))){
      assert.ok(!terrains.has(terrain))
      terrains.add(terrain)
    }
    const fresh=[]
    for(const t of block){
      const {i,seat,players}=t
      for(const [j,{offset,p,target}] of t.frames.entries()){
        events.frames++
        if(j){
          events.updates++
          for(const k of ['intent','roles','partners','redirect'])events[k]+=Number(!!p.change[k])
        }
        const prediction=n>33?forecast(models[n-1],p):null
        if(!target)continue // no subsequent end-of-turn exposure window
        const attack=target.targeted,win=t.base.win
        fresh.push({p,attack,win})
        if(prediction)rows.push({n,i,seat,players,offset,round:p.round,town:p.town,direct:p.direct>0,
          ...prediction,attack,burst:target.burst,win})
      }
    }
    history.push(...fresh)
    models[n]=learner(history)
  }
  const first=[...Map.groupBy(rows,id).values()].flatMap(g=>{
    const t=g.find(t=>t.danger>=.25)
    return t?[t]:[]
  })
  const split=fn=>Object.fromEntries([...Map.groupBy(rows,fn)].map(([k,group])=>[k,measure(group)]))
  const summary={key,hash:digest(rows),models:digest(models),events,all:measure(rows),alerts:measure(first),
    players:split(t=>t.players),town:split(t=>t.town?'limited':'unlimited'),batch:split(t=>t.n)}
  for(const [k,val] of Object.entries({plan,models,rows,summary}))write(dir,k,val,verify)
  console.log(JSON.stringify({key,events,all:summary.all,first:summary.alerts}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
