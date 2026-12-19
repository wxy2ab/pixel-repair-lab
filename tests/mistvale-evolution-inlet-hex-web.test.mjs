import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {launch} from '../scripts/mistvale-evolution-inlet-hex-web-policy.mjs'
import {pack,validate,readModel,sandbox,dir,modelHash} from '../scripts/mistvale-evolution-inlet-hex-web.mjs'
import {digest,get} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {limited} from '../scripts/mistvale-evolution-inlet-purse-web.mjs'
import {loadPage} from '../scripts/mistvale-evolution-inlet-hex-choice.mjs'
import {opening,play} from '../scripts/mistvale-evolution-inlet-hex-net.mjs'

// Deterministic logits force every possible branch of the real chooser.
function example(arm,missing){
  const net=i=>{
    const d=Array(13).fill(0)
    if(i>=0)d[i]=.2
    return [{U:[[0]],b:[0],W:[Array(13).fill(0)],d}]
  }
  const model={choice:{mode:'commit',margin:.08},start:net(['caravan','foundry'].indexOf(arm)),
    draft:net([null,null,'guild','line'].indexOf(arm))}
  const events=[],invest={round:1}
  function observe(M,v,first){
    events.push('view/'+v.round)
    if(v.round===5)assert.equal(first,invest)
    else assert.equal(first,undefined)
    return missing===v.round?null:{invest,x:[0]}
  }
  const driver=name=>v=>{events.push('run/'+name+'/'+v.round);return name}
  const main=launch({}, {},driver('base'),e=>events.push('choose/'+e.arm+'/'+e.round),
    name=>()=>driver(name),model,observe)
  return {run:round=>main({round}),events}
}
test('early investment occurs before any fallback act and skips the later observation',()=>{
  for(const arm of ['caravan','foundry']){
    const {run,events}=example(arm)
    assert.deepEqual([1,2,5].map(run),[arm,arm,arm])
    assert.deepEqual(events,['view/1','choose/'+arm+'/1',...[1,2,5].map(n=>'run/'+arm+'/'+n)])
  }
})
test('only wait can choose again, using the first economy at turn five before the base move',()=>{
  for(const arm of ['base','guild','line']){
    const {run,events}=example(arm)
    assert.deepEqual([1,4,5,6].map(run),['base','base',arm,arm])
    assert.deepEqual(events,['view/1','choose/wait/1','run/base/1','run/base/4','view/5','choose/'+arm+'/5',
      'run/'+arm+'/5','run/'+arm+'/6'])
  }
})
test('missing views, late attachment and skipped turns never look ahead or choose retroactively',()=>{
  for(const [missing,rounds,reads] of [[1,[1,5],[1]],[5,[1,5,6],[1,5]],[null,[5,6],[]],[null,[1,6],[1]]]){
    const {run,events}=example('guild',missing)
    assert.ok(rounds.map(run).every(a=>a==='base'))
    assert.deepEqual(events.filter(t=>t.startsWith('view/')),reads.map(n=>'view/'+n))
  }
})
test('reject extra training fields, scorer mode changes and malformed weights',()=>{
  const m=readModel()
  validate(m)
  assert.throws(()=>validate({...m,purse:{}}))
  assert.throws(()=>validate({...m,choice:{mode:'retain',margin:.08}}))
  m.start[0].U[0][0]=Infinity
  assert.throws(()=>validate(m))
})
test('frozen HTML retains the open group weights and matches SEARCH choices in an isolated VM',async()=>{
  const {folder,receipt,weights,original}=await pack(true)
  assert.equal(receipt.promotion,false)
  assert.equal(receipt.limited.modelHash,modelHash)
  for(const key of limited){
    assert.equal(weights.grid.groups[key],undefined)
    const open=key.replace('/limited/','/open/')
    assert.deepEqual(weights.grid.groups[open],original.grid.groups[open])
  }
  assert.equal(Object.keys(weights.grid.groups).length,6)
  assert.deepEqual(weights.player,original.player)
  assert.deepEqual(weights.selector,original.selector)
  const script=readFileSync(join(folder,'hex.js'),'utf8')
  const html=readFileSync(join(folder,receipt.file),'utf8')
  assert.ok(html.includes(script)&&html.includes('六边形棋盘策略试用版'))
  const api=sandbox(script),model=get(dir,'hex'),archived=get(dir,'test')
  assert.equal(digest(model),modelHash)
  for(const [j,t] of loadPage(205).slice(0,12).entries()){
    const b=archived[j],q=b.predictions[model.choice.name]
    assert.deepEqual([t.i,t.seat],[b.i,b.seat])
    const early=api.decide('invest',t.start)
    assert.equal(early,opening(model.choice,q.start,t.purse))
    const actual=early==='wait'?api.decide('enlist',t.draft):early
    assert.equal(actual,play(model.choice,q.start,()=>q.draft,t.purse))
  }
})
