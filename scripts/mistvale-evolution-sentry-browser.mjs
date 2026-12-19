// Parity fixtures come only from the search archives. Archived orders are
// advanced by Node. Chromium receives one public observation per decision,
// never the expected action, an opponent order, or a future frame.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {offline} from '../tests/mistvale-browser.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {publicOnly} from './mistvale-evolution-sentinel-browser.mjs'
import {parent} from './mistvale-evolution-council-games.mjs'
import {publicFrame} from './mistvale-evolution-council-browser.mjs'
import {masked} from './mistvale-evolution-beacon-browser.mjs'
import {setup,receipt} from './mistvale-evolution-sentry-lab.mjs'
import {location} from './mistvale-evolution-sentry-cost.mjs'
import {read} from './mistvale-v13-auto-jobs.mjs'
import {constrained} from './mistvale-evolution-sentry-strike.mjs'
import {exportTrial,pages} from './mistvale-evolution-sentry-export.mjs'

const source=version([import.meta.url,'../tests/mistvale-browser.mjs','mistvale-v138-ffa.mjs',
  ...['sentry-export','sentry-lab','sentry-cost','sentry-strike','sentry-policy','beacon-browser',
    'council-browser','beacon-orders','runtime'].map(t=>'mistvale-evolution-'+t+'.mjs')])

// Select by decision features alone, before opening any completed branch.
export function samples(model){
  const db=setup(10),pool=new Map()
  assert.deepEqual(model.intent,db.intent)
  const costs=read(join(location,'10','prices.json'))
  assert.equal(digest(costs),read(join(location,'10','summary.json')).hash)
  for(const t of db.tasks){
    const {value:d,hash}=receipt(db,t,'scan'),price=costs[t.j].price
    assert.equal(costs[t.j].hash,hash)
    if(!d||!price||!d.pick.x.changed)continue
    const key=price.armed+'/'+d.pick.x.fog
    if(!pool.has(key)||d.offset<pool.get(key).d.offset)pool.set(key,{t,d,price})
  }
  assert.equal(pool.size,4)
  return [...pool.values()].map(({t,d,price})=>{
    const {proof,base}=db.load(t)
    const record=price.armed?receipt(db,t,'joint'):null
    const data=record?.value.data??base
    const expected=[{round:d.round,pick:d.pick,mode:price.armed?'joint':false,price,offset:d.offset}]
    return {proof,policy:db.policy,data,events:data.events.filter(e=>e.round<=d.round),
      expected,index:t.index,i:t.i,seat:t.seat,route:price.armed?'joint':'base',until:d.round,
      link:record?.hash??base.hash,fog:proof.row.config.fog}
  })
}
function host(layout){
  const prev=MV.scenarioMap,moves=MV.moves,wildAt=MV.wildAt,wildUnits=MV.wildUnits
  MV.scenarioMap=v=>v.ffaId?layout:prev(v)
  let last,round,probe,driver,change,vote
  return async input=>{
    if(!input){
      MV.scenarioMap=prev
      if(last)MV.v1313Carry(last,null)
      return null
    }
    const {v}=input
    if(navigator.onLine||v.seed||v.config.seed||v.side||'rng' in v)throw Error('Private observation')
    if(v.fog){
      layout=input.layout
      probe??=MV.sentryPrefix(e=>{change=e},e=>{vote=e})
      MV.moves=(s,id,...args)=>!s.side&&s.config===v.config&&input.routes[id]?input.routes[id]:moves(s,id,...args)
      // Guard sites normally derive from the full map. The probe needs
      // only occupied public cells for landing checks and path blockers.
      MV.wildUnits=()=>input.guards
      MV.wildAt=(s,p)=>input.guards.find(t=>t.x===p.x&&t.y===p.y&&t.z===(p.z??0))
      try{
        change=vote=null
        if(round!==v.round){driver=probe(v);round=v.round}
        const action=driver.next(v)
        return JSON.parse(JSON.stringify({action,change,vote}))
      }finally{MV.moves=moves; MV.wildAt=wildAt; MV.wildUnits=wildUnits}
    }
    if(last)MV.v1313Carry(last,v)
    last=v
    const turn=await MV.v1313Turn(v,MV.v1313Model,true,()=>true)
    const action=turn.next(v)
    return JSON.parse(JSON.stringify({action,change:turn.sentryChange,vote:turn.sentryVote}))
  }
}
export async function compare(page,M,model,sample){
  const {proof,policy,data,events,expected,index,i,seat,route,until,link,fog}=sample
  const limited=fog!=='off',memory={},weights=proof.pool.champion
  assert.equal(digest(policy),digest(await page.evaluate(()=>MV.v1313Model.weights.campaign.shared)))
  let change,vote,driver,round,runner,stop,calls=0
  const ctx=parent({notify:e=>{change=e},fallback:(v,select)=>limited?{next:()=>null}:
    adaptiveDriver(M,M.v1313Turn,v,{memory,weights},select)},policy)
  const native=checked(M,ctx,constrained(M,ctx,model.intent,model.rule,e=>{vote=e}))
  const g=open(proof.row.config),seen=[],commands=[],orders=[],started=new Set()
  try{
    assert.equal(g.s.rng>>>0,data.combat)
    for(const [j,[k,r,a]] of data.trace.entries()){
      if(r>until)break
      assert.deepEqual([g.side,g.s.round],[k,r])
      if(!started.has(k)){
        const initial=g.view()
        initial.config.seed=0
        M.wildUnits(initial)
        started.add(k)
      }
      if(k===seat&&stop!==r&&g.s.units.some(t=>!t.side&&t.type==='leader')){
        const v=g.view()
        v.config.seed=0
        const frame=limited?masked(M,v,seat):{v:publicFrame(M,v,seat)}
        if(!runner){
          const layout=limited?null:publicOnly(M.mapOf(frame.v))
          if(layout)assert.equal(digest(layout.tiles),data.terrain)
          runner=await page.evaluateHandle(host,layout)
        }
        change=vote=null
        if(round!==r){driver=native(v);round=r}
        const action=driver.next(v)
        const where='search-'+index+' map '+i+' seat '+seat+' offset '+j
        if(limited&&!action)stop=r
        else assert.deepEqual(action,a,'Archive mismatch '+where)
        const actual=await runner.evaluate((next,v)=>next(v),frame)
        calls++
        assert.deepEqual(actual,{action,change,vote},'Page mismatch '+where)
        if(change)commands.push({...actual.change,offset:j})
        if(vote)seen.push({...actual.vote,offset:j})
        if(action)orders.push([j,actual.action])
      }
      g.act(a)
    }
    assert.deepEqual(commands,events)
    assert.deepEqual(seen,expected)
    const stages=Object.fromEntries(Object.entries(Object.groupBy(commands,e=>e.stage)).map(([k,a])=>[k,a.length]))
    return {index,i,seat,link,route,until,fog,scope:limited?'before-fallback':'all-own-orders',calls,
      orders:orders.length,hash:digest(orders),stages,
      votes:seen.map(t=>({round:t.round,mode:t.mode,fields:digest(t.pick.x)})),commands:digest(commands)}
  }finally{
    g.dispose()
    if(runner){await runner.evaluate(next=>next(null));await runner.dispose()}
  }
}
export async function exercise({verify=false,key,indices=[10]}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {folder,receipt,model}=await exportTrial({verify,key})
  assert.deepEqual(indices,[10])
  const cases=samples(model)
  assert.ok(cases.length&&cases.some(t=>t.expected.length),'Missing public decision')
  const M=runtime(),undo=installKnownForts(M),cleanup=[],runs=[]
  try{
    const page=await offline({after:f=>cleanup.push(f),skip:reason=>{throw Error(reason)}})
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    for(const name of pages){
      await page.goto(pathToFileURL(join(folder,name)).href)
      await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
      assert.equal(await page.evaluate(()=>navigator.onLine),false)
      assert.equal(await page.locator('meta[name="mistvale-sentry-model"]').getAttribute('content'),receipt.hash)
      assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
      const rows=[]
      for(const sample of cases){
        const row=await compare(page,M,model,sample)
        console.log(name,row.i,row.seat,row.orders,row.stages,row.route)
        rows.push(row)
      }
      runs.push({name,rows})
    }
    assert.deepEqual(runs[0].rows,runs[1].rows)
  }finally{
    undo()
    for(const close of cleanup)await close()
  }
  const revision=digest({source,indices})
  const summary={revision,source,indices,receipt,runs}
  write(folder,'browser-'+revision,summary,verify)
  console.log(JSON.stringify({folder,revision}))
  return summary
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'},key:{type:'string'},indices:{type:'string'}}})
  await exercise({...values,indices:values.indices?.split(',').map(Number)})
}
