// Drive the actual exported page one native public frame at a time.
// The archive, adversary orders and expected responses stay in Node.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {offline} from '../tests/mistvale-browser.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {publicOnly} from './mistvale-evolution-sentinel-browser.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {publicFrame} from './mistvale-evolution-council-browser.mjs'
import {file,exportTrial} from './mistvale-evolution-concert-port.mjs'
import {book} from './mistvale-evolution-concert-games.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
const revision=version([import.meta.url,'../tests/mistvale-browser.mjs','mistvale-v138-ffa.mjs',
  ...['concert-plan','concert-play','concert-port','concert-games','council-browser','sentinel-browser',
  'known-forts','council-games','runtime','rank-boards','fork-play'].map(n=>'mistvale-evolution-'+n+'.mjs')])
function host(layout){
  const old=MV.scenarioMap
  MV.scenarioMap=v=>v.ffaId?layout:old(v)
  let last
  return async v=>{
    if(!v){
      MV.scenarioMap=old
      if(last)MV.v1313Carry(last,null)
      return null
    }
    if(navigator.onLine||v.seed||v.config.seed||v.side||v.fog||'rng' in v)throw Error('Expected offline public frame')
    if(last)MV.v1313Carry(last,v)
    last=v
    const driver=await MV.v1313Turn(v,MV.v1313Model,true,()=>true)
    const action=driver.next(v)
    return JSON.parse(JSON.stringify({action,change:driver.sentryChange,proposal:driver.sentryVote}))
  }
}
function fixture({dir,key},section,t,proof,request,expected,link){
  const record=packed(join(dir,section,t.i+'-'+t.seat+'.json.gz'))
  const {game}=record
  assert.equal(proof.row.config.fog,'off')
  assert.equal(proof.row.seat,t.seat)
  assert.equal(game.data.terrain,t.terrain)
  assert.equal(request,record.request)
  assert.equal(record.link,link)
  assert.equal(link,digest([request,game]))
  assert.deepEqual(game.repairs,[])
  assert.ok(game.log.length)
  assert.deepEqual(terminal(game.data,t.seat),expected)
  return {key,game,t,proof,link}
}
export function fixtures(weights,dev=false){
  if(dev){
    // Reuse just one completed changed seat for integration, never for
    // parameter selection. Require the receipt before reading any row.
    const key='a0d6d16cf25466d491b9f2a88be0b196ad536785faf5155f97b71fbbcdb92e88'
    const dir=join(root,'training/mistvale/evolution/concert-eval',key)
    const get=k=>read(join(dir,k+'.json'))
    const seal=get('summary')
    assert.equal(seal.key,key)
    const rows=get('rows'),plan=get('plan')
    assert.equal(digest(plan),key)
    assert.equal(digest(rows),seal.hash)
    assert.equal(rows.length,108)
    assert.equal(plan.arm,'form')
    assert.deepEqual(get('weights'),weights)
    assert.equal(digest(weights),plan.weights)
    const r=rows.filter(r=>r.change&&r.fog==='off'&&r.orders.some(e=>e.action.kind==='attack'))
      .sort((a,b)=>a.results.form.actions-b.results.form.actions)[0]
    assert.ok(r,'Need an actual public regroup and attack')
    const t=plan.tasks.find(t=>t.i===r.i&&t.seat===r.seat)
    const proof=boards(t.index,{worker:true}).load(t)
    assert.equal(proof.row.split,'dev')
    const request=digest([key,t,proof,plan.weights,'form'])
    return [fixture({dir,key},'games',t,proof,request,r.results.form,r.link)]
  }
  const fetch=input()
  return [[33,1196,2],[34,1240,2]].map(([n,i,seat])=>{
    const db=book(n),t=db.db.tasks.find(t=>t.i===i&&t.seat===seat)
    const r=db.rows.find(t=>t.i===i&&t.seat===seat)
    const {proof,env}=fetch(t)
    assert.equal(proof.row.split,'search')
    assert.deepEqual(env.config.policy,weights.shared)
    const request=digest([db.key,t,proof,env.config.policy,r.point,'form'])
    return fixture(db,'form',t,proof,request,r.results.form,r.trials.form.link)
  })
}
export function interventions(game){
  const events=game.data.events.filter(t=>t.stage==='concert')
  let i=0
  const entries=game.log.map(({round,proposal,first,replaced,sent})=>{
    assert.deepEqual(sent[0],first)
    const offset=events[i].offset
    for(const action of sent){
      assert.equal(events[i].round,round)
      assert.deepEqual(events[i++].action,action)
    }
    return {offset,round,proposal,first,replaced}
  })
  assert.equal(i,events.length)
  return entries
}
async function compare(page,M,{key,game,t,proof,link}){
  const {i,seat,players}=t,{data}=game
  const g=open(proof.row.config),seen=new Set(),orders=[],plans=[],actions=[]
  let runner
  try{
    assert.equal(g.s.rng>>>0,data.combat)
    for(const [offset,[k,r,a]] of data.trace.entries()){
      assert.deepEqual([g.side,g.s.round],[k,r])
      if(!seen.has(k)){
        const v=g.view()
        v.config.seed=0
        M.wildUnits(v)
        seen.add(k)
      }
      if(k===seat&&g.s.units.some(u=>!u.side&&u.type==='leader')){
        const v=g.view()
        v.config.seed=0
        const frame=publicFrame(M,v,seat)
        if(!runner){
          const map=publicOnly(M.mapOf(frame))
          assert.equal(digest(map.tiles),data.terrain)
          runner=await page.evaluateHandle(host,map)
        }
        const result=await runner.evaluate((next,frame)=>next(frame),frame)
        assert.deepEqual(result.action,a,'Different browser order on '+i+'/'+seat+' at '+offset)
        if(result.change)orders.push({offset,...result.change})
        if(result.proposal)plans.push({offset,...result.proposal})
        actions.push([offset,a])
      }
      assert.ok(g.act(a))
    }
    assert.deepEqual(g.result(),data.result)
    assert.deepEqual(orders,data.events)
    assert.deepEqual(plans,interventions(game))
    const concert=orders.filter(e=>e.stage==='concert')
    assert.ok(concert.some(e=>e.action.kind==='attack'))
    return {i,seat,players,key,link,rounds:data.result.rounds,n:actions.length,decisions:plans.length,
      hash:digest(actions),events:digest(orders),plans:digest(plans),concert}
  }finally{
    if(runner){await runner.evaluate(next=>next(null));await runner.dispose()}
    g.dispose()
  }
}
export async function exercise({verify=false,mobile=false,dev=false}={}){
  const {folder,receipt,weights}=exportTrial(true),cleanup=[]
  const sources=fixtures(weights,dev)
  const M=runtime(),undo=installKnownForts(M)
  let summary
  try{
    const page=await offline({after:f=>cleanup.push(f),skip:reason=>{throw Error(reason)}},mobile)
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    await page.goto(pathToFileURL(join(folder,file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.equal(await page.locator('meta[name="mistvale-concert-model"]').getAttribute('content'),receipt.hash)
    assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
    const rows=[]
    for(const t of sources){
      const a=await compare(page,M,t)
      rows.push(a)
      console.log(JSON.stringify([a.i,a.seat,a.rounds,a.n,a.decisions,a.concert.map(e=>e.action.kind)]))
    }
    summary={revision,mobile,dev,receipt,rows,n:rows.reduce((s,t)=>s+t.n,0)}
  }finally{
    undo()
    for(const close of cleanup)await close()
  }
  write(folder,'offline-'+(dev?'dev-':'search-')+(mobile?'mobile-':'desktop-')+revision,summary,verify)
  console.log(JSON.stringify({folder,revision,mobile,dev,n:summary.n}))
  return summary
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'},mobile:{type:'boolean'},dev:{type:'boolean'}}})
  await exercise(values)
}
