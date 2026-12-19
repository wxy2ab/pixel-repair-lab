import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import test from 'node:test'
import {pathToFileURL} from 'node:url'
import {folder,frozen} from '../scripts/mistvale-evolution-observe-fit.mjs'
import {predict} from '../scripts/mistvale-evolution-observe-learn.mjs'
import {observeVote} from '../scripts/mistvale-evolution-observe-data.mjs'
import {portable} from '../scripts/mistvale-evolution-observe-portable.mjs'
import {setup,load} from '../scripts/mistvale-evolution-routing-games.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {offline} from './mistvale-browser.mjs'

// Select by the model's first vote and prefix length only, never by winner.
function examples(training,gate){
  const eligible=training.filter(t=>['search-0','search-1'].includes(t.group)&&t.seat===0&&
    t.menu&&t.menu.plans[0].x.fog===0)
  const rows=eligible.toSorted((a,b)=>a.offset-b.offset).map(r=>{
    const score=predict(gate,r.x)
    return {r,score,use:score>gate.margin}
  })
  assert.ok(rows.length>=2,'Need two training disagreements without fog')
  for(const first of rows){
    const second=rows.find(t=>t.use!==first.use&&t.r.group!==first.r.group)
    if(second)return [first,second]
  }
  return [rows[0],rows.find(t=>t.use!==rows[0].use)??rows[1]]
}

function prefix(model,{r,score,use}){
  const env=setup('search',Number(r.group.slice(7)),true)
  const task=env.input.tasks.find(t=>t.i===r.i&&t.seat===r.seat)
  assert.equal(task.players,r.players)
  const {row,data:{base,shared}}=load(env,task)
  assert.deepEqual(row.menu,r.menu)
  assert.deepEqual(row.base,r.base)
  assert.deepEqual(row.shared,r.shared)
  const first=shared.menus.find(m=>m.choice)
  assert.equal(first.offset,r.offset)
  assert.equal(first.round,r.round)
  const {row:{config}}=env.input.load(task)
  assert.equal(config.fog,'off')
  const chosen=use?shared:base,other=use?base:shared
  const changed=chosen.trace.findIndex((a,j)=>JSON.stringify(a)!==JSON.stringify(other.trace[j]))
  assert.ok(changed>=r.offset,'Expected a divergent trace after the gate')
  const M=runtime(),game=open(config),restore=installKnownForts(M)
  try{
    const layout=M.mapOf(game.view()),views=[],orders=[]
    let after=0
    for(const [j,[seat,round,action]] of chosen.trace.entries()){
      assert.equal(game.side,seat)
      assert.equal(game.s.round,round)
      if(!seat){
        const v=game.view()
        v.config.seed=0
        if(j===r.offset){
          const vote=observeVote(M,v,r.menu,model)
          assert.deepEqual(vote.x,r.x)
          assert.equal(vote.score,score)
          assert.equal(vote.use,use)
        }
        views.push(v)
        orders.push(action)
        if(j>=changed&&++after>=6)break
      }
      game.act(structuredClone(action))
    }
    assert.ok(after>0,'No candidate command at the actual divergence')
    return {layout,views,orders}
  }finally{restore();game.dispose()}
}

async function runBrowser({layout,views}){
  // Supply the hot-seat map to the single-player browser. The installed
  // player makes every decision, without a forced ballot or weight change.
  const original=MV.scenarioMap
  MV.scenarioMap=s=>s.ffaId?layout:original(s)
  let before
  try{
    const orders=[]
    for(const v of views){
      if(before)MV.v1313Carry(before,v)
      before=v
      const driver=await MV.v1313Turn(v,MV.v1313Model,true,()=>true)
      orders.push(driver.next(v))
    }
    return JSON.parse(JSON.stringify(orders))
  }finally{
    if(before)MV.v1313Carry(before,null)
    MV.scenarioMap=original
  }
}

test('frozen observation model reproduces actual training branches offline',{timeout:300000},async t=>{
  const html=join(folder(1),'Mistvale-Observe.html')
  if(!existsSync(html))return t.skip('No local through-1 observation player')
  const {dir,model,summary,training}=frozen(1)
  assert.equal(portable(dir,true).model,summary.model)
  const samples=examples(training,model.gate)
  if(samples[0].use===samples[1].use)
    t.diagnostic('Only one gate outcome available on eligible seat-zero training maps')
  const page=await offline(t)
  if(!page)return
  page.setDefaultTimeout(120000)
  await page.goto(pathToFileURL(html).href)
  await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
  assert.equal(await page.evaluate(()=>navigator.onLine),false)
  assert.deepEqual(await page.evaluate(()=>MV.v1313Model.weights.campaign),model)
  for(const sample of samples){
    const {r,score,use}=sample
    const {layout,views,orders}=prefix(model,sample)
    const actual=await page.evaluate(runBrowser,{layout,views})
    assert.deepEqual(actual,orders)
    t.diagnostic([r.id,'round '+r.round,r.menu.kind,'score='+score.toFixed(6),
      'shared='+use,orders.length+' matched commands'].join(' · '))
  }
})
