import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import test from 'node:test'
import {pathToFileURL} from 'node:url'
import {gunzipSync} from 'node:zlib'
import {portable,render} from '../scripts/mistvale-evolution-observe-portable.mjs'
import {decide} from '../scripts/mistvale-evolution-observe-policy.mjs'
import {space} from '../scripts/mistvale-evolution-observe-space.mjs'
import {budget} from '../scripts/mistvale-evolution-observe-budget.mjs'
import {selector} from '../scripts/mistvale-evolution-routing-policy.mjs'
import {shared} from '../scripts/mistvale-evolution-reactive-format.mjs'
import {offline} from './mistvale-browser.mjs'

const training=new URL('../training/mistvale/evolution/routing/search/',import.meta.url)
const release=new URL('../release/Mistvale.html',import.meta.url)
const file=(batch,path)=>new URL('batch-'+batch+'/'+path,training)
const read=path=>JSON.parse(readFileSync(path,'utf8'))
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const gate={version:2,margin:.025,terms:{
  'budget/wood':[8.5,1,-1],'space/exploredShare':[0,1,.5],'family/axis':[0,1,-4]
}}

test('reject malformed normalization terms and untrusted policies before packaging',()=>{
  for(const terms of [null,[],{x:[1,1]},{x:[0,0,1]},{x:[0,1,NaN]},{x:[Infinity,1,1]},
    {x:[0,1,'1']},{x:new Array(3)},{constructor:[1,1,1]}])
    assert.throws(()=>render({gate:{...gate,terms}}),/Invalid observation/)
  for(const invalid of [undefined,{...gate,margin:NaN},{...gate,version:1}])
    assert.throws(()=>render({gate:invalid}),/Invalid observation/)
  assert.throws(()=>render({shared:{},gate}),/Unexpected shared/)
})

// Apply only an existing training prefix. The two paths share all commands
// up to the disagreement, so selecting an arm requires no future outcomes.
async function fixture(model,batch,i){
  const {trainingBoards}=await import('../scripts/mistvale-evolution-routing-boards.mjs')
  const {open}=await import('../scripts/mistvale-v138-ffa.mjs')
  const {M}=await import('../scripts/mistvale-v13-auto-search.mjs')
  const input=trainingBoards(batch,{worker:true}),cfg=read(file(batch,'config.json'))
  const book=read(file(batch,'outcomes.json'))
  assert.equal(cfg.split,'search')
  assert.equal(cfg.input,input.hash)
  assert.equal(book.key,digest(cfg))
  assert.equal(book.hash,digest(book.rows))
  assert.deepEqual(model.shared,cfg.policy)
  const task=input.tasks.find(t=>t.i===i&&!t.seat)
  const {data,link}=JSON.parse(gunzipSync(readFileSync(file(batch,'games/'+i+'-0.json.gz'))))
  assert.equal(link,digest([book.key,task,data]))
  assert.equal(link,book.rows.find(t=>t.i===i&&!t.seat).link)
  const {row}=input.load(task),{base,shared:alternative}=data
  const first=alternative.menus.find(m=>m.choice!==0)
  assert.deepEqual(base.trace.slice(0,first.offset),alternative.trace.slice(0,first.offset))
  assert.notDeepEqual(base.trace[first.offset],alternative.trace[first.offset])
  const game=open(row.config)
  try{
    const layout=M.mapOf(game.view()),views=[],orders=[],votes=[]
    assert.equal(row.config.fog,'off')
    assert.equal(digest(layout.tiles),row.terrain)
    for(const path of [base,alternative]){
      assert.equal(path.combat,game.s.rng>>>0)
      assert.equal(path.terrain,row.terrain)
    }
    let live,expected=base,start
    const pick=decide(M,model,shared(model.shared),()=>live,space,budget,selector,t=>votes.push(t))
    const menus=Map.groupBy(base.menus,m=>m.offset)
    for(let j=0;j<expected.trace.length;j++){
      const [seat,round]=expected.trace[j]
      if(round>first.round+1)break
      assert.equal(game.side,seat)
      assert.equal(game.s.round,round)
      if(!seat){
        live=game.view()
        live.config.seed=0
        if(round===first.round)start??=budget(M,live)
        if(j<=first.offset)for(const m of menus.get(j)??[]){
          const choice=pick(m.kind,m.plans,0)
          if(votes.length){
            assert.equal(j,first.offset)
            assert.equal(m.kind,first.kind)
            assert.equal(choice,votes[0].use?first.choice:0)
            expected=votes[0].use?alternative:base
            break
          }
        }
        views.push(live)
        orders.push(expected.trace[j][2])
      }
      game.act(structuredClone(expected.trace[j][2]))
    }
    assert.equal(votes.length,1)
    assert.ok(views.some(v=>v.round===first.round+1))
    const [{kind,x,use}]=votes
    if(kind==='edit-army'){
      assert.deepEqual([start.wood,x['budget/wood']],[10,7])
      assert.deepEqual([start.gold,x['budget/gold']],[31,26])
      assert.ok(use)
    }else{
      assert.equal(kind,'edit-axis')
      assert.ok(!use)
    }
    return {layout,views,orders,kind,use}
  }finally{game.dispose()}
}

async function browserOrders({layout,views}){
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

test('offline policy reads turn-opening and post-purchase boards and carries the selected route',
  {timeout:300000},async t=>{
    const samples=[[0,2],[1,53]]
    if(!samples.every(([batch,i])=>existsSync(file(batch,'games/'+i+'-0.json.gz'))))
      return t.skip('Missing archived routing training games')
    const model={shared:read(file(0,'config.json')).policy,gate}
    const dir=mkdtempSync(join(tmpdir(),'mistvale-observe-'))
    t.after(()=>rmSync(dir,{recursive:true,force:true}))
    const hash=()=>createHash('sha256').update(readFileSync(release)).digest('hex')
    const original=hash()
    writeFileSync(join(dir,'model.json'),JSON.stringify(model))
    assert.throws(()=>portable(dir,true),/ENOENT/)
    const output=join(dir,'Mistvale-Observe.html')
    assert.equal(existsSync(output),false)
    const receipt=portable(dir)
    assert.equal(receipt.model,digest(model))
    assert.deepEqual(portable(dir,true),receipt)
    assert.equal(hash(),original)
    const page=await offline(t)
    if(!page)return
    page.setDefaultTimeout(120000)
    await page.goto(pathToFileURL(output).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.deepEqual(await page.evaluate(()=>MV.v1313Model.weights.campaign),model)
    for(const [batch,i] of samples){
      const {layout,views,orders,kind,use}=await fixture(model,batch,i)
      const actual=await page.evaluate(browserOrders,{layout,views})
      assert.deepEqual(actual,orders)
      t.diagnostic(kind+' shared='+use+' matched '+orders.length+' commands')
    }
    writeFileSync(join(dir,'portable.json'),'{}')
    assert.throws(()=>portable(dir),/Changed/)
    assert.deepEqual(read(join(dir,'portable.json')),{})
  })
