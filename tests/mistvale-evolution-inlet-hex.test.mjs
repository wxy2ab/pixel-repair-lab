import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {quantize} from '../scripts/mistvale-evolution-inlet-hex-input.mjs'
import {prepare,opening,recruit,play,arms} from '../scripts/mistvale-evolution-inlet-hex-net.mjs'
import {models,root,order} from '../scripts/mistvale-evolution-inlet-hex-choice.mjs'
import {trial,add,pick,pauses,plans,players} from '../scripts/mistvale-evolution-inlet-hex-band.mjs'
const eq=assert.deepEqual
test('signed board codec preserves both factions and rejects NaN',()=>{
  eq([...quantize([0,1,-1,2,-2,.5])],[0,127,-127,127,-127,64])
  assert.throws(()=>quantize([NaN]))
})
test('one-hop convolution and three-hop summaries omit unknown cells and use signed unit groups',()=>{
  const values=new Int8Array(32*9)
  for(const id of [1,4,7])values[32*id]=127
  values[32*4+14]=values[32*4+15]=127
  values[32+14]=-127;values[32*7+10]=32
  const g=prepare({w:3,h:3,c:32,values,anchor:4})
  eq(g.known,[1,4,7])
  assert.ok(Math.abs(g.matrix[4*64+32]-2/6)<1e-6)
  assert.ok(g.matrix[4*64+32+14]<0)
  for(let j=0;j<6;j++)assert.ok(Math.abs(g.known.reduce((s,i)=>s+g.pool[6*i+j],0)-1)<1e-5)
  eq([g.pool[6*4+1],g.pool[6+3],g.pool[6*7+4]],[1,1,1])
})
test('first commitment cannot query the future and late action restrictions are hard constraints',()=>{
  const q={mode:'commit',margin:.08}
  eq(play(q,[.09,.03,.8,.2],()=>{throw Error('later view leaked')}),'caravan')
  eq(opening(q,[.07,.02,.99,.7]),'wait')
  eq(recruit(q,[.99,.8,.07,.09]),'line')
  eq(recruit(q,null),'base')
  eq(play({mode:'paired',margin:.08},[.09,.03,.8,.2],()=>[0,0,.2,.1]),'guild')
})
test('all frozen Python checkpoints agree with the portable evaluator',()=>{
  const {n,maxError}=models()
  eq(n,192);assert.ok(maxError<1e-5)
})
test('archived evaluation matches the admission ticket, model and seat split',()=>{
  const summary=get(root,'summary'),ticket=get(root,'ticket'),model=get(root,'hex'),test=get(root,'test')
  eq([summary.ticket,summary.test,ticket.cal],[digest(ticket),digest(test),digest(get(root,'cal'))])
  eq([model.choice,test.length,new Set(test.map(t=>t.i)).size],[ticket.selected.hex.live,432,144])
  const seen=new Set(get(root,'cal').map(r=>r.i))
  for(const t of test)assert.ok(!seen.has(t.i))
})
test('offline trials cap actual commands and stop at first strict improvement',()=>{
  const y=(hash,win,actions)=>({hash,win,actions,timeout:false,losses:1,rounds:10})
  const a={schedules:{},results:{base:y('b',false,100),line:y('l',false,90),guild:y('g',true,120)}}
  eq(trial(a,'line+guild'),{n:2,hit:1,capped:0,spent:200})
  eq(trial(a,'guild+line'),{n:1,hit:1,capped:1,spent:120})
  assert.throws(()=>trial(a,'guild+guild'))
  const head=new Array(13).fill(0)
  head[6]=5
  eq(order({mix:0},{start:head,draft:null})[0],'foundry')
})
test('two bad blocks restore the reference, retaining learned statistics',()=>{
  const x={rule:'leaders',n:2,limited:1,fog:'all'}
  const results=Object.fromEntries(arms.map(a=>[a,{hash:a,win:a==='line',timeout:false,actions:100}]))
  const routes=Object.fromEntries(players.map(a=>[a,a==='hex'?'line':'base']))
  const schedules={hex:['line','guild'],table:['foundry','caravan']}
  const stats={}
  for(let i=0;i<15;i++)add(stats,{x,results,routes,schedules})
  const bad={base:{win:2,timeout:0},player:{win:1,timeout:0},search:{capped:1},table:{capped:2}}
  const h=pauses([bad])
  eq(pick(stats,x,h).policy,'hex')
  eq(pick(stats,x,pauses([bad,bad])),{policy:'base',rescue:'table',polish:'table'})
  assert.ok(plans.includes(pick(stats,x,h).rescue))
})
