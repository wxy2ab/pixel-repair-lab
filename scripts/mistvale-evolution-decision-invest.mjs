// A continuation model for the live investment program. Learn backward
// from each actual pair of capped games. At inference a refusal ends
// the program immediately; no observation from a later offer is read.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {setTimeout as delay} from 'node:timers/promises'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {atPoints} from './mistvale-evolution-observe-data.mjs'
import {setup,block,home} from './mistvale-evolution-horizon-games.mjs'
import {state} from './mistvale-evolution-decision-state.mjs'
import {dir as depth} from './mistvale-evolution-decision-depth.mjs'

const revision=version([import.meta.url,...['decision-depth','decision-state','observe-data',
  'race-view','race-economy','race-detail','horizon-games'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(depth,'policy',revision)

export function inputs(x,e){
  const {action:a,original:b,features:f}=e
  const left=k=>x[k]-(f.cost[k]??0)
  const scale=(v,k)=>v/(k+Math.abs(v))
  const delays=+(x.city&&x.buildingGap>0&&b.op==='build'&&a.op!=='build')
  const scarce=['wood','stone','metal','gem','crystal'].filter(k=>f.cost[k]>0&&!left(k)).length
  return [1,x.players-3,x.city,x.fog,delays,scale(x.buildingGap,2),scale(x.projectGap,2),
    +!!x.actionsLeft,+(x.actionsLeft===1),+!x.troopOptions,scale(x.troopOptions,3),
    scale(x.potion,1),x.potionReady,x.marketSupplyConflict,
    scale(x.supplyGapGold,12),scale(x.recruitGap,5),scale(x.safeSaleGold,12),
    scale(x.gold,18),scale(x.income,10),scale(x.stockValue,60),scale(x.materialIncome,15),
    scale(x.own,6),scale(x.foes,8),x.powerLead,x.lordHealth,scale(x.remaining,20),
    scale(f.pricePaid,15),scale(f.gain,3),scale(f.payback,4),scale(f.goldGain,3),
    scale(f.goldAfter-f.originalGoldAfter,4),scale(scarce,1),scale(left('wood'),4),
    scale(left('stone'),4),scale(left('metal'),3),scale(left('gem'),2),scale(left('crystal'),2),
    +(f.cost.gem>0&&!left('gem')),+(a.op==='upgrade'),+(a.type==='market'),
    +(a.type==='armory'),+(b.kind==='recruit'),+(b.op==='build'),+(b.op==='upgrade')]
}
export function accept(model,x,e){
  const z=inputs(x,e)
  const value=z.reduce((n,v,i)=>n+v*model[i],0)
  if(!Number.isFinite(value)||model.length!==z.length)throw Error('Invalid investment decision')
  return value>0
}
export function stopAt(policy,offers,index=0){
  for(let j=index;j<offers.length;j++){
    const {x,e}=offers[j]
    if(!accept(policy[j],x,e))return j
  }
  return offers.length
}
function regression(rows){
  const d=rows[0].z.length,w=new Float64Array(d),r=Float64Array.from(rows,t=>t.y)
  for(const t of rows)assert.ok(t.z.every(Number.isFinite)&&t.z.length===d)
  for(let iter=0;iter<18;iter++){
    for(let j=0;j<d;j++){
      const penalty=j?18:2
      let g=-penalty*w[j],h=penalty
      for(let i=0;i<rows.length;i++){
        const t=rows[i],x=t.z[j]
        g+=t.weight*x*r[i]
        h+=t.weight*x*x
      }
      const delta=g/h
      w[j]+=delta
      for(let i=0;i<rows.length;i++)r[i]-=rows[i].z[j]*delta
    }
  }
  return [...w].map(v=>Number(v.toFixed(9)))
}
const value=t=>Number(t.win)-.1*Number(t.timeout)
export function fit(history){
  const policy=[]
  for(let j=2;j>=0;j--){
    const rows=[]
    for(const {offers,players,runs} of history){
      if(j>=offers.length)continue
      const next=stopAt(policy,offers,j+1)
      const {x,e}=offers[j]
      rows.push({weight:3/players,z:inputs(x,e),y:value(runs[next])-value(runs[j])})
    }
    policy[j]=regression(rows)
  }
  return policy
}
function extract(){
  const db=setup(true),M=runtime(),restore=installKnownForts(M)
  const summary=read(join(depth,'summary.json')),archive=[]
  try{
    for(const n of [2,3,4]){
      const b=read(join(depth,'players-'+n+'.json'))
      assert.equal(b.key,summary.key)
      archive.push(...b.rows)
    }
    assert.equal(digest(archive),summary.hash)
    const full=Array.from({length:24},(_,j)=>block(j,db).rows).flat()
    const rows=archive.sort((a,b)=>a.j-b.j).map(({j,i,players,seat,runs,edits},index)=>{
      assert.equal(index,j)
      const task=db.plan.tasks[j]
      assert.deepEqual(task,{i,players,seat})
      const {proof}=db.get(task),g=full[j].results.growth
      assert.equal(g.hash,runs[3].hash)
      assert.deepEqual(edits,g.changes)
      const offers=[]
      if(edits.length){
        const {data,link}=packed(join(home,'games',g.input+'.json.gz'))
        assert.equal(link,g.link)
        assert.equal(link,digest([g.input,data]))
        offers.push(...atPoints(M,{proof,base:data},edits,(v,e)=>{
          const x=state(M,v),quote=M.economy.quote(v,e.action)
          assert.equal(x.gold,e.features.gold)
          assert.deepEqual(quote.cost,e.features.cost)
          assert.ok(inputs(x,e).every(Number.isFinite))
          return {x,e}
        }))
      }
      return {i,players,seat,terrain:proof.row.terrain,runs,offers}
    })
    return {rows,summary}
  }finally{restore()}
}
const methods=['base','full','adaptive','continueOnly']
function stats(rows){
  return Object.fromEntries(methods.map(k=>{
    const count=f=>rows.filter(t=>f(t[k],t.base,t.full)).length
    return [k,{wins:count(t=>t.win),timeouts:count(t=>t.timeout),
      added:count((t,b)=>t.win&&!b.win),lost:count((t,b)=>!t.win&&b.win),
      vsFull:count((t,b,a)=>t.win&&!a.win)-count((t,b,a)=>!t.win&&a.win),
      stops:[0,1,2,3].map(j=>count(t=>t.edits===j))}]
  }))
}
export async function train({verify=false,follow=false}={}){
  if(follow&&!verify)while(!existsSync(join(depth,'summary.json')))await delay(10000)
  const {rows,summary}=extract()
  const plan={revision,source:digest(summary),input:digest(rows),start:12}
  write(dir,'plan',plan,verify)
  write(dir,'data',rows,verify)
  const trials=[]
  let prev=digest(plan)
  for(let n=plan.start;n<=24;n++){
    const history=rows.slice(0,9*n),policy=fit(history)
    const terrains=[...new Set(history.map(t=>t.terrain))]
    assert.equal(terrains.length,3*n)
    const frozen={n,prev,terrains,policy}
    write(dir,'before-'+n,frozen,verify)
    if(n===24){
      const output={prev,model:digest(frozen),seats:trials.length,stats:stats(trials),
        byPlayers:[2,3,4].map(players=>({players,stats:stats(trials.filter(t=>t.players===players))}))}
      write(dir,'summary',output,verify)
      console.log(JSON.stringify({dir,stats:output.stats}))
      return
    }
    const block=rows.slice(n*9,n*9+9).map(({i,seat,players,terrain,offers,runs})=>{
      assert.ok(!terrains.includes(terrain))
      const p=stopAt(policy,offers),q=stopAt(policy,offers,Math.min(offers.length,1))
      return {i,seat,players,base:runs[0],full:runs[3],adaptive:runs[p],continueOnly:runs[q]}
    })
    trials.push(...block)
    const version={n,model:digest(frozen),trials:block,total:stats(trials)}
    write(dir,'through-'+n,version,verify)
    prev=digest(version)
  }
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},follow:{type:'boolean'}}})
  await train(v)
}
