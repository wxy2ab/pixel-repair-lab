// Only Node advances the historical game. Neither trace, target commands
// nor model-training records are sent to the offline browser.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFileSync,existsSync} from 'node:fs'
import {Script} from 'node:vm'
import {offline} from '../tests/mistvale-browser.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {publicOnly} from './mistvale-evolution-sentinel-browser.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {publicFrame} from './mistvale-evolution-council-browser.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {survey} from './mistvale-evolution-truce-survey.mjs'
import {book} from './mistvale-evolution-toll-games.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {driver,control,weights} from './mistvale-evolution-toll-driver.mjs'
import {file,exportTrial,validate} from './mistvale-evolution-toll-port.mjs'
const revision=version([import.meta.url,'../tests/mistvale-browser.mjs','mistvale-v138-ffa.mjs',
  ...['toll-port','toll-games','toll-driver','rendezvous-play','sentinel-browser','council-browser','beacon-orders',
    'runtime','known-forts','adaptive-driver','council-games'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const coreKey='d62a84f13e144435cc2b41158e76063283a66542b0fecca37d79b16d22fdf0de'
const json=x=>JSON.parse(JSON.stringify(x))
export function heads(model){
  return validate({attack:model.attack,win:model.win})
}
function fixtures(shared){
  const db=book('core'),fetch=input(),{models}=survey()
  assert.equal(db.key,coreKey)
  assert.equal(db.rows.length,161)
  assert.deepEqual(db.summary.modes,{move:63,ward:3})
  return [[1499,3],[1514,0]].map(([i,seat])=>{
    const j=db.rows.findIndex(r=>r.i===i&&r.seat===seat)
    assert.ok(j>=0)
    const {t,model,mode,start,arm}=db.jobs[j]
    assert.ok(t.index>33)
    assert.deepEqual(model,models[t.index-1])
    const src=fetch(t),{proof}=src
    assert.equal(proof.row.config.fog,'off')
    assert.deepEqual(shared,src.env.config.policy)
    const {request,link,game,point}=packed(join(db.dir,arm,i+'-'+seat+'.json.gz'))
    assert.equal(request,digest([db.key,t,proof,shared,model,mode,start,arm]))
    assert.equal(link,digest([request,game,point]))
    assert.equal(link,db.rows[j].trials.toll.link)
    assert.equal(game.data.hash,traceHash(game.data.trace))
    assert.deepEqual(game.repairs,[])
    return {t,proof,game,model:heads(model),link}
  })
}
function host({layout,historical}){
  if(navigator.onLine||typeof require!=='undefined'||typeof process!=='undefined')throw Error('Unexpected environment')
  const previous=MV.scenarioMap
  MV.scenarioMap=v=>v.ffaId?layout:previous(v)
  const current=MV.v1313Model
  const cfg=current.weights.campaign
  const model=historical?{...current,weights:{...current.weights,campaign:{...cfg,toll:{...cfg.toll,player:historical}}}}:current
  let last
  return async v=>{
    if(!v){
      if(last)MV.v1313Carry(last,null)
      MV.scenarioMap=previous
      return
    }
    if(v.seed||v.config.seed||v.side||v.fog||'rng' in v)throw Error('Expected observer frame')
    if(last)MV.v1313Carry(last,v)
    last=v
    const turn=await MV.v1313Turn(v,model,true,()=>true)
    const action=turn.next(v)
    return JSON.parse(JSON.stringify({action,change:turn.sentryChange,step:turn.sentryVote?.step??null}))
  }
}
function controller(M,proof,shared,intent,historical,api){
  const memory={},notes=[],repairs=[]
  let last,round,turn
  const ctx=parent({notify:e=>{last=e},fallback:(v,select)=>
    adaptiveDriver(M,M.v1313Turn,v,{memory,weights:proof.pool.champion},select)},shared)
  const record=t=>notes.push(t)
  const start=api?(historical?api.control(M,ctx,{intent,player:historical},record):api.driver(M,ctx,{intent},record)):
    checked(M,ctx,historical?control(M,ctx,{intent},record,historical):driver(M,ctx,{intent},record),e=>repairs.push(e))
  return {notes,repairs,next(v){
    last=null
    const len=notes.length
    if(round!==v.round){turn=start(v);round=v.round}
    const action=turn.next(v)
    return json({action,change:last,step:len===notes.length?null:notes.at(-1)?.step??null})
  }}
}
export async function compare(page,M,params,f,archived,api){
  const {shared,intent}=params,{game,model,proof,link,t:{index,i,seat,players}}=f
  const historical=archived?model:null
  const ref=controller(M,proof,shared,intent,historical)
  const isolated=controller(M,proof,shared,intent,historical,api)
  const g=open(proof.row.config),orders=[],events=[],started=new Set()
  let runner,divergence=null
  try{
    assert.equal(g.s.rng>>>0,game.data.combat)
    for(const [j,[k,r,a]] of game.data.trace.entries()){
      assert.deepEqual([g.side,g.s.round],[k,r])
      if(!started.has(k)){const v=g.view();v.config.seed=0;M.wildUnits(v);started.add(k)}
      if(k===seat&&g.s.units.some(t=>!t.side&&t.type==='leader')){
        const v=g.view()
        v.config.seed=0
        const frame=publicFrame(M,v,seat)
        if(!runner){
          const layout=publicOnly(M.mapOf(frame))
          assert.equal(digest(layout.tiles),game.data.terrain)
          runner=await page.evaluateHandle(host,{layout,historical})
        }
        const expected=ref.next(v)
        const portable=isolated.next(frame)
        const actual=await runner.evaluate((next,frame)=>next(frame),frame)
        const where='map '+i+' seat '+seat+' offset '+j
        assert.deepEqual(portable,expected,'No-Node module mismatch '+where)
        assert.deepEqual(actual,expected,'Offline Chromium mismatch '+where)
        orders.push([j,expected.action])
        if(expected.change)events.push({offset:j,...expected.change})
        if(archived)assert.deepEqual(expected.action,a,'Archive mismatch '+where)
        else if(digest(expected.action)!==digest(a)){divergence=j;break}
      }
      assert.ok(g.act(a))
    }
    assert.deepEqual(ref.repairs,[])
    assert.deepEqual(json(isolated.notes),json(ref.notes))
    if(archived||f.fresh){
      assert.equal(divergence,null)
      assert.deepEqual(events,game.data.events)
      assert.deepEqual(json(ref.notes),game.log)
    }
    return {index,i,seat,players,fog:'off',archived,fresh:!!f.fresh,trainedThrough:archived?index-1:42,
      model:digest(historical??weights),link,trace:game.data.hash,orders:orders.length,commands:digest(orders),
      records:digest(json(ref.notes)),turns:ref.notes.filter(t=>!t.step).length,divergence,
      interventions:events.filter(t=>t.stage==='toll')}
  }finally{
    g.dispose()
    if(runner){await runner.evaluate(next=>next(null));await runner.dispose()}
  }
}
function resume(M,{folder,shared,intent,key},f,offset,verify){
  const {proof,t}=f,log=[],repairs=[]
  const data=match(M,proof,ctx=>{
    const team=parent(ctx,shared)
    return checked(M,team,driver(M,team,{intent},e=>log.push(e)),e=>repairs.push(e))
  })
  const game={data,log,repairs}
  assert.deepEqual(repairs,[])
  assert.equal(data.hash,traceHash(data.trace))
  assert.equal(data.combat,f.game.data.combat)
  assert.equal(data.terrain,f.game.data.terrain)
  assert.deepEqual(data.trace.slice(0,offset),f.game.data.trace.slice(0,offset))
  assert.notDeepEqual(data.trace[offset],f.game.data.trace[offset])
  const link=digest([key,revision,f.link,offset,game])
  const path=join(folder,'fresh-'+t.i+'-'+t.seat+'-'+link+'.json.gz')
  if(!verify&&!existsSync(path))compress(path,{link,game})
  assert.equal(digest(packed(path)),digest({link,game}))
  return {...f,game,link,fresh:true}
}
export async function exercise(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const params=exportTrial(true),{folder,key,receipt}=params
  const text=readFileSync(join(folder,'toll.js'),'utf8')
  const api=new Script(text+'\n;MistvaleToll',{filename:'toll.js'}).runInNewContext({})
  const trials=fixtures(params.shared),M=runtime(),undo=installKnownForts(M),cleanup=[],rows=[],requests=[]
  try{
    const page=await offline({after:f=>cleanup.push(f),skip:e=>{throw Error(e)}})
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    page.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))requests.push(r.url())})
    await page.goto(pathToFileURL(join(folder,file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.equal(await page.locator('meta[name="mistvale-toll-model"]').getAttribute('content'),receipt.hash)
    assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
    for(const f of trials)for(const archived of [true,false]){
      const row=await compare(page,M,params,f,archived,api)
      console.log(row.i,row.seat,row.trainedThrough,row.orders,row.interventions.map(t=>t.reason),row.divergence)
      rows.push(row)
      if(row.divergence!==null){
        const fresh=resume(M,params,f,row.divergence,verify)
        const actual=await compare(page,M,params,fresh,false,api)
        assert.ok(actual.orders>=row.orders)
        rows.push(actual)
        console.log('fresh',actual.i,actual.orders,actual.interventions.map(t=>t.reason))
      }
    }
    assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
  }finally{
    undo()
    for(const close of cleanup)await close()
  }
  assert.deepEqual(requests,[])
  for(const flag of [true,false]){
    const events=rows.filter(t=>t.archived===flag).flatMap(t=>t.interventions)
    assert.ok(events.some(t=>t.reason==='move'))
    if(flag)assert.ok(events.some(t=>t.reason==='ward'))
  }
  const summary={revision,key,core:coreKey,trainingOnly:true,promotion:false,requests:requests.length,rows}
  write(folder,'browser-'+revision,summary,verify)
  console.log(folder,revision)
  return summary
}
if(import.meta.main)await exercise(process.argv.includes('--verify'))
