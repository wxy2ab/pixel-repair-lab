import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {gunzipSync} from 'node:zlib'
import test from 'node:test'
import {paths,portable,render} from '../scripts/mistvale-evolution-routing-portable.mjs'
import {selector,ballot} from '../scripts/mistvale-evolution-routing-policy.mjs'
import {shared} from '../scripts/mistvale-evolution-reactive-format.mjs'
import {offline} from './mistvale-browser.mjs'

const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex')
const read=file=>JSON.parse(readFileSync(file,'utf8'))
const folder=new URL('../training/mistvale/evolution/routing/search/batch-0/',import.meta.url)
const book=new URL('outcomes.json',folder)
const release=new URL('../release/Mistvale.html',import.meta.url)
const snapshots=[-1,0,1].filter(n=>existsSync(paths(n).html))

test('routing snapshots stay isolated, invalid parameters never enter an HTML page',()=>{
  assert.deepEqual(paths(),paths(1))
  assert.equal(new Set([-1,0,1].map(n=>paths(n).html)).size,3)
  for(const n of [-2,2,0.5,'../',null])assert.throws(()=>paths(n),/Expected through/)
  for(const gate of [null,{version:0,weights:{},margin:0},{version:1,weights:{},margin:NaN},
    {version:1,weights:[],margin:0},{version:1,weights:{gain:Infinity},margin:0}]){
    assert.throws(()=>render({gate}),/Invalid routing/)
  }
  assert.throws(()=>render({shared:{},gate:{version:1,weights:{},margin:0}}),/Unexpected shared/)
})

test('read-only regeneration matches each available self-contained player',t=>{
  if(!snapshots.length)return t.skip('No local portable routing snapshots')
  const original=readFileSync(release,'utf8')
  assert.ok(original.includes('<!-- mistvale-v13-auto-model -->'))
  for(const through of snapshots){
    const files=paths(through)
    assert.deepEqual(portable({through,verify:true}),read(files.receipt))
    const page=readFileSync(files.html,'utf8').replaceAll('\r\n','\n')
    assert.ok(page.includes(selector.toString().replaceAll('\r\n','\n')))
    assert.ok(page.includes("T('策略分流实验','Routing trial')"))
    assert.ok(!page.includes('<!-- mistvale-v13-auto-model -->'))
    assert.ok(!page.includes('routing/search/'))
  }
  assert.ok(readFileSync(release,'utf8')===original)
})

// Reconstruct the original public views by applying recorded orders. No AI
// plays a new match, and no result is used to decide which path to follow.
async function fixture(model,i){
  const {trainingBoards}=await import('../scripts/mistvale-evolution-routing-boards.mjs')
  const {open}=await import('../scripts/mistvale-v138-ffa.mjs')
  const {M}=await import('../scripts/mistvale-v13-auto-search.mjs')
  const panel=trainingBoards(0,{worker:true}),cfg=read(new URL('config.json',folder))
  const batch=read(book)
  assert.equal(cfg.split,'search')
  assert.equal(cfg.index,0)
  assert.equal(cfg.input,panel.hash)
  assert.equal(batch.key,digest(cfg))
  assert.equal(batch.hash,digest(batch.rows))
  assert.equal(digest(cfg.policy),digest(model.shared))
  const task=panel.tasks.find(t=>t.i===i&&t.seat===0)
  const row=batch.rows.find(t=>t.i===i&&t.seat===0)
  const {data,link}=JSON.parse(gunzipSync(readFileSync(new URL('games/'+i+'-0.json.gz',folder))))
  assert.equal(link,digest([batch.key,task,data]))
  assert.equal(link,row.link)
  assert.ok(row.menu&&data.shared)
  const {use}=ballot(model.gate,row.menu)
  const expected=use?data.shared:data.base
  assert.notEqual(data.shared.hash,data.base.hash)
  const decide=selector(model,shared(model.shared))
  for(const m of expected.menus)assert.equal(decide(m.kind,m.plans,0),m.choice)
  const {row:{config,terrain}}=panel.load(task)
  assert.equal(config.fog,'off')
  const replay=open(config)
  try{
    const layout=M.mapOf(replay.view()),views=[],orders=[]
    assert.equal(digest(layout.tiles),terrain)
    assert.equal(expected.terrain,terrain)
    assert.equal(expected.combat,replay.s.rng>>>0)
    const first=data.shared.menus.find(m=>m.choice)
    assert.ok(first.round<=2)
    for(const [seat,round,action] of expected.trace){
      if(round>3)break
      assert.equal(replay.side,seat)
      assert.equal(replay.s.round,round)
      if(seat===0){
        const v=replay.view()
        v.config.seed=0
        views.push(v)
        orders.push(action)
      }
      replay.act(structuredClone(action))
    }
    assert.ok(views.some(v=>v.round===3))
    assert.notDeepEqual(data.shared.trace.slice(0,first.offset+3),data.base.trace.slice(0,first.offset+3))
    return {layout,views,orders,use}
  }finally{replay.dispose()}
}

async function offlineOrders({layout,views}){
  // The browser has no Node hot-seat map registry. Supply the original
  // public layout only, leaving the installed controller untouched.
  const original=MV.scenarioMap
  MV.scenarioMap=s=>s.ffaId?layout:original(s)
  let previous
  try{
    const out=[]
    for(const v of views){
      if(previous)MV.v1313Carry(previous,v)
      previous=v
      const driver=await MV.v1313Turn(v,MV.v1313Model,true,()=>true)
      out.push(driver.next(v))
    }
    return JSON.parse(JSON.stringify(out))
  }finally{
    if(previous)MV.v1313Carry(previous,null)
    MV.scenarioMap=original
  }
}

test('offline Chromium matches archived training commands through the first routing decision',
  {timeout:300000},async t=>{
    if(!snapshots.length||!existsSync(book))return t.skip('Missing local batch-0 or portable routing snapshots')
    const page=await offline(t)
    if(!page)return
    page.setDefaultNavigationTimeout(120000)
    page.setDefaultTimeout(120000)
    for(const through of snapshots){
      const files=paths(through),model=read(files.model)
      await page.goto(pathToFileURL(files.html).href)
      await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
      assert.equal(await page.evaluate(()=>navigator.onLine),false)
      assert.deepEqual(await page.evaluate(()=>MV.v1313Model.weights.campaign),model)
      for(const i of [2,22]){
        const {layout,views,orders,use}=await fixture(model,i)
        if(through<=0)assert.equal(use,i===22)
        const actual=await page.evaluate(offlineOrders,{layout,views})
        assert.deepEqual(actual,orders)
        t.diagnostic('through '+through+', training map '+i+', shared='+use+', matched '+orders.length+' commands')
      }
    }
  })
