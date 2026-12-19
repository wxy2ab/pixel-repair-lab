import test from 'node:test'
import assert from 'node:assert/strict'
import {fit as old} from '../scripts/mistvale-evolution-inlet-grid-fit.mjs'
import {path} from '../scripts/mistvale-evolution-inlet-grid-player.mjs'
import {fit,utility,promote} from '../scripts/mistvale-evolution-inlet-horizon-fit.mjs'
import {fit as train,alternatives} from '../scripts/mistvale-evolution-inlet-switch-model.mjs'
const g='eliminate/open/2'
function fixture(index){
  const results={},film={}
  for(const k of ['base','raid','needle','late','relief']){
    results[k]={win:k==='needle',timeout:false,hash:k}
    film[k]={fallen:0}
  }
  return {group:g,index,i:index*36,results,film,windows:{commit:{x:{}},pursue:{x:{}}}}
}
test('a valuable continuation can enter directly at launch even if its short prefix has no wins',()=>{
  const history=[184,185,186].map(fixture)
  const grid=old(history,187).model
  const {launch}=fit(history,grid,187)
  const windows={commit:{x:{}},get pursue(){throw Error('reading a future position')}}
  assert.equal(path(grid,g,windows),'base')
  assert.equal(path(launch,g,windows),'needle')
  assert.equal(path(grid,g,windows),'base')
  assert.throws(()=>fit(history,grid,186))
  const two=history.slice(0,2)
  assert.equal(path(fit(two,old(two,186).model,186).launch,g,windows),'base')
})
test('eliminated seat remains a non-win without a penalty for play between remaining sides',()=>{
  const loss={win:false,timeout:true}
  assert.equal(utility(loss,{fallen:13}),0)
  assert.equal(utility(loss,{fallen:0}),-.25)
})
test('promotion uses past measured decisions only and requires more than a single batch',()=>{
  const rows=[184,185,186].map(fixture)
  const m=fit(rows,old(rows,187).model,187)
  const oldData=rows.map(({index,i})=>({group:g,i,index,picks:{grid:'base',launch:'needle',local:'base',stable:'base'},
    scores:{grid:0,launch:1},wins:{grid:false,launch:true}}))
  assert.equal(promote(oldData.slice(0,2),m,187).evidenceByGroup[g].mode,'grid')
  assert.equal(promote(oldData,m,187).evidenceByGroup[g].mode,'launch')
  assert.throws(()=>promote(oldData,m,186))
})
const q={index:187,group:'leaders/limited/4',gate:null,active:'base',first:'line',second:'guild',city:1,rich:2}
const loss={win:false},win={win:true}
const history=[184,185,186].map(index=>({...q,index,i:index*36,outcomes:{base:loss,line:loss,guild:loss,caravan:win,foundry:loss}}))
test('fallback is conditional on both paid failures, evidence repeats and a genuinely different strategy',()=>{
  const model=train(history,187)
  assert.equal(alternatives(model,q,loss,loss).learned,'caravan')
  assert.equal(alternatives(model,q,loss,win).learned,'guild')
  assert.equal(alternatives(model,q,win,loss).fixed,'guild')
  const two=train(history.slice(0,2),187)
  assert.equal(alternatives(two,q,loss,loss).learned,'guild')
  assert.equal(alternatives(model,{...q,active:'caravan'},loss,loss).fixed,'guild')
  assert.throws(()=>train(history,186))
})
