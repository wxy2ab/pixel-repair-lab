// Evaluate the additional building programs chronologically. A first
// offer is enough to try a limit, never inspect whether a later offer
// will materialize. A duplicate trajectory also consumes full budget.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {setTimeout as delay} from 'node:timers/promises'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as depth} from './mistvale-evolution-decision-depth.mjs'
import {readRows} from './mistvale-evolution-race-data.mjs'
import {dir as old,loadFrozen} from './mistvale-evolution-horizon-fit.mjs'
import {walk} from './mistvale-evolution-horizon-learn.mjs'

const revision=version([import.meta.url,'mistvale-evolution-decision-depth.mjs',
  'mistvale-evolution-race-data.mjs','mistvale-evolution-horizon-fit.mjs'])
export const dir=join(depth,'selection',revision)
const add=['growth/1','growth/2']
const sum=(a,f)=>a.reduce((v,r)=>v+Number(f(r)),0)

// Estimate coverage not already supplied by earlier choices. Weight each
// old terrain equally. The smoothing target for additional options is their
// marginal rate over all eligible old seats, including original timeouts.
export function rankNext(history,order,players,locked){
  const candidates=order.map(t=>t.arm)
  if(candidates.includes('growth'))candidates.push(...add)
  const out=order.slice(0,locked).map(({arm})=>({arm}))
  while(out.length<candidates.length){
    const options=[]
    for(const arm of candidates){
      if(out.some(t=>t.arm===arm))continue
      let wins=0,count=0,miss=0,recovered=0,cost=0
      for(const t of history){
        const p=t.trials[arm]
        if(!p)continue
        const weight=(players===t.players?2:1)/t.players
        count+=weight
        wins+=weight*p.win
        cost+=weight*Math.min(3,p.actions/t.original.actions)
        if(!out.every(c=>t.trials[c.arm]&&!t.trials[c.arm].win))continue
        miss+=weight
        recovered+=weight*p.win
      }
      const rate=(wins+1)/(count+8),conditional=(recovered+5*rate)/(miss+5)
      const scale=(cost+5)/(count+5)
      options.push({arm,rate,conditional,scale,score:conditional/Math.sqrt(scale)})
    }
    options.sort((a,b)=>b.score-a.score)
    out.push(options[0])
  }
  return out
}
function samples(){
  const {info,rows}=readRows(),compiled=read(join(depth,'summary.json'))
  const all=[2,3,4].flatMap(n=>{
    const book=read(join(depth,'players-'+n+'.json'))
    assert.equal(book.key,compiled.key)
    return book.rows
  })
  assert.equal(compiled.hash,digest(all))
  assert.equal(all.length,rows.length)
  const seen=new Set()
  for(const {j,i,seat,players,runs} of all){
    assert.ok(!seen.has(j))
    seen.add(j)
    const row=rows[j]
    assert.deepEqual([row.id,row.seat,row.q.players],['train-'+i,seat,players])
    assert.equal(runs[0].hash,row.q.original.hash)
    assert.equal(runs[3].hash,row.trials.growth?.result.hash??row.q.original.hash)
    row.prefix=runs
  }
  return {plan:{revision,source:digest(info),investment:digest(compiled),warm:12,caps:[1,2,4]},rows}
}

const variants=['reference','conditional','protect','append']
function describe(trials,limits){
  const stats={}
  for(const n of limits){
    stats[n]={}
    for(const name of variants){
      const won=t=>t.budget[n][name].won,base=t=>t.budget[n].reference.won
      stats[n][name]={wins:sum(trials,won),added:sum(trials,t=>won(t)&&!base(t)),
        lost:sum(trials,t=>!won(t)&&base(t)),spent:sum(trials,t=>t.budget[n][name].spent)}
    }
  }
  return stats
}
export async function train({verify=false,follow=false}={}){
  if(follow&&!verify)while(!existsSync(join(depth,'summary.json')))await delay(10000)
  const {plan,rows}=samples(),history=[],checked=[],extra=[]
  write(dir,'plan',plan,verify)
  let prev=digest(plan)
  for(let n=0;n<24;n++){
    const {summary}=loadFrozen(n),b=read(join(old,'through-'+n+'.json'))
    assert.equal(digest(summary),b.frozen)
    const samples=rows.slice(n*9,n*9+9),current=[],results=[]
    for(const [j,row] of samples.entries()){
      const {id,seat,q:{players,original},terrain,prefix}=row
      assert.ok(!summary.terrains.includes(terrain))
      if(original.win)continue
      const ref=b.trials[j]
      assert.deepEqual([ref.id,ref.seat,ref.original],[id,seat,original])
      const order=ref.search.plans.active
      const orders={reference:order.map(({arm})=>({arm})),
        conditional:rankNext(history,order,players,0),
        protect:rankNext(history,order,players,1),
        append:rankNext(history,order,players,order.length)}
      // Only after ranking is fixed, look up the actual continuations.
      const trials=Object.fromEntries(Object.entries(row.trials).map(([k,t])=>[k,t.result]))
      const earlier=Object.values(trials).some(t=>t.win)
      if(trials.growth)for(const [i,k] of add.entries())trials[k]=prefix[i+1]
      if(!earlier&&Object.values(trials).some(t=>t.win))extra.push({id,seat,players,
        programs:add.filter(k=>trials[k]?.win)})
      current.push({id,players,original,trials})
      if(n<plan.warm)continue
      const budget={}
      for(const m of plan.caps){
        budget[m]=Object.fromEntries(variants.map(k=>[k,walk(orders[k],trials,m*original.actions)]))
        assert.deepEqual(budget[m].reference,ref.search.cost[m].active)
        if(budget[m].reference.won)assert.deepEqual(budget[m].append,budget[m].reference)
      }
      results.push({id,seat,terrain,players,orders,budget})
    }
    const entry={n,prev,training:history.length,source:digest(b),results}
    write(dir,'through-'+n,entry,verify)
    prev=digest(entry)
    history.push(...current)
    checked.push(...results)
  }
  const earlier=sum(history,t=>Object.entries(t.trials).some(([k,g])=>!add.includes(k)&&g.win))
  const coverage={lost:history.length,earlier,now:earlier+extra.length,extra}
  const result={prev,plan:digest(plan),checked:checked.length,coverage,stats:describe(checked,plan.caps)}
  write(dir,'summary',result,verify)
  console.log(JSON.stringify({dir,...result}))
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},follow:{type:'boolean'}}})
  await train(v)
}
