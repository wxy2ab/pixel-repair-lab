import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {dir,target,portable,selector} from '../scripts/mistvale-evolution-rank-portable.mjs'
import {gate} from '../scripts/mistvale-evolution-rank-policy.mjs'
import {shared} from '../scripts/mistvale-evolution-reactive-format.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {adaptiveDriver} from '../scripts/mistvale-evolution-adaptive-driver.mjs'
import {campaignPanel} from '../scripts/mistvale-evolution-campaign-panel.mjs'
import {M,empty} from '../scripts/mistvale-v13-auto-search.mjs'
import {offline} from './mistvale-browser.mjs'

const model=JSON.parse(readFileSync(join(dir,'model.json'),'utf8'))
const code=fn=>fn.toString().replaceAll('\r\n','\n')

test('The independent city player embeds the live gate and a frozen shared classifier',()=>{
  const record=portable({verify:true})
  assert.deepEqual(record,JSON.parse(readFileSync(join(dir,'portable.json'),'utf8')))
  const page=readFileSync(target,'utf8').replaceAll('\r\n','\n')
  assert.ok(page.includes(code(gate)))
  assert.ok(page.includes(code(selector())))
  assert.ok(page.includes("T('城市侧翼实验','City flank trial')"))
  assert.ok(!page.includes('<!-- mistvale-v13-auto-model -->'))
  assert.deepEqual(model.gate,{version:1,policy:'city-flank'})
  assert.throws(()=>selector()({...model,gate:{}},shared(model.shared)),/Invalid city selector/)
})

// Compare the source gate both with the unmodified controller and with
// the packaged browser. One persistent driver per turn is the Node path.
function reference(initial,until,baseline){
  const restore=installKnownForts(M)
  try{
    const orders=[],events=[],choose=gate(model.shared,events),p={memory:{},weights:empty()}
    let s=structuredClone(initial)
    while(s.phase==='playing'&&s.round<=until){
      const {round,side}=s
      const driver=side?null:baseline?M.v1313Turn(s,p):adaptiveDriver(M,M.v1313Turn,s,p,choose)
      for(;;){
        assert.ok(orders.length<512*until)
        const a=side?M.ai(s):driver.next(s)
        orders.push([side,round,a])
        const next=structuredClone(s)
        assert.ok(a&&M.act(next,a))
        s=next
        if(s.phase!=='playing'||s.side!==side||s.round!==round||a.kind==='end')break
      }
    }
    return {events,run:JSON.parse(JSON.stringify({orders,round:s.round,rng:s.rng}))}
  }finally{restore()}
}

// Recreate a driver after every accepted command, as the browser can on
// a UI refresh. Only v1313Carry can retain the choice across state copies.
async function browserRun({initial,until}){
  const orders=[]
  let s=structuredClone(initial)
  while(s.phase==='playing'&&s.round<=until){
    if(orders.length>=512*until)throw Error('Unbounded offline game')
    const {side,round}=s
    const driver=side?null:await MV.v1313Turn(s,MV.v1313Model,true,()=>true)
    const a=side?MV.ai(s):driver.next(s)
    const next=structuredClone(s)
    orders.push([side,round,a])
    if(!a||!MV.act(next,a))throw Error('Illegal offline command')
    MV.v1313Carry(s,next)
    s=next
  }
  MV.v1313Carry(s,null)
  return JSON.parse(JSON.stringify({orders,round:s.round,rng:s.rng}))
}

test('Offline Chromium matches Node for both accepting and declining the first flank offer',
  {timeout:240000},async t=>{
    const page=await offline(t)
    if(!page)return
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    await page.goto(pathToFileURL(target).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.deepEqual(await page.evaluate(()=>MV.v1313Model.weights.campaign),model)
    // Recreate only two existing development fixtures. No archived results.
    const panel=campaignPanel({worker:true}),until=3
    for(const [i,accepted] of [[0,true],[9,false]]){
      const {row}=panel.load({i,players:2,seat:0})
      // Use the same terrain and local faction with native expedition
      // rules. The browser has no hot-seat opponent roster override.
      const {races,...config}=row.config
      assert.equal(config.race,races[0])
      const initial=await page.evaluate(c=>MV.createExpedition(c),
        {...config,length:1,difficulty:2,neutral:'off',frontier:'off'})
      const {events,run}=reference(initial,until,false)
      const baseline=reference(initial,until,true).run
      assert.equal(events.length,1)
      assert.equal(events[0].kind,'edit-axis')
      assert.equal(events[0].city,accepted)
      assert.equal(events[0].accepted,accepted)
      assert.ok(events[0].proposed>0)
      assert.equal(run.round,until+1)
      if(accepted)assert.notDeepEqual(run.orders,baseline.orders)
      else assert.deepEqual(run,baseline)
      assert.deepEqual(await page.evaluate(browserRun,{initial,until}),run)
      t.diagnostic('Development map '+i+', accepted='+accepted+', '+run.orders.length+' commands matched')
    }
  })
