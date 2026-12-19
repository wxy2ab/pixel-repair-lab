// Parity fixtures come only from the search archives. Archived orders are
// advanced by Node. Chromium receives one public observation per decision,
// never the expected action, an opponent order, or a future frame.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {offline} from '../tests/mistvale-browser.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {publicOnly} from './mistvale-evolution-sentinel-browser.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {publicFrame} from './mistvale-evolution-council-browser.mjs'
import {circuit,allows} from './mistvale-evolution-circuit-policy.mjs'
import {setup,inspect} from './mistvale-evolution-circuit-games.mjs'
import {exportTrial,pages} from './mistvale-evolution-circuit-export.mjs'

const source=version([import.meta.url,'../tests/mistvale-browser.mjs','mistvale-v138-ffa.mjs',
  ...['circuit-export','circuit-policy','circuit-games','circuit-vector','circuit-fit','council-browser',
    'council-games','routing-games','runtime','sentinel-browser','adaptive-driver','known-forts']
    .map(k=>'mistvale-evolution-'+k+'.mjs')])

// Select one public example per transition. Pick on the information available
// when the decision was made. Do not inspect later outcomes, damage or costs.
export function pick(model,records){
  const cases=new Map()
  for(const [j,{decision}] of records.entries()){
    if(!decision||decision.x.fog)continue
    const accepted=allows(model.accept,decision.x)
    const {original,action}=decision.pick
    const route=accepted?original.kind+'-'+action.kind:'declined'
    const r=cases.get(route)
    if(!r||decision.round<r.round)cases.set(route,{route,j,round:decision.round,accepted})
  }
  return [...cases.values()]
}
export function fixture(model,entry,source,old){
  const {proof,env}=source,{i,index,seat}=entry.t
  assert.ok([10,11].includes(index),'Different version of the attrition model')
  assert.deepEqual([proof.row.split,proof.row.seat,proof.row.config.fog],['search',seat,'off'])
  const row=inspect(entry,source)
  assert.deepEqual(row,old)
  const {decision:d,link}=row
  const accepted=allows(model.accept,d.x)
  const data=packed(accepted?entry.file:entry.t.file).data
  assert.equal(row.results[accepted?'safer':'staged'].hash,data.hash)
  const expected=[{...d,accepted}],events=data.events
  assert.deepEqual(data.trace[d.offset],[seat,d.round,accepted?d.pick.action:d.pick.original])
  assert.equal(events.filter(t=>t.stage==='adjust').length,Number(accepted))
  const route=accepted?d.pick.original.kind+'-'+d.pick.action.kind:'declined'
  const until=Math.max(d.round,events.at(-1)?.round??0)+1
  return {proof,policy:env.config.policy,data,events,expected,index,i,seat,route,until,link}
}
export function samples(model,indices){
  assert.ok(indices.length&&indices.every(i=>i===10||i===11)&&new Set(indices).size===indices.length)
  const get=input(),records=[],tasks=[]
  for(const index of indices){
    const db=setup(index)
    assert.equal(db.plan.model,digest({...db.model,accept:true}))
    for(const k of ['minimum','risk','intent'])assert.deepEqual(model[k],db.model[k])
    write(db.dir,'plan',db.plan,true)
    const rows=read(join(db.dir,'rows.json')),receipt=read(join(db.dir,'summary.json'))
    assert.equal(receipt.key,db.key)
    assert.equal(receipt.hash,digest(rows))
    assert.equal(rows.length,108)
    assert.deepEqual(rows.map(t=>[t.index,t.i,t.seat]),db.tasks.map(({t})=>[t.index,t.i,t.seat]))
    records.push(...rows)
    tasks.push(...db.tasks)
  }
  return pick(model,records).map(({j,route})=>{
    const entry=tasks[j],sample=fixture(model,entry,get(entry.t),records[j])
    assert.equal(sample.route,route)
    return sample
  })
}
function host(layout){
  let last
  const original=MV.scenarioMap
  MV.scenarioMap=v=>v.ffaId?layout:original(v)
  return async v=>{
    if(!v){
      MV.scenarioMap=original
      if(last)MV.v1313Carry(last,null)
      return null
    }
    if(navigator.onLine||v.seed||v.config.seed||v.side||v.fog||'rng' in v)throw Error('Non-public fixture')
    if(last)MV.v1313Carry(last,v)
    last=v
    const turn=await MV.v1313Turn(v,MV.v1313Model,true,()=>true)
    const action=turn.next(v)
    return JSON.parse(JSON.stringify({action,change:turn.circuitChange,vote:turn.circuitVote}))
  }
}
export async function compare(page,M,model,sample){
  const {proof,policy,data,events,expected,index,i,seat,route,until,link}=sample
  const memory={},weights=proof.pool.champion
  let change,vote,driver,round,runner
  const ctx=parent({notify:e=>{change=e},fallback:(v,select)=>adaptiveDriver(M,M.v1313Turn,v,{memory,weights},select)},policy)
  const native=circuit(M,ctx,model,e=>{vote=e})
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
      if(k===seat&&g.s.units.some(t=>!t.side&&t.type==='leader')){
        const v=g.view()
        v.config.seed=0
        const frame=publicFrame(M,v,seat)
        if(!runner){
          const layout=publicOnly(M.mapOf(frame))
          assert.equal(digest(layout.tiles),data.terrain)
          runner=await page.evaluateHandle(host,layout)
        }
        change=null
        vote=null
        if(round!==r){driver=native(v);round=r}
        const action=driver.next(v)
        const where='search-'+index+' map '+i+' seat '+seat+' offset '+j
        assert.deepEqual(action,a,'Archive mismatch '+where)
        const actual=await runner.evaluate((next,v)=>next(v),frame)
        assert.deepEqual(actual,{action,change,vote},'Page mismatch '+where)
        if(change)commands.push({...actual.change,offset:j})
        if(vote)seen.push({...actual.vote,offset:j})
        orders.push([j,actual.action])
      }
      g.act(a)
    }
    assert.deepEqual(commands,events)
    assert.deepEqual(seen,expected)
    const stages=Object.fromEntries(Object.entries(Object.groupBy(commands,e=>e.stage)).map(([k,a])=>[k,a.length]))
    return {index,i,seat,link,route,until,orders:orders.length,hash:digest(orders),stages,
      votes:seen.map(({x,...t})=>({...t,fields:digest(x)})),commands:digest(commands)}
  }finally{
    g.dispose()
    if(runner){await runner.evaluate(next=>next(null));await runner.dispose()}
  }
}
export async function exercise({verify=false,key,indices=[10,11]}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {folder,receipt,model}=await exportTrial({verify,key})
  const cases=samples(model,indices)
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
      assert.equal(await page.locator('meta[name="mistvale-circuit-model"]').getAttribute('content'),receipt.hash)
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
