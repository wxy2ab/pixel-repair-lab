import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {home,get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {verified} from '../scripts/mistvale-evolution-cairn-arena.mjs'
import {build,describe,root,summarize} from '../scripts/mistvale-evolution-inlet-ground-index.mjs'
import {bounds,revisions} from '../scripts/mistvale-evolution-inlet-ground-index-source.mjs'
import {features} from '../scripts/mistvale-evolution-inlet-ground-index-view.mjs'

const key='37535d52c8d4067b44ff6db8cad3894c48ee8a5e483fb68bb1cb98e669e74074',dir=join(root,key)
const records=get(dir,'records'),summary=get(dir,'summary'),signals=get(dir,'signals')
const byId=new Map(signals.map(t=>[t.id,t]))
const eq=assert.deepEqual

test('a partial pair is never scored as a completed transfer, and rescue seals cannot lead',()=>{
  bounds({maps:5,closed:2,rescue:2})
  bounds({maps:6,closed:2,rescue:2})
  for(const cut of [{maps:4,closed:3,rescue:2},{maps:7,closed:2,rescue:2},{maps:4,closed:2,rescue:3},
    {maps:26,closed:13,rescue:3},{maps:5,closed:2,rescue:2,rescueFinal:true}]){
    assert.throws(()=>bounds(cut))
  }
  eq(summarize(records.slice(0,6),2).flips,[])
  eq(summarize(records.slice(0,6),3).flips,[{pair:3,strategy:'line'}])
  assert.throws(()=>build('../unsafe'))
})
test('retiming counts as another execution of the same priority, starting on the reserve turn',()=>{
  const a=describe({stream:'ground-rescue',q:{family:'rush',kind:'rider',at:6}})
  const b=describe({stream:'ground-retime',q:{kind:'rider',at:5,save:1}})
  eq([a.strategy,b.strategy,a.start,b.start],['rush-rider','rush-rider',5,4])
  assert.notEqual(a.variant,b.variant)
  const t=describe({stream:'ground-counter',q:{kind:'rider',at:5,parent:'hold-0'}})
  eq([t.strategy,t.start],['counter-rider',5])
})
test('a hidden enemy, opponent gold, random state and outcome never enter the public extractor',()=>{
  const trap=()=>assert.fail('private input')
  const M={v4Visible:v=>v,townLimits:()=>({}),explored:(s,u)=>!u.hidden,stats:u=>u.stats,
    formation:u=>u.role,income:()=>5,evasion:()=>21,distance:(a,b)=>Math.abs(a.x-b.x)}
  const chief={type:'leader',hp:50,stats:{hp:50},x:1,side:0}
  const enemy={type:'leader',hp:10,stats:{hp:30,reach:1,mp:3},side:1,x:4}
  const v={phase:'playing',round:3,fog:true,units:[chief,enemy],gold:[7],get rng(){trap()},
    get config(){trap()},get winner(){trap()},get trace(){trap()}}
  Object.defineProperty(v.gold,1,{get:trap})
  const x=features(M,v)
  eq([x.foes,x.direct,x.nearest,x.cash],[1,1,3,7])
  eq(features(M,{...Object.fromEntries(['phase','round','fog','gold'].map(k=>[k,v[k]])),
    units:[chief,enemy,{...enemy,x:2,hidden:true,get stats(){trap()}}]}),x)
})
test('fixed snapshot verifies every receipt and prefix even after newer maps close',()=>{
  eq(build(key),summary)
  eq(get(dir,'plan').proof.revisions.play,'0e1a588b0e44bec1a9ff4b720d9f057d40ac1a2e5fa43d2c0e794a2e7996a297')
  eq(records.slice(0,4).map(t=>t.traces.length),[13,13,30,3])
  eq(summary.totals,{designated:12,attempts:126,unique:109,wins:16,timeouts:1,
    frontier:8,original:2,rescued:6,improved:1})
  for(const r of records){
    const {seat,map,attempts,traces}=r
    eq(seat,map.seat)
    eq(new Set(attempts.map(t=>t.hash)).size,traces.length)
    eq(attempts.filter(t=>t.weight).length,traces.length)
    for(const a of attempts){
      const rev=revisions[a.stream.slice(7)]
      assert.ok(a.replay.file.startsWith(a.stream+'/'+rev+'/'))
      eq(a.replay.actor,a.arm==='base'?null:seat)
      eq(a.frames.opening,attempts[0].frames.opening)
      if(a.diff){
        eq(byId.get(a.frames.fork).offset,a.diff.offset)
        assert.ok(byId.get(a.frames.entry).offset<=a.diff.offset)
      }else eq(a.frames.fork,null)
      if(a.frames.entry)assert.ok(byId.get(a.frames.entry).x.round>=a.start)
    }
  }
})
test('a rescue and a strict improvement stay distinct, silent branches retain metadata',()=>{
  const [,r,miss,win]=records
  eq(r.rescued,true)
  eq(summary.seats[1].winningArms,['rider-0'])
  eq([win.original,win.improved,win.rescued],[true,true,false])
  eq(miss.coverage.guild,{attempts:2,variants:2,trajectories:1,changed:0,reached:0,notified:0})
  eq(miss.coverage.hold.changed,8)
  eq(miss.coverage.hold.notified,6)
  eq(summary.seats[6].single,['rush-bow','rush-rider'])
  eq(summary.seats[8].unchanged,['rush-rider'])
  const t=miss.attempts.find(t=>t.arm==='counter-0'),parent=miss.attempts.find(p=>p.link===t.control)
  eq(parent.arm,t.q.parent)
  const point=byId.get(t.frames.fork)
  for(const a of [parent,t]){
    const {file,key,actor}=a.replay
    const base=join(home,file,'../..')
    const {link,one}=verified(base,key,miss.map,actor,a.arm)
    eq(link,a.link)
    eq(digest(one.data.trace.slice(0,point.offset)),point.prefix)
    eq(one.data.trace[point.offset],a===t?t.diff.now:t.diff.was)
  }
})
