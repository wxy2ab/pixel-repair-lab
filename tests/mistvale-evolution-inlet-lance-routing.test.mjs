import test from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {runInNewContext} from 'node:vm'
import {common,infer,route} from '../scripts/mistvale-evolution-inlet-lance-routing.mjs'
import {pair,totals,interval,validatePage,run} from '../scripts/mistvale-evolution-inlet-lance-routing-study.mjs'

const c=Object.freeze({n:3,goal:'leaders',slots:3,race:1,city:1,size:3,rich:2,first:1,fog:'off'})
const model={
  width:1,heads:{town:{arms:['foundry'],offset:0}},
  norm:{keys:[],mean:Array(27).fill(0),inv:Array(27).fill(1)},
  nets:[{W:Array(27).fill(0),U:[.09,0,.10,0,0,0,0,0]}]
}
const view={i:6,seat:0,x:{}}
const outcome=(win,timeout,char)=>({win,timeout,winner:win?0:timeout?null:2,rounds:18,hash:char.repeat(64)})
const row=()=>({i:6,seat:0,group:'leaders/limited/3',c,terrain:'1'.repeat(64),routes:{map:'foundry'},
  results:{base:outcome(true,false,'1'),foundry:outcome(true,false,'2'),caravan:outcome(false,true,'3')}})

test('switch only the two prescribed openings and preserve other search alternatives',()=>{
  for(const slots of [2,3,4])for(const goal of ['leaders','eliminate']){
    const t={goal,slots}
    assert.equal(route(t,'foundry'),'caravan')
    assert.equal(route(t,'line'),goal==='leaders'?'base':'line')
    for(const a of ['base','guild','caravan','prior','raid'])assert.equal(route(t,a),a)
  }
})

test('one slot, open maps, unsupported rules and missing scene keep the original arm',()=>{
  for(const t of [null,{},...[-1,0,1,2.5,5,'2'].map(slots=>({...c,slots})),{...c,goal:'other'}]){
    for(const a of ['foundry','line'])assert.equal(route(t,a),a)
  }
})

test('a live route only needs goal and slots',()=>{
  const tiny=new Proxy(c,{get(o,k){assert.ok(['slots','goal'].includes(k));return o[k]}})
  assert.equal(route(tiny,'line'),'base')
  assert.equal(route(tiny,'foundry'),'caravan')
})

test('the fixed threshold and timeout penalty precede routing, with no R1 observation falling back to base',()=>{
  assert.ok(Object.isFrozen(common))
  assert.equal(infer({model},c,{}),'caravan')
  assert.equal(infer({model},c,null),'base')
  const weak=structuredClone(model)
  weak.nets[0].U[0]=.06
  assert.equal(infer({model:weak},c,{}),'base')
})

test('browser bundle agrees with Node without access to archive, fs or the engine',async()=>{
  const result=await build({entryPoints:['scripts/mistvale-evolution-inlet-lance-routing.mjs'],write:false,
    bundle:true,platform:'browser',format:'iife',globalName:'policy',metafile:true,treeShaking:true})
  const names=Object.keys(result.metafile.inputs).map(s=>s.split('/').at(-1))
  assert.deepEqual(names.sort(),['lance-routing','shoal-policy','shoal-value'].map(k=>'mistvale-evolution-inlet-'+k+'.mjs'))
  const browser=runInNewContext(result.outputFiles[0].text+'\npolicy')
  assert.equal(browser.infer({model},c,{}),infer({model},c,{}))
})

test('pair keeps new losses and timeouts, and never substitutes the best result',()=>{
  const t=row(),loss=pair(model,t,view)
  assert.equal(loss.winDelta,-1)
  assert.equal(loss.timeoutDelta,1)
  const r=t.results
  ;[r.caravan,r.foundry]=[r.foundry,r.caravan]
  const win=pair(model,t,view)
  assert.equal(win.after.arm,loss.after.arm)
  assert.equal(win.winDelta,1)
  const s=totals([loss,win])
  assert.deepEqual([s.net,s.gained,s.lost,s.newTimeout,s.avoidedTimeout,s.timeNet],[0,1,1,1,1,0])
})

test('mismatched R1 seat, original decision or terminal label fails closed',()=>{
  const t=row()
  assert.throws(()=>pair(model,t,{...view,seat:1}))
  assert.throws(()=>pair(model,{...t,routes:{map:'line'}},view))
  t.results.caravan.win=true
  assert.throws(()=>pair(model,t,view))
})

test('paired intervals keep seats of a common terrain together',()=>{
  const t=pair(model,row(),view)
  const opposite={...t,seat:1,before:t.after,after:t.before,winDelta:1,timeoutDelta:-1}
  assert.deepEqual(interval([t,opposite]),[0,0])
  assert.equal(interval([]),null)
})

test('reject missing seats, duplicate maps and pages outside the frozen scope',()=>{
  const rows=Array.from({length:36},(_,i)=>[0,1,2].map(seat=>({i,seat,players:3,slots:i<24?2:0,
    goal:'leaders',terrain:i.toString(16).padStart(64,'0')}))).flat()
  const seen=new Set()
  validatePage(rows,seen)
  assert.throws(()=>validatePage(rows,seen))
  assert.throws(()=>validatePage(rows.slice(1),new Set()))
  assert.throws(()=>validatePage([{...rows[0],seat:1},...rows.slice(1)],new Set()))
  for(const page of [8,9.3,31])assert.throws(()=>run('--read',page))
})
