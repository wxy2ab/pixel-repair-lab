import test from 'node:test'
import {existsSync,mkdtempSync,readFileSync,unlinkSync,rmdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Worker,parentPort,workerData} from 'node:worker_threads'
import {exportTrial,build,browserPath,arenaPath} from '../scripts/mistvale-evolution-joint-export.mjs'
import {dir,trained} from '../scripts/mistvale-evolution-joint-fit.mjs'
import {offline} from './mistvale-browser.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {home,setup,load} from '../scripts/mistvale-evolution-routing-games.mjs'
import {adaptiveDriver} from '../scripts/mistvale-evolution-adaptive-driver.mjs'
import {shared} from '../scripts/mistvale-evolution-reactive-format.mjs'
import {model} from '../scripts/mistvale-evolution-duty-export.mjs'
import {loadModel} from '../scripts/mistvale-evolution-joint-games.mjs'
import {features,student} from '../scripts/mistvale-evolution-joint-brain.mjs'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import assert from 'node:assert/strict'
function favor(mode){
  const x=features({},mode),k=x.lastIndexOf(1)
  assert.ok(k>=19)
  return {cost:.01,risk:.04,budget:1,margin:.005,
    forest:{n:x.length,mean:[.5,.5,0],trees:[[k,.5,[0,0,0],[1,1,0]]]}}
}
function fixture(brain,index=22){
  const env=setup('search',0,true),task=env.input.tasks.find(t=>t.i===index&&t.seat===0)
  const {row:{config,terrain},pool}=env.input.load(task)
  const {data}=load(env,task),control=data.shared??data.base
  const spec=model(),teacher=loadModel().model
  const M=runtime(),restore=installKnownForts(M),g=open(config)
  try{
    const layout=M.mapOf(g.view()),views=[],orders=[],events=[]
    if(config.fog!=='off')return null
    assert.equal(digest(layout.tiles),terrain)
    assert.equal(g.s.rng>>>0,control.combat)
    const memory={},player={memory,weights:pool.champion},choose=shared(spec.shared)
    const start=student(M,{memory,notify:e=>events.push({at:orders.length,...e}),
      fallback:v=>adaptiveDriver(M,M.v1313Turn,v,player,choose)},teacher,brain)
    let driver,round,changed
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
    }
    if(!changed)return null
    while(g.side===0&&g.s.round===round&&g.s.phase==='playing'){
      assert.ok(orders.length-changed.index<150)
      g.act(step())
    }
    const interventions=events.map(({at,stage,action,proposal})=>{
      assert.deepEqual(orders[at],action)
      return {at,stage,mode:proposal.mode}
    })
    assert.ok(interventions.length)
    return {layout,views,orders,changed,interventions}
  }finally{g.dispose();restore()}
}

async function browserOrders({layout,views}){
  const scenario=MV.scenarioMap,orders=[]
  MV.scenarioMap=v=>v.ffaId?layout:scenario(v)
  let last
  try{
    for(const v of views){
      if(last)MV.v1313Carry(last,v)
      last=v
      const driver=await MV.v1313Turn(v,MV.v1313Model,true,()=>true)
      orders.push(driver.next(v))
    }
    return JSON.parse(JSON.stringify(orders))
  }finally{
    if(last)MV.v1313Carry(last,null)
    MV.scenarioMap=scenario
  }
}

function simulate(brain,indices){
  return new Promise((resolve,reject)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:'jointFixture/'+JSON.stringify({brain,indices}),execArgv:[]})
    let game
    w.on('message',result=>{game=result})
    w.on('error',reject)
    w.on('exit',code=>code||!game?reject(Error('No distinct student action, worker exit '+code)):resolve(game))
  })
}
async function compare(t,trial,indices){
  const {brain,dir}=trial,html=arenaPath(trial)
  const receipt=exportTrial({...trial,verify:true})
  assert.equal(receipt.brain,digest(brain))
  const file=readFileSync(html,'utf8')
  assert.ok(readFileSync(browserPath(trial),'utf8')===readFileSync(join(dir,'Mistvale-Joint.html'),'utf8'))
  assert.equal(digest(file.replaceAll('\r\n','\n')),receipt.ffa.html)
  assert.ok(!file.includes(trial.key))
  assert.ok(!file.includes('function simulator(')&&!file.includes('function optimize('))
  const page=await offline(t)
  if(!page)return
  page.setDefaultTimeout(120000)
  page.setDefaultNavigationTimeout(120000)
  await page.goto(pathToFileURL(html).href)
  await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
  assert.equal(await page.evaluate(()=>navigator.onLine),false)
  assert.equal(await page.evaluate(()=>typeof MV.marchFfaHeroes),'string')
  const weights={...model(),march:loadModel().model.march,brain}
  assert.equal(await page.locator('meta[name="mistvale-joint-model"]').getAttribute('content'),digest(weights))
  assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),digest(weights))
  const {index,layout,views,orders,changed,interventions}=await simulate(brain,indices)
  const actual=await page.evaluate(browserOrders,{layout,views})
  assert.notDeepEqual(actual[changed.index],changed.before)
  assert.deepEqual(actual,orders)
  t.diagnostic(JSON.stringify({index,matched:orders.length,changed,interventions}))
  return {orders,changed,interventions}
}

const replay=join(home,'search','batch-0','games','22-0.json.gz')
if(workerData?.startsWith?.('jointFixture/')){
  const {brain,indices}=JSON.parse(workerData.slice('jointFixture/'.length))
  for(const index of indices){
    const game=fixture(brain,index)
    if(!game)continue
    parentPort.postMessage({index,...game})
    break
  }
}else{
  test('student export rejects metadata and non-finite or invalid tree parameters',()=>{
    const brain=favor('wing')
    for(const b of [{...brain,trace:'archive'},{...brain,risk:NaN},
      {...brain,forest:{...brain.forest,trees:[[brain.forest.n,0,[1,1,0],[0,0,1]]]}}]){
      assert.throws(()=>build(null,null,b),assert.AssertionError)
    }
  })

  test('offline Chromium follows the Node worker through both wing orders and real handoff',
    {timeout:300000},async t=>{
      if(!existsSync(replay))return t.skip('Missing training fixture')
      const dir=mkdtempSync(join(tmpdir(),'mistvale-joint-'))
      t.after(()=>{
        for(const name of ['Mistvale-Joint.html','joint-portable.json','Mistvale-Joint-FFA.html','joint-ffa.json'])if(existsSync(join(dir,name)))unlinkSync(join(dir,name))
        rmdirSync(dir)
      })
      const trial={dir,brain:favor('wing'),key:digest('synthetic wing trial')}
      exportTrial(trial)
      const result=await compare(t,trial,[22])
      if(!result)return
      const {orders,changed,interventions}=result
      assert.equal(changed.round,7)
      assert.equal(changed.before.kind,'bond')
      assert.deepEqual(changed.after,{kind:'move',id:5,x:12,y:18,z:0})
      assert.deepEqual(interventions.map(t=>t.stage),['wing','main'])
      assert.equal(orders.at(-1).kind,'end')
      assert.ok(interventions.at(-1).at<orders.length-2)
    })

  test('frozen student matches Chromium at and after a genuine deviation from shared play',
    {timeout:300000},async t=>{
      if(!existsSync(join(dir,'Mistvale-Joint.html'))||!existsSync(replay))
        return t.skip('Student export or training fixture unavailable')
      const indices=setup('search',0,true).input.tasks.filter(t=>!t.seat&&t.i!==22).map(t=>t.i)
      await compare(t,trained(),[22,...indices.slice(0,12)])
    })
}
