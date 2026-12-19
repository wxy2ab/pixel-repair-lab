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
import {input,parent,original,blocks} from './mistvale-evolution-council-games.mjs'
import {setup,inspect,ledger} from './mistvale-evolution-council-response.mjs'
import {council,consult} from './mistvale-evolution-council-policy.mjs'
import {frozen,select} from './mistvale-evolution-council-fit.mjs'
import {exportTrial,pages} from './mistvale-evolution-council-export.mjs'

const revision=version([import.meta.url,'../tests/mistvale-browser.mjs','mistvale-v138-ffa.mjs',
  ...['council-export','council-policy','council-fit','council-games','council-response','routing-games',
    'runtime','sentinel-browser','adaptive-driver','known-forts'].map(k=>'mistvale-evolution-'+k+'.mjs')])

export function votes(model,decisions){
  const seen=[]
  for(const t of decisions){
    assert.equal(t.kind,seen.length?'alert':'adopt')
    const accepted=consult(model[t.kind],t.fields)
    seen.push({...t,accepted})
    if(!accepted)break
  }
  return seen
}
// Prefer a short public example per distinct vote path. Neither scores nor
// observed terminal results enter the selection. A constant head naturally
// provides only one decision outcome.
export function pick(model,rows){
  const cases=new Map()
  for(const [j,{i,seat,decisions}] of rows.entries()){
    if(!decisions.length||decisions[0].fields.fog)continue
    const v=votes(model,decisions),last=v.at(-1)
    const route=last.kind+'-'+last.accepted+(last.kind==='adopt'&&last.accepted?'-'+last.proposal.stage:'')
    const item={i,seat,route,j,round:last.round},best=cases.get(route)
    if(!best||item.round<best.round)cases.set(route,item)
  }
  return [...cases.values()]
}
export function fixture(model,entry,source){
  const {proof,env}=source,{i,index,seat}=entry.t
  assert.ok(blocks.includes(index))
  assert.deepEqual([proof.row.split,proof.row.seat,proof.row.config.fog],['search',seat,'off'])
  const row=inspect(entry,source)
  const expected=votes(model,row.decisions)
  const route=select(model,row.decisions)
  const data=route==='shared'?original(source).base:packed(route==='response'?entry.file:entry.t.file).data
  const events=route==='shared'?[]:data.events
  if(route==='shared')assert.ok(!expected[0].accepted)
  else{
    assert.equal(row[route].hash,data.hash)
    assert.equal(events[0].offset,expected[0].offset)
  }
  if(route==='response')assert.equal(expected[1]?.accepted,true)
  // Include the rest of the affected turn and a full following turn where
  // present. Test Shared handback, not just the commands that fired a vote.
  const until=Math.max(expected.at(-1).round,events.at(-1)?.round??0)+1
  return {proof,policy:env.config.policy,data,events,expected,index,i,seat,route,until,link:row.link,staged:row.parent}
}
export function samples(model,key){
  const db=setup(),{rows,summary}=ledger(db),get=input(),training=frozen()
  const responses=read(join(db.dir,'rows.json'))
  assert.equal(digest(responses),summary.hash)
  assert.equal(training.key,key)
  assert.deepEqual(model,training.model)
  assert.equal(training.plan.source,db.key)
  assert.equal(training.plan.parent,digest(summary))
  assert.deepEqual(blocks,[4,5,6,7])
  return pick(model,rows).map(({j,i,seat})=>{
    const entry=db.tasks[j],sample=fixture(model,entry,get(entry.t))
    assert.deepEqual([i,seat],[sample.i,sample.seat])
    // The joined ledger retains the staged game's link. The signed
    // response row refers to that game via parent and has its own link.
    assert.equal(rows[j].link,sample.staged)
    assert.equal(responses[j].link,sample.link)
    assert.deepEqual(votes(model,rows[j].decisions),sample.expected)
    assert.equal(rows[j].results[sample.route].hash,sample.data.hash)
    return sample
  })
}
export function publicFrame(M,v,seat){
  assert.ok(v.ffaId&&v.seat===seat&&!v.side&&!v.fog&&v.config.fog==='off')
  const s=M.v4Visible(v)
  for(const key of ['rng','history','orders','moves','log','logs','actions','enemies','decisions','observations'])
    assert.ok(!(key in s),'Unexpected history or private field')
  for(let i=1;i<s.gold.length;i++){
    assert.equal(s.gold[i],0)
    assert.deepEqual(s.commands[i],{points:0,used:false})
    assert.ok(Object.values(s.eco.stocks[i]).every(t=>t===0))
  }
  return publicOnly({...s,seed:0,config:{...s.config,seed:0}})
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
    return JSON.parse(JSON.stringify({action,change:turn.councilChange,vote:turn.councilVote}))
  }
}
export async function compare(page,M,model,sample){
  const {proof,policy,data,events,expected,index,i,seat,route,until,link}=sample
  const memory={},weights=proof.pool.champion
  let change,vote,driver,round,runner
  const ctx=parent({notify:e=>{change=e},fallback:(v,select)=>adaptiveDriver(M,M.v1313Turn,v,{memory,weights},select)},policy)
  const native=council(M,ctx,model,e=>{vote=e})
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
      votes:seen.map(({fields,...t})=>({...t,fields:digest(fields)})),commands:digest(commands)}
  }finally{
    g.dispose()
    if(runner){await runner.evaluate(next=>next(null));await runner.dispose()}
  }
}
export async function exercise({verify=false,key}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {folder,receipt,model}=await exportTrial({verify,key})
  const cases=samples(model,receipt.candidate)
  assert.ok(cases.length&&cases.some(t=>t.events.length),'Missing actual intervention')
  const M=runtime(),undo=installKnownForts(M),cleanup=[],runs=[]
  try{
    const page=await offline({after:f=>cleanup.push(f),skip:reason=>{throw Error(reason)}})
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    for(const name of pages){
      await page.goto(pathToFileURL(join(folder,name)).href)
      await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
      assert.equal(await page.evaluate(()=>navigator.onLine),false)
      assert.equal(await page.locator('meta[name="mistvale-council-model"]').getAttribute('content'),receipt.hash)
      assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
      const rows=[]
      for(const sample of cases){
        const row=await compare(page,M,model,sample)
        console.log(name,row.i,row.seat,row.orders,row.stages,row.votes.map(t=>t.kind+'-'+t.accepted))
        rows.push(row)
      }
      runs.push({name,rows})
    }
    assert.deepEqual(runs[0].rows,runs[1].rows)
  }finally{
    undo()
    for(const close of cleanup)await close()
  }
  const summary={revision,receipt,runs}
  write(folder,'browser-'+revision,summary,verify)
  console.log(JSON.stringify({folder,revision}))
  return summary
}
if(import.meta.main)await exercise(parseArgs({options:{verify:{type:'boolean'},key:{type:'string'}}}).values)
