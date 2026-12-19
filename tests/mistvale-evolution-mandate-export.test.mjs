import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,mkdtempSync,readFileSync,rmdirSync,unlinkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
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
import {controller,chooseLive,liveFeatures} from '../scripts/mistvale-evolution-mandate-policy.mjs'
import {directory,exportTrial,build} from '../scripts/mistvale-evolution-mandate-export.mjs'

function mock(choice){
  const models=Object.fromEntries([67,67,58,72].map((n,j)=>{
    const leaf=j+1===choice?[1,1,0]:[0,0,1]
    return [j+1,{n,mean:leaf,trees:[[n-1,.5,leaf,leaf]]}]
  }))
  return {margin:.02,risk:.1,models}
}
test('portable models require exactly four correctly dimensioned finite forests',()=>{
  assert.throws(()=>directory('../other'))
  for(const change of [
    g=>g.trace=true,g=>g.risk=NaN,g=>delete g.models[4],g=>g.models[1].n=64,
    g=>g.models[2].trees[0][0]=67,g=>g.models[3].mean=[0,1],
    g=>g.models[4].trees[0][2]=[0,Infinity,0],g=>g.models[4].trees=[]
  ]){
    const gate=mock(1)
    change(gate)
    assert.throws(()=>build(null,null,null,gate),assert.AssertionError)
  }
})

// Follow the shared training game up to the first different order, then
// resolve only the rest of that turn to check stale queue replacement.
function sample(M,env,task,gate){
  const {row:{config,terrain},pool}=env.input.load(task)
  const {data}=load(env,task),control=data.shared??data.base
  const {brain}=trained(),forecast=loadModel().model
  const g=open(config)
  try{
    const select=shared(env.config.policy),player={memory:{},weights:pool.champion}
    const layout=M.mapOf(g.view()),events=[],views=[],orders=[],offers=[]
    assert.equal(g.s.rng>>>0,control.combat)
    assert.equal(digest(layout.tiles),terrain)
    let turn,round,changed
    const start=controller(M,{memory:player.memory,notify:e=>events.push({at:orders.length,action:e.action}),
      fallback:(v,choose)=>adaptiveDriver(M,M.v1313Turn,v,player,choose)},forecast,brain,select,(event,seen)=>{
      const x=liveFeatures(event,seen),action=chooseLive(gate,event,seen)
      assert.ok(x.every(Number.isFinite))
      for(const arm of event.arms)assert.equal(x.length,gate.models[arm].n)
      offers.push({round,arms:event.arms,action,seen:[...seen]})
      return action
    })
    function step(){
      const v=g.view()
      v.config.seed=0
      views.push(structuredClone(v))
      if(v.round!==round){round=v.round;turn=start(v)}
      const action=JSON.parse(JSON.stringify(turn.next(v)))
      orders.push(action)
      return action
    }
    for(const [k,r,action] of control.trace){
      if(r>24)break
      assert.equal(g.side,k)
      assert.equal(g.s.round,r)
      if(!k){
        const actual=step()
        if(digest(actual)!==digest(action)){
          changed={round,index:orders.length-1,before:action,after:actual}
          g.act(actual)
          break
        }
      }
      g.act(structuredClone(action))
      if(!k&&offers.length===3&&!offers.some(t=>t.action)&&action.kind==='end')break
    }
    while(changed&&g.s.phase==='playing'&&!g.side&&g.s.round===round){
      assert.ok(orders.length-changed.index<150)
      g.act(step())
    }
    for(const e of events)assert.deepEqual(e.action,orders[e.at])
    return {offers,changed,orders,views,layout}
  }finally{g.dispose()}
}
async function browser({views,layout,gate}){
  const scenario=MV.scenarioMap,base=MV.v1313Model,orders=[]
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

test('offline Chromium re-enters the same mandate session and matches the Node controller for all five decisions',
  {timeout:360000},async t=>{
    if(!existsSync(join(home,'search','batch-0','games','22-0.json.gz')))return t.skip('Missing training replay')
    const gate=mock(4),key=digest({test:'mandate',gate})
    const folder=mkdtempSync(join(tmpdir(),'mistvale-mandate-'))
    t.after(()=>{
      for(const name of ['Mistvale-Mandate.html','Mistvale-Mandate-FFA.html','mandate-portable.json']){
        const p=join(folder,name)
        if(existsSync(p))unlinkSync(p)
      }
      rmdirSync(folder)
    })
    assert.throws(()=>exportTrial({key,gate,verify:true},folder),{code:'ENOENT'})
    const receipt=exportTrial({key,gate},folder)
    assert.deepEqual(exportTrial({key,gate,verify:true},folder),receipt)
    const file=join(folder,'Mistvale-Mandate-FFA.html')
    assert.equal(receipt.ffa,digest(readFileSync(file,'utf8').replaceAll('\r\n','\n')))
    const page=await offline(t)
    if(!page)return
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    await page.goto(pathToFileURL(file).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.equal(await page.evaluate(()=>typeof MV.marchFfaHeroes),'string')
    const spec={...model(),gate,march:loadModel().model.march,brain:trained().brain}
    assert.equal(await page.locator('meta[name="mistvale-mandate-model"]').getAttribute('content'),digest(spec))
    assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),digest(spec))
    const M=runtime(),undo=installKnownForts(M)
    try{
      const env=setup('search',0,true),task=env.input.tasks.find(t=>t.i===22&&!t.seat)
      for(const choice of [4,3,1,2,0]){
        const current=mock(choice)
        const {views,layout,orders,offers,changed}=sample(M,env,task,current)
        t.diagnostic(JSON.stringify({choice,orders:orders.length,offers,changed}))
        assert.deepEqual(offers.filter(t=>t.action).map(t=>t.action),choice?[choice]:[])
        assert.equal(!!changed,!!choice)
        if(!choice)assert.equal(offers.length,3)
        if(choice===2)assert.ok(changed.round>offers.at(-1).round)
        if(choice===4){
          assert.deepEqual(new Set([changed.before.kind,changed.after.kind]),new Set(['hireHero','recruit']))
          assert.ok(orders.length>changed.index+1)
        }
        const actual=await page.evaluate(browser,{views,layout,gate:choice===4?null:current})
        assert.deepEqual(actual,orders)
      }
    }finally{undo()}
  })
