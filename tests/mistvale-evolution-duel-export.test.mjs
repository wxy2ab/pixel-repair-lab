import assert from 'node:assert/strict'
import {existsSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import test from 'node:test'
import {offline} from './mistvale-browser.mjs'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {chooseDuel,duelTurn,duelVector} from '../scripts/mistvale-evolution-duel-policy.mjs'
import {render,portable} from '../scripts/mistvale-evolution-duel-export.mjs'

function sample(){
  return {shared:{classifier:{version:1,trees:{}},split:{}},
    gate:{version:6,threshold:.02,margin:0,prior:0,replan:false,
      matrix:Array(102).fill(0),reset:Array(102).fill(0)}}
}
test('duel export rejects wrong gate versions, widths, holes and nonnumeric inputs',()=>{
  for(const mutate of [g=>g.version=5,g=>g.margin=NaN,g=>g.threshold=null,g=>g.prior='0',
    g=>g.replan=1,g=>g.extra=1,g=>g.reset.pop(),g=>g.matrix.push(0),
    g=>delete g.matrix[100],g=>g.reset[1]=Infinity,g=>g.matrix[0]='1']){
    const spec=sample()
    mutate(spec.gate)
    assert.throws(()=>render(spec),/duel/i)
  }
})
test('the offline export binds the model and never repairs a modified receipt',t=>{
  const dir=mkdtempSync(join(tmpdir(),'mistvale-duel-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const model=sample(),html=join(dir,'Mistvale-Duel.html'),file=join(dir,'portable.json')
  writeFileSync(join(dir,'model.json'),JSON.stringify(model))
  assert.throws(()=>portable(dir,true),/ENOENT/)
  assert.ok(!existsSync(html)&&!existsSync(file))
  const saved=portable(dir)
  assert.equal(saved.model,digest(model))
  assert.deepEqual(portable(dir,true),saved)
  assert.deepEqual(JSON.parse(readFileSync(file,'utf8')),saved)
  const source=readFileSync(html,'utf8')
  assert.ok(source.includes("T('战术矩阵实验','Tactical matrix trial')"))
  assert.ok(source.includes('session.driver=duelTurn('))
  writeFileSync(file,'{}')
  assert.throws(()=>portable(dir),/Changed duel/)
  assert.equal(readFileSync(file,'utf8'),'{}')
})

// Two real training lines: changing a buff target in partial fog, and
// replacing a basic attack with a mark. Include the following full turn
// so the reset cursor and the one-intervention limit both matter.
function fixture(id,db,games,model,summary){
  const {b,rows,dir}=games
  const gameRow=rows.find(r=>r.id===id),{j,i,seat,players,terrain}=gameRow
  const {point,round}=b.rows[j].events[0]
  const event=b.rows[j].events[0]
  assert.equal(duelVector(event).length,102)
  const choice=chooseDuel(model.gate,event)
  assert.equal(choice.arm,'matrix')
  assert.ok(summary.terrains.includes(terrain))
  const {proof,base}=db.load({i,players,seat})
  assert.equal(base.hash,gameRow.original.hash)
  const saved=packed(join(dir,'traces',j+'-matrix.json.gz'))
  const input=digest([base.hash,proof,[{point,arm:'matrix'}]])
  assert.equal(saved.input,input)
  assert.equal(saved.link,gameRow.links.matrix)
  assert.equal(saved.link,digest([input,saved.data]))
  const {trace,hash,combat}=saved.data
  assert.equal(hash,traceHash(trace))
  assert.equal(hash,gameRow.matrix.hash)
  assert.deepEqual(trace.slice(0,point.offset),base.trace.slice(0,point.offset))
  assert.deepEqual(base.trace[point.offset],[seat,round,point.original])
  assert.deepEqual(trace[point.offset],[seat,round,point.options.matrix[0]])
  assert.notDeepEqual(point.options.matrix[0],point.original)
  const M=runtime(),g=open(proof.row.config)
  const orders=[],views=[],events=[]
  const local={memory:{},weights:proof.pool.champion}
  const restore=installKnownForts(M)
  try{
    const layout=M.mapOf(g.view())
    M.wildUnits(g.s)
    assert.equal(digest(layout.tiles),terrain)
    assert.equal(g.s.rng>>>0,combat)
    let driver,cursor
    for(const [offset,[k,n,action]] of trace.entries()){
      if(n>round+1)break
      assert.equal(g.side,k)
      assert.equal(g.s.round,n)
      if(k===seat){
        const v=g.view()
        v.config.seed=0
        cursor=offset
        driver??=duelTurn(M,M.v1313Turn,v,local,model.gate,e=>events.push({offset:cursor,...e}))
        const actual=driver.next(v)
        assert.deepEqual(actual,action,id+' Node command '+offset)
        views.push(v)
        orders.push(actual)
        if(actual.kind==='end')driver=null
      }
      g.act(action)
    }
    assert.equal(events.length,1)
    assert.equal(events[0].offset,point.offset)
    assert.deepEqual(events[0].choice,choice)
    assert.deepEqual(events[0].issued,point.options.matrix[0])
    assert.equal(views.at(-1).round,round+1)
    assert.equal(orders.at(-1).kind,'end')
    return {id,orders,layout,views,seed:proof.row.config.seed,offset:point.offset,original:point.original,
      issued:events[0].issued,round}
  }finally{g.dispose();restore()}
}

// The browser's ordinary single-player map resolver does not know the
// Node arena's private layout registry. Supply just the fixture terrain
// and the three neutral posts before passing sanitized public frames.
async function browserOrders({views,layout,seed}){
  const M=globalThis.MV,resolve=M.scenarioMap
  M.scenarioMap=s=>s.ffaId?layout:resolve(s)
  let previous,last
  const orders=[]
  try{
    const start=views[0]
    M.wildUnits({...start,config:{...start.config,seed}})
    for(const v of views){
      if(previous)M.v1313Carry(previous,v)
      if(await M.v1313Turn(v,M.v1313Model,true,()=>false))throw Error('Cancelled duel driver')
      const driver=await M.v1313Turn(v,M.v1313Model,true,()=>true)
      if(last&&previous.round!==v.round&&last.next(previous)!==null)throw Error('Expired cursor')
      orders.push(driver.next(v))
      previous=v
      last=driver
    }
    M.v1313Carry(previous,null)
    if(last.next(previous)!==null)throw Error('Cursor persisted after closing game')
    return JSON.parse(JSON.stringify(orders))
  }finally{M.scenarioMap=resolve}
}

test('frozen offline duel release reproduces the archived first substitutions and following turns',
  {timeout:300000},async t=>{
    const {dir,frozen}=await import('../scripts/mistvale-evolution-duel-fit.mjs')
    const html=join(dir,'Mistvale-Duel.html')
    if(!existsSync(html))return t.skip('Optional frozen duel release missing')
    const entry=new URL('../training/mistvale/evolution/duels/Mistvale-Duel.html',import.meta.url)
    assert.ok(readFileSync(html).equals(readFileSync(entry)))
    const {model,summary}=frozen()
    assert.equal(portable(dir,true).model,summary.model)
    const {readGames}=await import('../scripts/mistvale-evolution-duel-games.mjs')
    const {source}=await import('../scripts/mistvale-evolution-fork-source.mjs')
    const games=readGames('train'),db=source('search-0',{worker:true})
    const cases=['train-0/0','train-15/0'].map(id=>fixture(id,db,games,model,summary))
    const page=await offline(t)
    if(!page)return
    page.setDefaultTimeout(120000)
    await page.goto(entry.href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.deepEqual(await page.evaluate(()=>MV.v1313Model.weights.campaign),model)
    // The FFA adapter relabels rival gear and heroes relative to the
    // active seat. Reuse exactly the same adjustments in this test.
    const host=readFileSync(new URL('../scripts/mistvale-free-for-all.mjs',import.meta.url),'utf8')
    const start=host.indexOf('M.relicBonus='),stop=host.indexOf('function board(')
    assert.ok(start>=0&&stop>start)
    await page.evaluate('(()=>{const M=globalThis.MV,{relicBonus}=M\n'+host.slice(start,stop)+'\n})()')
    for(const {id,views,orders,seed,layout,round,offset,original,issued} of cases){
      const result=await page.evaluate(browserOrders,{views,layout,seed})
      assert.equal(result.length,orders.length)
      for(const [i,expected] of orders.entries())assert.deepEqual(result[i],expected,id+' browser command '+i)
      t.diagnostic(JSON.stringify({id,commands:orders.length,round,offset,original,issued}))
    }
    assert.deepEqual(await page.evaluate(()=>MV.v1313Model.weights.campaign),model)
  })
