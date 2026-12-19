// Run the actual optional page offline. Chromium receives the public
// layout plus one observer frame per action, never the expected command.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {offline} from '../tests/mistvale-browser.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {publicOnly} from './mistvale-evolution-sentinel-browser.mjs'
import {parent} from './mistvale-evolution-council-games.mjs'
import {publicFrame} from './mistvale-evolution-council-browser.mjs'
import {pivot} from './mistvale-evolution-pivot-policy.mjs'
import {pick} from './mistvale-evolution-pivot-learn.mjs'
import {file,exportTrial} from './mistvale-evolution-pivot-port.mjs'
import {fit,fixtures} from './mistvale-evolution-pivot-port-fixtures.mjs'
const revision=version([import.meta.url,'../tests/mistvale-browser.mjs','mistvale-v138-ffa.mjs',
  ...['pivot-port','pivot-port-fixtures','pivot-learn','pivot-source','pivot-games','pivot-window','pivot-policy',
    'sentinel-browser','council-browser','beacon-orders','runtime','known-forts','adaptive-driver',
    'council-games'].map(t=>'mistvale-evolution-'+t+'.mjs')])
function host(layout){
  const prev=MV.scenarioMap
  MV.scenarioMap=v=>v.ffaId?layout:prev(v)
  let last
  return async v=>{
    if(!v){
      MV.scenarioMap=prev
      if(last)MV.v1313Carry(last,null)
      return null
    }
    if(navigator.onLine||v.seed||v.config.seed||v.side||v.fog||'rng' in v)throw Error('Unexpected observation')
    if(last)MV.v1313Carry(last,v)
    last=v
    const turn=await MV.v1313Turn(v,MV.v1313Model,true,()=>true)
    const action=turn.next(v)
    return JSON.parse(JSON.stringify({action,change:turn.sentryChange,vote:turn.sentryVote,decision:turn.pivotDecision}))
  }
}
export async function compare(page,M,weights,{proof,t,data,events,log,arm,until,link,book}){
  const {seat,i,index,players}=t,memory={},notes={salvo:[],repairs:[]}
  let change,driver,round,runner,first
  const ctx=parent({notify:e=>{change=e},fallback:(v,select)=>
    adaptiveDriver(M,M.v1313Turn,v,{memory,weights:proof.pool.champion},select)},weights.shared)
  const native=checked(M,ctx,pivot(M,ctx,weights.intent,s=>pick(weights.player,s).primary,notes),t=>notes.repairs.push(t))
  const g=open(proof.row.config),commands=[],orders=[],started=new Set()
  try{
    assert.equal(g.s.rng>>>0,data.combat)
    for(const [j,[k,r,a]]of data.trace.entries()){
      if(r>until)break
      assert.deepEqual([g.side,g.s.round],[k,r])
      if(!started.has(k)){
        const v=g.view();v.config.seed=0;M.wildUnits(v);started.add(k)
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
        const n=notes.salvo.length
        if(round!==r){driver=native(v);round=r}
        const action=driver.next(v)
        const where='search-'+index+' map '+i+' seat '+seat+' offset '+j
        assert.deepEqual(action,a,'Archive mismatch '+where)
        const actual=await runner.evaluate((next,v)=>next(v),frame)
        const vote=notes.salvo.length===n?null:notes.salvo.at(-1)
        const expected={action,change,vote,decision:notes.decision??null}
        assert.deepEqual(actual,JSON.parse(JSON.stringify(expected)),'Offline page mismatch '+where)
        if(first===undefined&&actual.decision)first=j
        if(change)commands.push({...actual.change,offset:j})
        orders.push([j,actual.action])
      }
      g.act(a)
    }
    assert.deepEqual(commands,events)
    assert.deepEqual(notes.repairs,[])
    assert.deepEqual(notes.salvo,log.salvo.filter(t=>t.round<=until))
    assert.deepEqual(notes.decision,log.decision)
    assert.equal(first,t.point.offset)
    const changes=commands.filter(t=>t.stage==='pivot-'+arm)
    assert.ok(changes.length>0)
    return {index,i,seat,players,fog:'off',link,book,trace:data.hash,until,first,orders:orders.length,
      hash:digest(orders),custom:commands.length,stages:changes,signals:notes.decision,
      salvo:notes.salvo.length,commands:digest(commands),repairs:notes.repairs.length}
  }finally{
    g.dispose()
    if(runner){await runner.evaluate(next=>next(null));await runner.dispose()}
  }
}
export async function exercise({verify=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {folder,receipt,weights}=exportTrial({verify:true})
  const trials=fixtures(weights)
  const M=runtime(),undo=installKnownForts(M),cleanup=[],rows=[]
  try{
    const page=await offline({after:f=>cleanup.push(f),skip:reason=>{throw Error(reason)}})
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    await page.goto(pathToFileURL(join(folder,file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.equal(await page.locator('meta[name="mistvale-pivot-model"]').getAttribute('content'),receipt.hash)
    assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
    for(const t of trials){
      const row=await compare(page,M,weights,t)
      rows.push(row)
      console.log(row.i,row.seat,row.players,row.orders,row.first,row.signals.choice,row.stages.length)
    }
  }finally{
    undo()
    for(const close of cleanup)await close()
  }
  const summary={revision,receipt,fit,rows}
  write(folder,'browser-'+revision,summary,verify)
  console.log(JSON.stringify({folder,revision,orders:rows.reduce((s,t)=>s+t.orders,0)}))
  return summary
}
if(import.meta.main)await exercise({verify:process.argv.includes('--verify')})
