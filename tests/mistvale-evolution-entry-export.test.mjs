import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,mkdtempSync,readFileSync,rmdirSync,unlinkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Worker,parentPort,workerData} from 'node:worker_threads'
import {offline} from './mistvale-browser.mjs'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {setup,home,load} from '../scripts/mistvale-evolution-routing-games.mjs'
import {adaptiveDriver} from '../scripts/mistvale-evolution-adaptive-driver.mjs'
import {shared} from '../scripts/mistvale-evolution-reactive-format.mjs'
import {model} from '../scripts/mistvale-evolution-duty-export.mjs'
import {loadModel} from '../scripts/mistvale-evolution-joint-games.mjs'
import {trained} from '../scripts/mistvale-evolution-joint-fit.mjs'
import {entry,entryChoice} from '../scripts/mistvale-evolution-entry-policy.mjs'
import {directory,exportTrial,build} from '../scripts/mistvale-evolution-entry-export.mjs'

function constant(choice){
  const models=[1,2].map(k=>{
    const mean=k===choice?[1,1,0]:[0,0,1]
    return {n:64,mean,trees:[mean]}
  })
  return {models,margin:.02,caution:.1}
}

// All snapshots stay on the original shared trajectory until the controller
// actually departs. Apply that new order and simulate the rest of this turn.
function sample(M,env,task,gate,brain,forecast){
  const {row:{config,terrain},pool}=env.input.load(task)
  if(task.seat!==0||config.fog!=='off')return null
  const {data}=load(env,task),control=data.shared??data.base
  const g=open(config)
  try{
    const layout=M.mapOf(g.view()),views=[],orders=[],events=[]
    assert.equal(digest(layout.tiles),terrain)
    assert.equal(g.s.rng>>>0,control.combat)
    const policy=shared(env.config.policy),player={memory:{},weights:pool.champion}
    let verdict,driver,changed,round
    const start=entry(M,{notify:e=>events.push({at:orders.length,stage:e.stage,round:e.round,action:e.action}),
      fallback:v=>adaptiveDriver(M,M.v1313Turn,v,player,policy)},forecast,brain,(input,proposal)=>{
      assert.equal(verdict,undefined)
      assert.equal(input.length,64)
      assert.ok(input.every(Number.isFinite))
      const choice=entryChoice(input,gate)
      verdict={choice,round:proposal.round,at:orders.length,mode:proposal.mode}
      return choice
    })
    function step(){
      const v=g.view()
      v.config.seed=0
      views.push(structuredClone(v))
      if(round!==v.round){round=v.round;driver=start(v)}
      const a=JSON.parse(JSON.stringify(driver.next(v)))
      orders.push(a)
      return a
    }
    for(const [k,r,a] of control.trace){
      assert.equal(g.side,k)
      assert.equal(g.s.round,r)
      if(!k){
        const b=step()
        if(digest(a)!==digest(b)){
          changed={round:r,index:orders.length-1,before:a,after:b}
          g.act(b)
          break
        }
      }
      g.act(structuredClone(a))
      if(!k&&verdict?.choice===0&&r>verdict.round&&a.kind==='end')break
    }
    if(!verdict)return null
    while(changed&&g.side===0&&g.s.round===round&&g.s.phase==='playing'){
      assert.ok(orders.length-changed.index<150)
      g.act(step())
    }
    for(const e of events)assert.deepEqual(orders[e.at],e.action)
    if(!verdict.choice)assert.ok(!changed&&!events.length)
    if(changed){
      assert.ok(events.length)
      if(verdict.choice===2)assert.ok(events[0].round>verdict.round)
      else assert.equal(events[0].round,verdict.round)
    }
    return {index:task.i,layout,views,orders,verdict,changed,events}
  }finally{g.dispose()}
}

function fixtures(gate){
  const M=runtime(),restore=installKnownForts(M)
  try{
    const env=setup('search',0,true),{brain}=trained(),{model:forecast}=loadModel()
    const tasks=env.input.tasks.filter(t=>!t.seat)
    const first=tasks.find(t=>t.i===22)
    const results=[0,1,2].map(k=>sample(M,env,first,constant(k),brain,forecast))
    if(gate){
      let selected
      for(const task of [first,...tasks.filter(t=>t!==first).slice(0,12)]){
        const match=sample(M,env,task,gate,brain,forecast)
        if(match?.changed){selected=match;break}
        selected??=match
      }
      assert.ok(selected,'Missing executable proposal in the training sample')
      results.push(selected)
    }
    return results
  }finally{restore()}
}

function simulate(gate){
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url),{execArgv:[],workerData:'entryFixture/'+JSON.stringify(gate)})
    let value
    worker.on('message',x=>{value=x})
    worker.on('error',reject)
    worker.on('exit',code=>code||!value?reject(Error('Worker exit '+code)):resolve(value))
  })
}
async function playInBrowser({layout,views,gate}){
  const scenario=MV.scenarioMap,orders=[],base=MV.v1313Model
  const model=gate?{...base,weights:{...base.weights,campaign:{...base.weights.campaign,gate}}}:base
  MV.scenarioMap=v=>v.ffaId?layout:scenario(v)
  let last
  try{
    for(const v of views){
      if(last)MV.v1313Carry(last,v)
      last=v
      const driver=await MV.v1313Turn(v,model,true,()=>true)
      orders.push(driver.next(v))
    }
    return JSON.parse(JSON.stringify(orders))
  }finally{
    if(last)MV.v1313Carry(last,null)
    MV.scenarioMap=scenario
  }
}
async function installed(){
  if(!existsSync(new URL('../scripts/mistvale-evolution-entry-fit.mjs',import.meta.url)))return
  const mod=await import('../scripts/mistvale-evolution-entry-fit.mjs')
  try{return mod.frozen()}catch(e){if(e.code!=='ENOENT')throw e}
}

if(workerData?.startsWith?.('entryFixture/')){
  parentPort.postMessage(fixtures(JSON.parse(workerData.slice('entryFixture/'.length))))
}else{
  test('entry export rejects metadata, non-finite gates and invalid feature indices',()=>{
    const valid=constant(1)
    for(const invalid of [{...valid,replay:'private'},{...valid,caution:Infinity},
      {...valid,models:[valid.models[0]]},{...valid,models:[{...valid.models[0],n:27},valid.models[1]]},
      {...valid,models:[{...valid.models[0],trees:[[64,0,[0,0,0],[1,1,0]]]},valid.models[1]]}])
      assert.throws(()=>build(null,null,null,invalid),assert.AssertionError)
  })
  test('offline Chromium matches the worker across decline, immediate and delayed timing',
    {timeout:480000},async t=>{
      if(!existsSync(join(home,'search','batch-0','games','22-0.json.gz')))return t.skip('Missing training replay')
      const real=await installed()
      const trial=real??{gate:constant(1),key:digest('sample admission')}
      const folder=real?directory(trial.key):mkdtempSync(join(tmpdir(),'mistvale-timing-'))
      if(!real){
        t.after(()=>{
          for(const name of ['Mistvale-Entry.html','Mistvale-Entry-FFA.html','entry-portable.json']){
            const path=join(folder,name)
            if(existsSync(path))unlinkSync(path)
          }
          rmdirSync(folder)
        })
        exportTrial(trial,folder)
      }
      const receipt=exportTrial({...trial,verify:true},folder)
      const file=join(folder,'Mistvale-Entry-FFA.html')
      const html=readFileSync(file,'utf8')
      assert.equal(receipt.ffa,digest(html.replaceAll('\r\n','\n')))
      assert.ok(!html.includes(trial.key))
      const cases=await simulate(real?.gate??null)
      assert.deepEqual(cases.slice(0,3).map(t=>t.verdict.choice),[0,1,2])
      assert.ok(!cases[0].changed&&cases[1].changed&&cases[2].changed)
      assert.ok(cases[1].changed.round<cases[2].changed.round)
      const page=await offline(t)
      if(!page)return
      page.setDefaultTimeout(120000)
      page.setDefaultNavigationTimeout(120000)
      await page.goto(pathToFileURL(file).href)
      await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
      assert.equal(await page.evaluate(()=>navigator.onLine),false)
      assert.equal(await page.evaluate(()=>typeof MV.marchFfaHeroes),'string')
      const spec={...model(),gate:trial.gate,march:loadModel().model.march,brain:trained().brain}
      assert.equal(await page.locator('meta[name="mistvale-entry-model"]').getAttribute('content'),digest(spec))
      assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),digest(spec))
      for(const [k,{views,layout,orders,index,verdict,changed}] of cases.entries()){
        const actual=await page.evaluate(playInBrowser,{views,layout,gate:k<3?constant(k):null})
        assert.deepEqual(actual,orders)
        t.diagnostic(JSON.stringify({source:k<3?'mock':'frozen',index,matched:orders.length,verdict,changed}))
      }
    })
}
