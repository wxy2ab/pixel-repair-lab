import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import test from 'node:test'
import {pathToFileURL} from 'node:url'
import {digest,read} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {setup} from '../scripts/mistvale-evolution-fork-panel.mjs'
import {validate} from '../scripts/mistvale-evolution-fork-play.mjs'
import {dir as archive} from '../scripts/mistvale-evolution-observe-search.mjs'
import {apply,folder,frozenAction} from '../scripts/mistvale-evolution-observe-action-fit.mjs'
import {pickAction} from '../scripts/mistvale-evolution-observe-action.mjs'
import {portable,render} from '../scripts/mistvale-evolution-observe-action-portable.mjs'
import {offline} from './mistvale-browser.mjs'

test('action player requires all four trained heads with finite normalizations',()=>{
  const head={version:2,margin:.025,terms:{bias:[0,1,.2]}}
  const gate={version:3,margin:.025,heads:{hero:head,formation:head,duo:head,trio:head}}
  for(const invalid of [null,{...gate,margin:NaN},{...gate,version:2}])
    assert.throws(()=>render({gate:invalid}),/Invalid action gate/)
  for(const bad of [null,{...head,terms:[]},{...head,terms:{test:[0,1,Infinity]}},
    {...head,terms:{test:[0,0,.3]}},{...head,terms:{test:[0,1]}}]){
    assert.throws(()=>render({gate:{...gate,heads:{...gate.heads,trio:bad}}}),/Invalid action/)
  }
  assert.throws(()=>render({gate:{...gate,heads:{duo:head}}}),/deep-equal/)
  assert.throws(()=>render({gate,shared:{}}),/Unexpected shared/)
})

// Choose the shortest changed training prefix per family. No terminal
// result or score from a development data set is used for selection.
function examples(env,model,summary){
  const {training}=read(join(archive,'before-2.json'))
  assert.equal(digest(training),summary.source)
  const candidates=[]
  for(let block=0;block<4;block++){
    const {rows,...meta}=read(join(archive,'input','7-'+block+'.json'))
    assert.equal(meta.key,env.key)
    assert.deepEqual({...meta,features:digest(rows)},training[block])
    for(const r of rows){
      if(r.seat!==0)continue
      const vote=apply(model.gate,r.cases)
      if(!vote)continue
      const t=r.cases.find(({point:p})=>p.offset===vote.offset&&p.options[vote.arm])
      const {point:p}=t
      if(p.context.fog||digest(p.original)===digest(p.options[vote.arm][0]))continue
      candidates.push({r,t,...vote})
    }
  }
  const groups=Map.groupBy(candidates.sort((a,b)=>a.offset-b.offset),item=>item.arm)
  return [...groups.values()].map(list=>list[0])
}

function prefix(env,model,{r,t,arm,offset}){
  const task=env.db.tasks[r.i],{point,results}=t
  const {proof,base}=env.db.load(task)
  assert.equal(task.seat,0)
  assert.equal(base.hash,r.original.hash)
  const {input,link,...outcome}=results[arm]
  assert.equal(input,digest([env.key,task,base.hash,point,arm]))
  const file=packed(join(env.dir,'games',input+'.json.gz'))
  assert.equal(link,file.link)
  assert.equal(link,digest([input,file.data]))
  assert.deepEqual(outcome,validate(base,task.seat,point,arm,file.data))
  const game=open(proof.row.config),M=runtime()
  try{
    const layout=M.mapOf(game.view()),views=[],orders=[]
    assert.equal(digest(layout.tiles),r.terrain)
    assert.equal(game.s.rng>>>0,file.data.combat)
    for(const [j,[seat,round,action]] of file.data.trace.entries()){
      if(round>point.round+1)break
      assert.equal(game.side,seat)
      assert.equal(game.s.round,round)
      if(!seat){
        const v=game.view()
        v.config.seed=0
        if(j===offset){
          assert.equal(pickAction(M,model.gate,point,v),arm)
          assert.notDeepEqual(action,point.original)
        }
        views.push(v)
        orders.push(action)
      }
      game.act(structuredClone(action))
    }
    assert.ok(views.some(v=>v.round===point.round+1),'Expected a subsequent turn')
    return {layout,views,orders}
  }finally{game.dispose()}
}

async function browserOrders({layout,views}){
  // Only restore the public map. The real browser player chooses the edit
  // and carries its own command queue through successive board identities.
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

test('offline candidate reproduces real purchase and movement edits, then resumes play',
  {timeout:300000},async t=>{
    const html=join(folder(2),'Mistvale-Action.html')
    if(!existsSync(html))return t.skip('Missing local before-2 action player')
    const {dir,model,summary}=frozenAction(2)
    assert.equal(portable(dir,true).model,summary.model)
    const env=setup('7',true),samples=examples(env,model,summary)
    assert.deepEqual(new Set(samples.map(q=>q.t.point.kind)),new Set(['advance','purchase']))
    const page=await offline(t)
    if(!page)return
    page.setDefaultTimeout(120000)
    await page.goto(pathToFileURL(html).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.deepEqual(await page.evaluate(()=>MV.v1313Model.weights.campaign),model)
    for(const sample of samples){
      const {layout,views,orders}=prefix(env,model,sample)
      const actual=await page.evaluate(browserOrders,{layout,views})
      assert.deepEqual(actual,orders)
      t.diagnostic([sample.r.id,'round '+sample.t.point.round,sample.arm,
        sample.score.toFixed(6),orders.length+' matched commands'].join(' · '))
    }
  })
