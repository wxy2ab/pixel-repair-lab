// Train a live player and a separate conditional replay scheduler against
// actual Shoal responses. Lock every selected seat before revealing a label.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {has,source,control,limit,setup} from './mistvale-evolution-inlet-lance-control.mjs'
import {release,runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {trial} from './mistvale-evolution-inlet-lance-sortie-game.mjs'
import {old,decide} from './mistvale-evolution-inlet-lance-sortie-pick.mjs'
import {arms as adaptive} from './mistvale-evolution-inlet-lance-sortie-policy.mjs'
import {warm,assess} from './mistvale-evolution-inlet-lance-sortie-fit.mjs'
import {openings} from './mistvale-evolution-inlet-lance-sortie-open.mjs'
import {init,exportPolicy,priority,replay,score,teach} from './mistvale-evolution-inlet-lance-sortie-train.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-sortie-loop.mjs')].sort())
export const root=join(home,'lance-sortie-loop',revision)
const pilot=[21,30,9,4,14]
export const order=[...pilot,...Array.from({length:limit},(_,j)=>j).filter(j=>!pilot.includes(j))]
export function seats(m,k){
  if(m.config.victory!=='leaders')return []
  return m.players===2?m.seats:[k%m.players]
}
export function totals(rows){
  const byPlayers=Object.fromEntries([...Map.groupBy(rows,r=>r.x.n)].map(([n,r])=>[n,score(r)]))
  return {byPlayers,pilot:score(rows.filter(r=>r.j<36)),later:score(rows.filter(r=>r.j>=36))}
}
export function task(model,frozen,j,seat,x){
  const arms=x.n===2?[...adaptive,...old]:[...adaptive]
  const plan=decide(model,x,arms),compare={wing:'wing',escort:'escort'}
  if(x.n===2)Object.assign(compare,{frozen:decide(frozen,x,old).routes.auto,arrow:'arrow',column:'column'})
  return {j,seat,x,arms,plan,compare}
}
export function explore(state,t,b,fetch){
  const proofs={},ys={base:b}
  const read=(a,left)=>{
    if(!proofs[a]){
      proofs[a]=fetch(a)
      ys[a]=proofs[a].y
    }
    const y=ys[a]
    return y.actions>left?{cost:left}:{cost:y.actions,y}
  }
  const run=adaptive=>replay(state,t.x,b,t.arms,read,adaptive)
  const learned=run(true),fixed=run(false)
  for(const a of t.arms)if(!proofs[a])read(a,Infinity)
  const results={base:b,...Object.fromEntries(t.arms.map(a=>[a,ys[a]]))}
  const r=assess(state,t,results)
  eq(r.runs,{fixed,adaptive:learned})
  return {...r,proofs}
}
export async function run(mode,n=limit){
  assert.ok(['run','follow','verify','replay'].includes(mode)&&Number.isSafeInteger(n)&&n>0&&n<=limit)
  const verify=mode==='verify'||mode==='replay',unlock=verify?()=>{}:lock(root)
  let rt
  try{
    const {state:seed,model:frozen,seen,stamp}=warm(),state=init()
    // The old opponent is a downweighted prior, not strong-opponent credit.
    state.history=seed.history.map(r=>({...r,weight:.45}))
    const plan={revision,split:'search',limit,order,pilot,stamp,release,controls:digest(setup()),
      engine:environment(),initial:digest(state),frozen:digest(frozen),
      protocol:'Leader games only. Both duel seats. One rotating seat per 3/4 player board. Score by player count. Commit the whole board before exploration. Observe labels only after paid commands. Then complete all actions and train.'}
    save(root,'plan',plan,verify)
    console.log(root)
    const stop=()=>!verify&&existsSync(join(root,'STOP')),counts={2:0,3:0,4:0},rows=[]
    let chain=digest(plan)
    for(let i=0;i<n;i++){
      const j=order[i],tag='closed-'+i,closed=existsSync(join(root,tag+'.json')),check=closed||verify
      while(!has(j)){
        if(stop())return
        assert.ok(!check&&mode==='follow')
        await wait(25000)
      }
      if(stop())return
      const src=source(j),{m,stamp}=src,d=join(root,'map-'+j)
      assert.ok(!seen.has(m.terrain));seen.add(m.terrain)
      const selected=seats(m,counts[m.players])
      let record=null
      if(selected.length){
        counts[m.players]++
        const ref=control(src),views=openings(rt??=runtime(),m,ref.data)
        const model=exportPolicy(state),tasks=selected.map(k=>task(model,frozen,j,k,views[k].x))
        const ticket={i,j,stamp,chain,m,views,prior:digest(state),player:digest(model),tasks}
        save(d,'ticket',ticket,check)
        const budget=tasks.map(t=>{
          const b=src.rows[t.seat].b
          return {b,first:priority(state,t.x,b,{},2*b.actions,t.arms)}
        })
        const bids={ticket:digest(ticket),budget}
        save(d,'bids',bids,check)
        const key=digest(bids),batch=[]
        for(const [k,t] of tasks.entries()){
          if(stop())return
          const {seat}=t
          const roll=a=>trial(rt,m,ref,seat,a,views[seat],d,key,mode==='replay'?'replay':check?'verify':'run')
          const result=explore(state,t,budget[k].b,roll)
          eq(Object.keys(result.proofs)[0],budget[k].first[0].a)
          save(d,'seat-'+seat,result,check)
          batch.push(result)
        }
        teach(state,model,batch)
        rows.push(...batch)
        const next=exportPolicy(state)
        save(d,'model',next,check)
        record={key,batch:digest(batch),model:digest(next),pick:next.pick,after:digest(state)}
      }
      const s={i,j,stamp,chain,counts,record,total:totals(rows)}
      save(root,tag,s,check)
      chain=digest(s)
      if(record&&!check)console.log(i,j,record.pick,JSON.stringify(s.total.byPlayers[m.players]))
    }
    const end={chain,counts,total:totals(rows),player:digest(exportPolicy(state))}
    if(n===limit)save(root,'summary',end,verify)
    console.log(n,chain,JSON.stringify(counts))
  }finally{rt?.close();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  await run(process.argv[2]?.slice(2),+(process.argv[3]??limit))
}
