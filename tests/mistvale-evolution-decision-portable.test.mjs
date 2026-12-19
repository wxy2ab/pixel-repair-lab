import assert from 'node:assert/strict'
import {existsSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import test from 'node:test'
import {pathToFileURL} from 'node:url'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {state} from '../scripts/mistvale-evolution-decision-state.mjs'
import {vector,decisionTurn} from '../scripts/mistvale-evolution-decision-policy.mjs'
import {portable,render} from '../scripts/mistvale-evolution-decision-portable.mjs'
import {offline} from './mistvale-browser.mjs'

function model(){
  const arms=['line','hire','hold','support','growth','reserve','escort']
  const x=state({v4Visible:s=>s,mapOf:()=>({rules:{}})},{gold:[0,0],units:[]})
  const fields=Object.keys(x).sort(),width=vector(fields,x,{}).length
  const weights=Object.fromEntries(arms.map(arm=>[arm,Array(width).fill(0)]))
  // A real economic feature decides whether the first formation offer
  // clears the threshold. Competing programs keep their zero score.
  weights.line[1+fields.indexOf('materialIncome')]=1
  return {shared:{classifier:{version:1,trees:{}},split:{}},
    gate:{version:5,arms,fields,weights,threshold:.01}}
}

test('the export rejects unknown inputs, shifted columns and invalid program weights',()=>{
  for(const change of [
    g=>{g.version=4},g=>{g.threshold=Infinity},g=>{g.fields[0]='__proto__'},
    g=>{g.fields[1]=g.fields[0]},g=>{g.fields.reverse()},g=>{g.fields.push('zzz')},
    g=>{g.arms[2]='hire'},g=>{delete g.weights.escort},g=>{g.weights.line.pop()},
    g=>{g.weights.hire[1]=NaN},g=>{g.weights.support[1]='0'},g=>{g.weights.line[2]=null}
  ]){
    const spec=model()
    change(spec.gate)
    assert.throws(()=>render(spec),/decision/i)
  }
})

function fixture(gate){
  const M=runtime(),restore=installKnownForts(M)
  const game=open({seed:135,size:3,sides:2,races:[0,4],race:0,fog:'off',mode:'city',richness:3,
    victory:'leaders',townLimits:{actions:1,trade:1},limit:10})
  const local={memory:{},weights:{schema:1,stage:0,heads:{}}}
  const view=()=>{const v=game.view();v.config.seed=0;return v}
  const views=[],orders=[],events=[]
  try{
    const layout=M.mapOf(view())
    for(let round=1;round<=6;round++){
      assert.equal(game.side,0)
      assert.equal(game.s.round,round)
      const driver=decisionTurn(M,M.v1313Turn,view(),local,gate,e=>events.push(e))
      for(let i=0;i<512;i++){
        const v=view(),action=driver.next(v)
        views.push(v)
        orders.push(action)
        assert.ok(game.act(action))
        if(action.kind==='end')break
      }
      assert.equal(game.side,1)
      game.act({kind:'end'})
    }
    assert.deepEqual(events.map(e=>[e.arm,e.round,e.original.type,e.action.type]),
      [['line',1,'archer','mage'],['line',4,'archer','infantry']])
    assert.ok(events.every(e=>e.value>gate.threshold))
    return {layout,views,orders}
  }finally{game.dispose();restore()}
}

async function browserOrders({layout,views}){
  const original=MV.scenarioMap
  MV.scenarioMap=s=>s.ffaId?layout:original(s)
  const orders=[]
  let previous,last
  try{
    for(const v of views){
      if(previous)MV.v1313Carry(previous,v)
      if(await MV.v1313Turn(v,MV.v1313Model,true,()=>false))throw Error('Cancelled driver')
      const driver=await MV.v1313Turn(v,MV.v1313Model,true,()=>true)
      if(last&&previous.round!==v.round&&last.next(previous)!==null)throw Error('Expired cursor')
      orders.push(driver.next(v))
      previous=v
      last=driver
    }
    MV.v1313Carry(previous,null)
    if(last.next(previous)!==null)throw Error('Cursor persisted after closing game')
    return JSON.parse(JSON.stringify(orders))
  }finally{MV.scenarioMap=original}
}

test('offline decision model matches six turns and protects the immutable export',
  {timeout:300000},async t=>{
    const dir=mkdtempSync(join(tmpdir(),'mistvale-decision-'))
    t.after(()=>rmSync(dir,{recursive:true,force:true}))
    const spec=model(),html=join(dir,'Mistvale-Decision.html'),receipt=join(dir,'portable.json')
    writeFileSync(join(dir,'model.json'),JSON.stringify(spec))
    assert.throws(()=>portable(dir,true),/ENOENT/)
    assert.ok(!existsSync(html)&&!existsSync(receipt))
    const saved=portable(dir)
    assert.equal(saved.model,digest(spec))
    assert.deepEqual(portable(dir,true),saved)
    assert.ok(readFileSync(html,'utf8').includes("T('局面决策实验','Decision trial')"))
    writeFileSync(receipt,'{}')
    assert.throws(()=>portable(dir),/Changed/)
    assert.equal(readFileSync(receipt,'utf8'),'{}')
    const {layout,views,orders}=fixture(spec.gate)
    const page=await offline(t)
    if(!page)return
    page.setDefaultTimeout(120000)
    await page.goto(pathToFileURL(html).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.deepEqual(await page.evaluate(()=>MV.v1313Model.weights.campaign),spec)
    assert.deepEqual(await page.evaluate(browserOrders,{layout,views}),orders)
    t.diagnostic(orders.length+' matching commands including two formation changes')
  })

test('frozen offline weights reproduce the three investments on train-8',
  {timeout:300000},async t=>{
    const {dir,frozen}=await import('../scripts/mistvale-evolution-decision-fit.mjs')
    const html=join(dir,'Mistvale-Decision.html')
    if(!existsSync(html))return t.skip('No packaged decision model')
    const {model:spec,summary}=frozen()
    assert.equal(portable(dir,true).model,summary.model)
    const {setup,home,block}=await import('../scripts/mistvale-evolution-horizon-games.mjs')
    const env=setup(true),task={i:8,players:4,seat:0}
    const {proof:{row},base}=env.get(task)
    assert.equal(row.config.fog,'off')
    assert.ok(summary.terrains.includes(row.terrain))
    const r=block(2,env).rows.find(t=>t.i===task.i&&t.seat===task.seat)
    const {input,link,changes}=r.results.growth
    assert.equal(digest([env.key,task,base.hash,'growth']),input)
    const file=packed(join(home,'games',input+'.json.gz'))
    const {data}=file
    assert.equal(file.link,link)
    assert.equal(link,digest([input,data]))
    assert.equal(traceHash(data.trace),data.hash)
    assert.equal(data.hash,r.results.growth.hash)
    assert.deepEqual(changes,data.events.slice(1))
    assert.deepEqual(changes.map(t=>[t.round,t.action.op,t.action.type]),
      [[1,'build','academy'],[2,'build','armory'],[3,'upgrade','armory']])
    const M=runtime(),game=open(row.config)
    t.after(()=>game.dispose())
    t.after(installKnownForts(M))
    const layout=M.mapOf(game.view())
    assert.equal(digest(layout.tiles),data.terrain)
    assert.equal(game.s.rng>>>0,data.combat)
    const orders=[],views=[]
    assert.equal(data.result.remnantTurns[0],0)
    for(const [seat,round,action] of data.trace){
      assert.equal(seat,game.side)
      assert.equal(round,game.s.round)
      if(!seat){
        const v=game.view()
        v.config.seed=0
        views.push(v)
        orders.push(action)
      }
      game.act(action)
    }
    assert.equal(orders.length,data.result.commands[0])
    assert.notEqual(game.s.phase,'playing')
    const page=await offline(t)
    if(!page)return
    page.setDefaultTimeout(120000)
    await page.goto(pathToFileURL(html).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.deepEqual(await page.evaluate(()=>MV.v1313Model.weights.campaign),spec)
    // Reproduce the arena's public adjustments to enemy relics, hero
    // bonuses and race labels. The exported model itself stays unchanged.
    const host=readFileSync(new URL('../scripts/mistvale-free-for-all.mjs',import.meta.url),'utf8')
    const from=host.indexOf('M.relicBonus='),end=host.indexOf('function board(')
    assert.ok(from>=0&&end>from)
    await page.evaluate('(()=>{const M=globalThis.MV,{relicBonus}=M\n'+host.slice(from,end)+'\n})()')
    const actual=await page.evaluate(browserOrders,{layout,views})
    assert.equal(actual.length,orders.length)
    for(const [i,a] of orders.entries())assert.deepEqual(actual[i],a,'Browser command '+i)
    assert.deepEqual(await page.evaluate(()=>MV.v1313Model.weights.campaign),spec)
    t.diagnostic(orders.length+' training commands matched, including all three economic changes')
  })
