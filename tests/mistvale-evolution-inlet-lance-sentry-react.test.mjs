import assert from 'node:assert/strict'
import test from 'node:test'
import {empty,playing,order,train,arms,adaptive} from '../scripts/mistvale-evolution-inlet-lance-sentry-choice.mjs'
import {score} from '../scripts/mistvale-evolution-inlet-lance-sentry-react.mjs'
import {evidence} from '../scripts/mistvale-evolution-inlet-lance-sentry-loop.mjs'
import {rows} from '../scripts/mistvale-evolution-inlet-lance-sentry-alarm.mjs'
import {withClock} from '../scripts/mistvale-evolution-inlet-lance-sentry-clock.mjs'
import {summary} from '../scripts/mistvale-evolution-inlet-lance-sentry-transfer.mjs'

function history(){
  return [0,1].map(seat=>{
    const b={hash:'control',win:!seat,actions:60,rounds:15,losses:5,timeout:false}
    const view={f:{one:0,late:seat,back:.2}}
    const win={...b,hash:'rescue',win:true}
    const trials={anchor:{y:b},reserve:{y:seat?win:b},focus:{y:b},trap:{y:seat?win:b}}
    return {b,view,seat,trials,queue:arms.slice(),pick:'base'}
  })
}
test('Only a sealed pair teaches a change, and a game cannot inspect its terminal outcome',()=>{
  const state=empty(),pair=history(),f=pair[1].view.f
  assert.equal(playing(state,f),'base')
  assert.throws(()=>train(state,pair.slice(0,1)),/Unpaired/)
  for(let i=0;i<6;i++)train(state,pair)
  assert.equal(playing(state,f),'reserve')
  assert.equal(playing(state,{...f,win:false,winner:1,actions:1500,seed:17}),'reserve')
  assert.equal(playing(state,null),'base')
  assert.equal(order(state,f,pair[1].b,0)[0],'reserve')
  assert.deepEqual(new Set(order(state,f,pair[0].b,0)),new Set(arms))
})
test('Separate total generation work from one blind suggestion and deduplicate synonymous outcomes',()=>{
  const s={boards:0,distinct:0,work:0,changed:0,search:{hit:0,work:0,rescue:0,polish:0},
    play:Object.fromEntries(['base',...arms,'auto'].map(k=>[k,{wins:0,gain:0,lost:0,timeout:0}]))}
  score(s,history())
  assert.deepEqual([s.boards,s.changed,s.distinct,s.work,s.search.work,s.search.hit],[1,2,1,480,120,0])
  assert.equal(s.play.reserve.wins,2)
  assert.equal(s.play.auto.wins,1)
})
test('Opening dispatch and callbacks survive the adaptive wrapper',()=>{
  const events=[],signals=[]
  const build=(M,ctx,b,record)=>v=>{
    ctx.notify(v.round);record(v.round)
    return {next:()=>({kind:'end'})}
  }
  const start=adaptive(build,empty())(null,{notify:e=>events.push(e)},null,e=>signals.push(e))
  for(const r of [1,2,3,4]){
    assert.equal(start({round:r,config:{sides:3}}).next().kind,'end')
  }
  assert.deepEqual(events,[1,2,3,4])
  assert.deepEqual(events,signals)
})
test('A veto receipt is tied to the replaced action, seat, first offset and public view',()=>{
  const a={kind:'end'},data={trace:[[1,4,a]]},e={stage:'command/sentry-veto',round:4,offset:0,action:a,arm:'anchor'}
  const args=[data,[[],[e]],1,'anchor']
  assert.equal(evidence(...args,0,{off:0}).length,1)
  assert.throws(()=>evidence(...args,1,{off:0}))
  assert.throws(()=>evidence(...args,0,{off:1}))
  assert.throws(()=>evidence(data,[[],[e,e]],1,'anchor',0,{off:0}))
})
test('First attack by seat zero labels the previous round of seat one, never the post-attack board',()=>{
  const f=new Proxy({},{get:()=>0})
  const seats=[0,1].map(k=>({entry:[null,f,f,f],events:k?{}:{attack:{r:3}}}))
  const out=rows({cohort:'example',i:77,seats})
  assert.equal(out.length,5)
  assert.deepEqual(out.filter(t=>t.y).map(t=>[t.k,t.r]),[[1,2]])
  seats[0].events.attack={r:1}
  assert.equal(rows({cohort:'example',i:77,seats}).length,1)
})
test('Launch timing uses the next opponent turn and the public town limit',()=>{
  const at=(r,k,size=1,cap=1)=>withClock([],r,k,{size,townLimits:{actions:cap}},0,0,0)[2]
  assert.deepEqual([at(8,1),at(8,0),at(9,0),at(9,1,4),at(6,0,1,0)],[1,0,1,1,1])
})
test('Transfer report includes unchanged seats without charging a fictitious replay',()=>{
  const r=summary(history().map(({b,seat,trials})=>({b,seat,y:trials.reserve.y,link:seat?'hash':null,off:seat?30:null})))
  assert.deepEqual([r.maps,r.base,r.wins,r.saved,r.lost,r.games,r.changed],[1,1,2,1,0,1,1])
})
