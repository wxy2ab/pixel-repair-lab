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
import {readFileSync} from 'node:fs'
import {offer,hold,ledger} from './mistvale-evolution-ledger-play.mjs'
import {select} from './mistvale-evolution-ledger-policy.mjs'
import {file,exportTrial} from './mistvale-evolution-ledger-port-page.mjs'
import {fixtures} from './mistvale-evolution-ledger-port-fixtures.mjs'
import {home} from './mistvale-evolution-ledger-port-bundle.mjs'
const revision=version([import.meta.url,'../tests/mistvale-browser.mjs','mistvale-v138-ffa.mjs',
  ...['ledger-port-bundle','ledger-port-page','ledger-port-fixtures','ledger-play','ledger-policy','ledger-games',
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
    const vote=turn.sentryVote
    let budget=null
    if(vote){
      const api=globalThis.MistvaleLedger
      const p=api.offer(MV,v,vote.proposal.original.action)
      if(!p||api.select(p)!==vote.mode)throw Error('Inconsistent live price')
      const prev=JSON.stringify([v.gold,v.eco.stocks])
      const held=api.hold(v,p.original.cost)
      if(prev!==JSON.stringify([v.gold,v.eco.stocks]))throw Error('Hold changed actual funds')
      budget={gold:held.gold[0],stocks:held.eco.stocks[0],p}
    }
    return JSON.parse(JSON.stringify({action,change:turn.sentryChange,vote,budget}))
  }
}
export async function compare(page,M,weights,{proof,t,data,events,arm,until,link,book}){
  const {seat,i,index,players}=t,memory={},notes={votes:[],repairs:[]}
  let change,driver,round,runner,first,held
  const ctx=parent({notify:e=>{change=e},fallback:(v,select)=>
    adaptiveDriver(M,M.v1313Turn,v,{memory,weights:proof.pool.champion},select)},weights.shared)
  const native=checked(M,ctx,ledger(M,ctx,weights.intent,s=>select(weights.player,s),e=>notes.votes.push(e)),t=>notes.repairs.push(t))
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
        const n=notes.votes.length
        if(round!==r){driver=native(v);round=r}
        const action=driver.next(v)
        const where='search-'+index+' map '+i+' seat '+seat+' offset '+j
        assert.deepEqual(action,a,'Archive mismatch '+where)
        const actual=await runner.evaluate((next,v)=>next(v),frame)
        const vote=notes.votes.length===n?null:notes.votes.at(-1)
        let budget=null
        if(vote){
          const p=offer(M,v,vote.proposal.original.action)
          assert.deepEqual(p,t.point.proposal)
          const copy=hold(v,p.original.cost)
          budget={gold:copy.gold[0],stocks:copy.eco.stocks[0],p}
          held={gold:budget.gold,stocks:budget.stocks}
        }
        const expected={action,change,vote,budget}
        assert.deepEqual(actual,JSON.parse(JSON.stringify(expected)),'Offline page mismatch '+where)
        if(first===undefined&&actual.vote)first=j
        if(change)commands.push({...actual.change,offset:j})
        orders.push([j,actual.action])
      }
      assert.ok(g.act(a))
    }
    assert.deepEqual(commands,events)
    assert.deepEqual(notes.repairs,[])
    assert.deepEqual(notes.votes,[{round:t.point.round,mode:arm,proposal:t.point.proposal}])
    assert.equal(first,t.point.offset)
    const changes=commands.filter(t=>t.stage==='ledger')
    assert.equal(changes.length,Number(arm!=='base'))
    const quote=t.point.proposal.original
    return {index,i,seat,players,fog:'off',link,book,trace:data.hash,until,first,orders:orders.length,
      hash:digest(orders),arm,quoted:quote.action,cost:quote.cost,held,
      decision:orders.find(([j])=>j===first)[1],after:orders.filter(([j])=>j>first).length,
      proposal:digest(t.point.proposal),commands:digest(commands),repairs:notes.repairs.length}
  }finally{
    g.dispose()
    if(runner){await runner.evaluate(next=>next(null));await runner.dispose()}
  }
}
export async function exercise({verify=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {dir:folder,receipt,weights}=exportTrial(true)
  const text=readFileSync(join(home,'candidate',receipt.candidate,'ledger.js'),'utf8')
  const trials=fixtures(weights)
  const M=runtime(),undo=installKnownForts(M),cleanup=[],rows=[],requests=[]
  try{
    const page=await offline({after:f=>cleanup.push(f),skip:reason=>{throw Error(reason)}})
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    page.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))requests.push(r.url())})
    await page.goto(pathToFileURL(join(folder,file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.equal(await page.locator('meta[name="mistvale-ledger-model"]').getAttribute('content'),receipt.hash)
    assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
    await page.addScriptTag({content:text})
    for(const t of trials){
      const row=await compare(page,M,weights,t)
      rows.push(row)
      console.log(row.i,row.seat,row.players,row.orders,row.first,row.arm,row.after)
    }
  }finally{
    undo()
    for(const close of cleanup)await close()
  }
  assert.deepEqual(requests,[])
  const summary={revision,receipt,requests:requests.length,trainingOnly:true,rows}
  write(folder,'browser-'+revision,summary,verify)
  console.log(JSON.stringify({folder,revision,orders:rows.reduce((s,t)=>s+t.orders,0)}))
  return summary
}
if(import.meta.main)await exercise({verify:process.argv.includes('--verify')})
