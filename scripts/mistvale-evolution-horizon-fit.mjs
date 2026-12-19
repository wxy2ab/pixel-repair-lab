// Successive independent rotations: make a frozen decision first, then
// absorb the complete response surface, including interrupted and lost games.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {setTimeout as delay} from 'node:timers/promises'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {disjoint,reference} from './mistvale-evolution-observe-data.mjs'
import {home,arms,setup,block} from './mistvale-evolution-horizon-games.mjs'
import {oldTrials} from './mistvale-evolution-horizon-compare.mjs'
import {candidates,reward,choice,policySet,fitRank,rank,context,strategies,walk,
  shuffleChance} from './mistvale-evolution-horizon-learn.mjs'
import {portable} from './mistvale-evolution-horizon-portable.mjs'

assert.deepEqual(candidates,arms)
const revision=version([import.meta.url,...['horizon-games','horizon-compare','horizon-learn',
  'horizon-portable','observe-feedback','observe-search'].map(n=>'mistvale-evolution-'+n+'.mjs')])
export const dir=join(home,'fit',revision)
export const folder=n=>join(dir,'before-'+n)
const target=2
const caps=[1,2,4]
const total=(arr,f)=>arr.reduce((s,t)=>s+Number(f(t)),0)

export function chooseVersion(history){
  // Select variations by the results they obtained when frozen on PAST
  // batches, never the retrospectively best training-tree fit.
  const policyScores={},searchScores={}
  for(const key of ['stable','flat','split']){
    policyScores[key]=total(history,r=>(reward(r.outcomes[key])-reward(r.original))/r.players)
  }
  for(const key of strategies){
    searchScores[key]=total(history.filter(t=>t.search),r=>{
      const t=r.search.cost[target][key]
      return (+t.won-.02*t.spent/(target*r.original.actions))/r.players
    })
  }
  const best=s=>Object.keys(s).sort((a,b)=>s[b]-s[a])[0]
  return {policy:best(policyScores),order:best(searchScores),policyScores,searchScores}
}

export function predictSeat(frozen,row,prior){
  const {gates,selection,evidence}=frozen
  const picked=Object.fromEntries(Object.entries(gates).map(([k,g])=>[k,choice(g,row.first)]))
  const policy=picked[selection.policy]
  const query={context:context(row),policy,available:[...prior.map(t=>'once/'+t.arm),
    ...arms.filter(a=>row.results[a].changes.length)]}
  const plans={}
  if(!row.original.win){
    for(const key of strategies)plans[key]=rank(evidence,query,key)
    plans.old=prior.map(t=>({arm:'once/'+t.arm}))
    plans.active=plans[selection.order]
  }
  return {picked,policy,plans}
}

export function evaluateSeat(frozen,row,prior){
  const {picked,policy,plans}=predictSeat(frozen,row,prior)
  const {original,players,seat,id}=row
  const result=arm=>arm==='keep'?original:row.results[arm]
  const info=arm=>{
    const {hash,win,timeout,actions,rounds,losses}=result(arm)
    return {arm,hash,win,timeout,actions,rounds,losses}
  }
  const outcomes=Object.fromEntries(Object.entries({...picked,active:policy}).map(([k,v])=>[k,info(v)]))
  const options=Object.fromEntries(prior.map(t=>['once/'+t.arm,t]))
  for(const arm of arms)if(row.results[arm].changes.length)options[arm]=row.results[arm]
  let search=null
  if(!original.win){
    const old=prior.some(t=>t.win),multi=arms.some(a=>row.results[a].win)
    const cost={}
    for(const n of caps){
      const limit=n*original.actions
      cost[n]={limit,uniform:shuffleChance(options,limit)}
      for(const [key,plan] of Object.entries(plans))cost[n][key]=walk(plan,options,limit)
    }
    search={old,multi,plans,cost}
  }
  return {trial:{id,seat,players,original,outcomes,search},options}
}

export function aggregate(trials){
  const defeats=trials.filter(r=>!r.original.win)
  const byGate={}
  for(const name of ['keep','stable','flat','split','active']){
    const pairs=trials.map(r=>[r.original,r.outcomes[name]])
    byGate[name]={wins:total(pairs,p=>p[1].win),timeouts:total(pairs,p=>p[1].timeout),
      changed:total(pairs,([a,b])=>a.hash!==b.hash),gained:total(pairs,([a,b])=>!a.win&&b.win),
      lost:total(pairs,([a,b])=>a.win&&!b.win)}
  }
  const budget={}
  for(const n of caps){
    const rows=defeats.map(r=>r.search.cost[n])
    const stats={cap:total(rows,t=>t.limit),uniform:total(rows,t=>t.uniform)}
    for(const k of ['old','active',...strategies])stats[k]={
      wins:total(rows,t=>t[k].won),commands:total(rows,t=>t[k].spent),
      incomplete:total(rows,t=>t[k].cut),completed:total(rows,t=>t[k].completed)}
    budget[n]=stats
  }
  const old=total(defeats,r=>r.search.old),multi=total(defeats,r=>r.search.multi)
  const extra=total(defeats,r=>r.search.multi&&!r.search.old)
  const added=defeats.filter(r=>r.search.multi&&!r.search.old).map(({id,seat})=>({id,seat}))
  return {seats:trials.length,failed:defeats.length,old,multi,extra,any:old+extra,
    unresolved:defeats.length-old-extra,added,byGate,budget}
}

export function loadFrozen(n){
  const root=folder(n),get=name=>read(join(root,name+'.json'))
  const summary=get('summary'),model=get('model'),search=get('search')
  assert.equal(summary.revision,revision)
  assert.equal(summary.n,n)
  assert.equal(summary.model,digest(model))
  assert.equal(summary.search,digest(search))
  assert.equal(model.gate.version,4)
  assert.deepEqual(search.gates[search.selection.policy],model.gate)
  return {dir:root,summary,model,search}
}

export async function train({count=24,follow=false,verify=false,packs=[4,12,24]}={}){
  assert.ok(Number.isSafeInteger(count)&&count>=1&&count<=24)
  const env=setup(true),shared=reference().shared
  const rows=[],examples=[],history=[],sources=[]
  for(let n=0;n<=count;n++){
    const gates=policySet(rows),selection=chooseVersion(history)
    const model={shared,gate:gates[selection.policy]}
    const search={selection,gates,evidence:fitRank(examples)}
    const summary={revision,n,manifest:env.key,model:digest(model),search:digest(search),
      training:[...sources],terrains:[...new Set(rows.map(t=>t.terrain))],seats:rows.length}
    const root=folder(n)
    write(root,'model',model,verify)
    write(root,'search',search,verify)
    write(root,'summary',summary,verify)
    if(packs.includes(n))portable(root,verify)
    console.log(JSON.stringify({n,dir:root,gate:model.gate,selection}))
    if(n===count)break
    const path=join(home,'block-'+n+'.json')
    while(follow&&!verify&&!existsSync(path))await delay(10000)
    const book=block(n,env)
    assert.equal(disjoint(rows,book.rows),3*(n+1))
    const current=[]
    for(const row of book.rows){
      const prior=oldTrials(row,n)
      const {trial,options}=evaluateSeat(search,row,prior)
      current.push(trial)
      examples.push({row,options})
    }
    history.push(...current)
    const stats=aggregate(history)
    const receipt={revision,n,frozen:digest(summary),batch:book.hash,trials:current,
      block:aggregate(current),total:stats}
    write(dir,'through-'+n,receipt,verify)
    console.log(JSON.stringify({n,base:stats.byGate.keep.wins,online:stats.byGate.active.wins,
      failed:stats.failed,old:stats.old,multi:stats.multi,extra:stats.extra,
      fixedBudget:stats.budget[target].active,prior:stats.budget[target].old,
      random:stats.budget[target].uniform}))
    sources.push({n,results:digest(receipt),batch:book.hash})
    rows.push(...book.rows)
  }
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{count:{type:'string'},verify:{type:'boolean'},follow:{type:'boolean'},
    packs:{type:'string'}}})
  if(v.packs!==undefined)v.packs=v.packs?v.packs.split(',').map(Number):[]
  await train({...v,count:Number(v.count??24)})
}
