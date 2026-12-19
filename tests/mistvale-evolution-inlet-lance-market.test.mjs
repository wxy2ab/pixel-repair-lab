import test from 'node:test'
import assert from 'node:assert/strict'
import {arms,init,player,choose,rank,teach,finishMap,better,update}
  from '../scripts/mistvale-evolution-inlet-lance-market-learn.mjs'
import {schedule,retry,closeMap} from '../scripts/mistvale-evolution-inlet-lance-market-schedule.mjs'
import {warm} from '../scripts/mistvale-evolution-inlet-lance-market-warm.mjs'
import {commit} from '../scripts/mistvale-evolution-inlet-lance-market-schedule.mjs'
import {get,home,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {join} from 'node:path'
const eq=assert.deepEqual
const o={incumbent:'base',prior:'caravan',vector:Object.fromEntries(arms.map(k=>[k,[1,1]]))}
const loss={win:false,timeout:false,rounds:17,losses:10}
const win={win:true,timeout:false,rounds:12,losses:4}
const trial=(arm,y)=>({arm,y})

test('Repeated ridge updates agree with the weighted closed form',()=>{
  const head=init(1).play.line
  for(let i=0;i<20;i++)update(head,[1],1,.12)
  update(head,[1],-1,1)
  assert.ok(Math.abs(head.w[0]-(2.4-1)/(18+2.4+1))<1e-12)
  assert.ok(Math.abs(head.C[0][0]-1/(18+2.4+1))<1e-12)
})
test('A saved player is unchanged by new training, while live ranking learns from flips',()=>{
  const state=init(2),first=player(state)
  teach(state,o,'line',loss,win)
  eq(choose(first,o),'base')
  eq(choose(player(state),o),'line')
  eq(rank(state,o,false)[0].arm,'line')
  eq(state.rescue.line.count,1)
  eq(state.polish.line.count,0)
  for(let j=0;j<3;j++)teach(state,o,'line',win,loss)
  eq(choose(player(state),o),'base')
  eq(state.polish.line.count,3)
  eq(state.played,4)
  assert.throws(()=>teach(state,o,'base',loss,win))
})
test('Reworking a win needs an improvement without extra casualties or time',()=>{
  eq(better(loss,win),true)
  eq(better(loss,{...loss,timeout:true}),false)
  eq(better(win,win),false)
  eq(better(win,{...win,rounds:11,losses:5}),false)
  eq(better(win,{...win,rounds:11}),true)
  eq(better(win,{...win,losses:3}),true)
})
test('Search retries prioritize unsolved seats, never repeat or promote a hindsight win',()=>{
  const state=init(2),pick={o,proposed:'base'},p=schedule(state,pick,false)
  eq(p.trials,['caravan','guild'])
  const rows=[win,loss].map((b,seat)=>({seat,b,ranking:p.ranking,trials:p.trials.map(a=>trial(a,loss))}))
  eq(retry(state,rows).map(r=>r.seat),[1])
  for(let j=0;j<5;j++)finishMap(state,false)
  eq(state.epochs,1)
  eq(retry(state,rows).map(r=>[r.seat,r.arm]),[[1,'line'],[0,'line']])
  rows[1].trials.push(trial('line',win))
  const s=closeMap(state,[pick,pick],rows)
  eq([s.base,s.fixed,s.player,s.search,s.trials,s.recovered,s.improved],[1,0,1,2,5,0,1])
  eq([state.dry,state.played],[0,5])
})
test('The prior uses the same 360 sealed SEARCH maps and no direct-opponent labels',()=>{
  const {network,stamp,state,terrains}=warm()
  eq([stamp.labels,stamp.seats,terrains.size,state.played],[4320,1080,360,0])
  eq(digest(state),stamp.model)
  const archive=join(home,'..','inlet-shoal-board','4e7c974ffae47e748c4478b6d9d51aad067fc6ffeb157ade778b8ccb75992bb0')
  const t=get(join(home,'shoal-study','a392b82ffb297232c528fb5c5c9bfb9c08d8a5bf77d1a4eba58f6439336d73ff'),'test')
  const i=t.findIndex(a=>a.c.slots)
  const v={c:t[i].c,x:get(archive,'205')[i].x,incumbent:'base'}
  const clean=commit(network,state,[v])
  eq(commit(network,state,[{...v,seed:8199,win:true,results:t[i].results,mapId:42}]),clean)
  assert.throws(()=>commit(network,state,[{...v,x:{}}]))
  eq(digest(state),stamp.model)
  assert.ok(JSON.stringify(player(state)).length<4096)
})
