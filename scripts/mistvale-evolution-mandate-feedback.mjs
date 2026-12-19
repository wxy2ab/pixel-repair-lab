// Replay the policy's own game. A retry may undo a commitment or change
// an offer already seen. Nothing beyond that commitment is observable.
import assert from 'node:assert/strict'
import {fit} from './mistvale-evolution-rendezvous-learn.mjs'
import {value} from './mistvale-evolution-rendezvous-zones.mjs'
import {preferred} from './mistvale-evolution-joint-compare.mjs'
import {liveFeatures,sequence} from './mistvale-evolution-mandate-policy.mjs'
import {examples,delta} from './mistvale-evolution-mandate-learn.mjs'

export function prefix({events},primary){
  const observed=[]
  for(const e of events){
    observed.push(e)
    if(e.arms.includes(primary))return observed
  }
  assert.equal(primary,0,'decision missing from observed prefix')
  return observed
}
const order=[1,3,4,2,0]
const mask=arm=>order.map(k=>+(arm===k))
function known(arm,g){
  return [...mask(arm),+g.win,+g.timeout,g.rounds,g.losses,g.actions/Math.max(1,g.rounds)]
}
export function offers(events,history){
  const used=history.map(t=>t.arm)
  const available=events.flatMap(e=>e.arms)
  const main=history[0],done=history[1]
  const context=[...known(main.arm,main.game),...(done?known(done.arm,done.game):Array(10).fill(0)),
    ...[1,3,4].map(a=>+available.includes(a))]
  const out=[]
  for(const arm of order){
    if(used.includes(arm)||arm&&!available.includes(arm))continue
    const slot=arm?events.findIndex(e=>e.arms.includes(arm)):events.length-1
    const e=events[slot]
    // Undoing a decision uses its own context; pad the different offer types.
    const x=arm?e.x:[...e.x,...Array(69-e.x.length).fill(0)]
    out.push({arm,x:[...context,slot,e.offset/Math.max(1,main.game.actions),...x]})
  }
  return out
}
function label(best,game){
  const improves=preferred(best,game)===game&&best!==game
  return [+improves,+game.win,+game.timeout]
}
export function replay(row,primary,ranker){
  const events=prefix(row,primary)
  const history=[{arm:primary,game:row.games[primary]}],samples=[]
  let best=history[0].game
  for(let i=0;i<2;i++){
    const menu=offers(events,history)
    if(!menu.length)break
    const score=t=>ranker?value(ranker[t.arm],t.x)[0]:0
    const choice=menu.reduce((a,b)=>score(b)>score(a)?b:a)
    // Only the chosen outcome becomes available for the next prediction.
    const game=row.games[choice.arm]
    samples.push({...choice,key:row.key,y:label(best,game)})
    history.push({arm:choice.arm,game})
    best=preferred(best,game)
  }
  return {events,history,samples,best}
}
// Exhaustively replay initial training games, with each possible primary
// policy and first retry. Future panels only contribute ordered attempts.
export function warm(rows){
  const policy=examples(rows).map(({key,x,arm,row})=>({key,x,arm,y:delta(row.games[arm],row.games[0])}))
  const search=[]
  for(const r of rows){
    for(const primary of [0,...r.events.flatMap(t=>t.arms)]){
      const events=prefix(r,primary)
      const start={arm:primary,game:r.games[primary]}
      const add=(menu,best)=>{
        for(const t of menu)search.push({...t,key:r.key,y:label(best,r.games[t.arm])})
      }
      const menu=offers(events,[start])
      add(menu,start.game)
      for(const {arm} of menu){
        const next={arm,game:r.games[arm]}
        add(offers(events,[start,next]),preferred(start.game,next.game))
      }
    }
  }
  return {policy,search}
}
// A label for an offer needs two observed completions. For an earlier
// declined offer, skipping it leads to the observed primary. At the final
// commitment require an actual rollback, even for two simultaneous arms.
export function teach(key,{events,history}){
  const samples=[],seen=[],primary=history[0]
  const game=new Map(history.map(t=>[t.arm,t.game]))
  for(const event of events){
    const accepted=event.arms.includes(primary.arm)
    const skip=accepted?game.get(0):primary.game
    for(const arm of event.arms)if(skip&&game.has(arm)){
      samples.push({key,arm,x:liveFeatures(event,seen),y:delta(game.get(arm),skip)})
    }
    seen.push(event.arms[0])
  }
  return samples
}
export function train({policy,search},stale){
  const models=(data,arms,leaf,seed)=>Object.fromEntries(arms.map(arm=>[arm,fit(
    data.filter(t=>t.arm===arm),{trees:36,depth:6,draws:28,leaf,seed:seed+277*arm})]))
  const j=stale.live%3
  return {gate:{models:models(policy,[1,2,3,4],[22,36,12][j],417),
    margin:[.02,.05,0][j],risk:[.12,.35,.03][j]},
    ranker:models(search,order,[25,52,14][stale.search%3],529)}
}
export function assess(rows,gate,ranker){
  const result={wins:0,timeouts:0,cost:[0,0],solved:[0,0],improved:[0,0],lossBudget:[0,0]}
  const policy=[],search=[],decisions=[]
  for(const r of rows){
    const primary=sequence(gate,r.events),trial=replay(r,primary,ranker)
    const {history,samples}=trial,base=history[0].game
    policy.push(...teach(r.key,trial))
    search.push(...samples)
    decisions.push(history.map(t=>t.arm))
    result.wins+=+base.win
    result.timeouts+=+base.timeout
    let best=base
    for(let j=0;j<2;j++){
      const step=history[j+1]
      if(step){
        result.cost[j]++
        result.lossBudget[j]+=+!base.win
        best=preferred(best,step.game)
      }
      result.solved[j]+=+best.win
      result.improved[j]+=+(base.win&&base!==best)
    }
    assert.equal(best,trial.best)
  }
  return {result,decisions,policy,search}
}
export function promotes(old,trial){
  for(const k of ['wins','timeouts','cost','lossBudget'])assert.deepEqual(old[k],trial[k])
  return trial.solved[0]>=old.solved[0]&&trial.solved[1]>=old.solved[1]&&
    trial.solved.some((v,i)=>v>old.solved[i])
}
