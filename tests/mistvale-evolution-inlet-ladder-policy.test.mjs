import assert from 'node:assert/strict'
import test from 'node:test'
import {inspect,follow,order} from '../scripts/mistvale-evolution-inlet-ladder-volley.mjs'
import {team,vector,replace,pick} from '../scripts/mistvale-evolution-inlet-ladder-policy.mjs'
import {first,fit,target,extra,sample} from '../scripts/mistvale-evolution-inlet-ladder-learn.mjs'
import {report,next} from '../scripts/mistvale-evolution-inlet-ladder-loop.mjs'
import {verifyTeam} from '../scripts/mistvale-evolution-inlet-ladder-play.mjs'
const eq=assert.deepEqual
const c={sides:3,mode:'city',victory:'leaders',fog:'partial'}
const a={kind:'attack',id:1,target:3,attack:0},end={kind:'end'}
function board(round=22){
  return {round,phase:'playing',side:0,config:c,units:[
    {id:1,type:'foot',hp:16,x:1,y:0,side:0},
    {id:2,type:'bow',hp:18,x:0,y:0,side:0},
    {id:3,type:'foot',hp:14,x:2,y:0,side:1}]}
}
const M={mapOf:()=>({w:3,h:1,tiles:['...']}),v4Visible:s=>s,sight:()=>true,distance:(a,b)=>Math.abs(a.x-b.x),
  stats:u=>({reach:u.id===2?2:1,attacks:[{reach:u.id===2?2:1}]}),
  preview:(s,id,t,idx)=>idx===0?{distance:id===1?1:2,defender:id===1}:null,
  formation:u=>u.id===1?'line':'bow',exchangeOdds:(u,t)=>{
    const raw=u.id===1?5:13
    return {dealt:Math.min(t.hp,raw),taken:u.id===1&&t.hp>raw?7:0,kill:+(raw>=t.hp),loss:0,revive:0}
  }}
const model={threshold:0,team:null}
const e=inspect(M,board(),a)
test('two legal allies: shoot first to avoid a melee counter at the same target',()=>{
  eq(replace(e),{...a,id:2})
  eq([e.options[0].swing,e.options[0].saved,e.options[0].ranged],[7,7,1])
  eq(vector(c,e,'focus').length,32)
  eq(pick(c,e,model),'handoff')
  const state=board()
  state.units[1].acted=true
  eq(inspect(M,state,a),null)
})
test('no attacks through unknown sight, by a dead unit or through uncertain revival',()=>{
  eq(inspect({...M,sight:()=>false},board(),a),null)
  const s=board()
  s.units[2].gear='phoenix'
  eq(inspect(M,s,a),null)
  s.units[0].hp=0
  eq(follow(M,s,a),null)
  eq(follow({...M,exchangeOdds:()=>({loss:.4,revive:0})},board(),a),null)
  const empty=board()
  empty.units.pop()
  eq(follow(M,empty,a),null)
})
test('a certain first kill never evaluates a fictitious second exchange',()=>{
  const x=order({exchangeOdds(){assert.fail('No target left')}},board().units[2],
    {risk:{kill:1,dealt:14},unitCost:0},{u:board().units[0]})
  eq([x.killed,x.damage,x.cost],[1,14,0])
})
const parent=(_M,ctx)=>()=>({next(){ctx.notify({stage:'original',action:a});return a}})
const base=()=>({next:()=>end})
test('focus requotes one real follow-up after the resolved first hit, then replans',()=>{
  const log=[],start=team(parent,model,{k:'focus',ordinal:0})(M,{notify:e=>log.push(e)},base)
  const s=board(),turn=start(s)
  eq(turn.next(),replace(e))
  s.units[1].acted=true;s.units[2].hp=1
  eq(turn.next(s),a)
  eq(turn.next(s),end)
  eq(log.map(x=>x.stage),['ladder','ladder-focus'])
  eq(start(board(23)).next(),a)
})
test('a killed enemy cancels focus and the handoff always delegates its next move',()=>{
  for(const k of ['focus','handoff']){
    const s=board(),log=[],start=team(parent,model,{k,ordinal:0})(M,{notify:q=>log.push(q)},base)
    const turn=start(s)
    eq(turn.next(),replace(e))
    if(k==='focus')s.units.pop()
    eq(turn.next(s),end)
    eq(log.map(q=>q.stage),['ladder'])
  }
})
test('public trigger cannot look at the next turn or overwrite an accepted primary edit',()=>{
  const parent=(_M,ctx)=>s=>({next(){if(s.round===9)ctx.notify({stage:'watchtower',action:a});return a}})
  const begin=team(parent,model)(M,{notify(){}},base)
  eq(begin(board(8)).next(),a)
  eq(begin(board(9)).next(),a)
  eq(begin(board(10)).next(),replace(e))
  const pass=team(parent,{...model,threshold:1})(M,{notify(){}},base)
  eq(pass(board(22)).next(),a)
  eq(pass(board(23)).next(),a)
})
test('full-game probes and outcome-directed proposals cannot update the live head',()=>{
  const q={v:[1,0,1],w:1,preference:1,delta:1,route:'paired'}
  const forbidden=['probe','rescue','refine','explore'].map(route=>({...q,delta:-1,route}))
  eq(first([q,...forbidden]),first([q]))
  eq(first(forbidden).live,null)
  eq(target({delta:0,preference:-1}),-.12)
  eq(target({delta:1,preference:1}),1)
})
const y={win:true,rounds:20,losses:8,actions:120,hash:'win'}
test('later search examples cannot train the first opportunity even on a plateau',()=>{
  const e1=sample(c,e,'handoff',0,y,{...y,losses:9})
  const e2=sample(c,e,'focus',1,y,{...y,rounds:18})
  eq([e1.preference,e2.preference],[-1,1])
  const q=fit([],[e1,e2],{dry:3,bad:2})
  eq(q.team,fit([],[e1],{dry:0,bad:0}).team)
  eq(q.threshold,.15)
  eq(extra(c,[e,e],q,true).ordinal,1)
  eq(extra(c,[e],q,true),null)
})
test('fixed and learned search receive the same cap and keep the better reference',()=>{
  const trials=[{k:'handoff',ordinal:0,afterFirst:true,y:{...y,rounds:17,actions:241}},
    {k:'focus',ordinal:0,followed:true,y:{...y,rounds:18,actions:230}}]
  const row={events:[e],b:{...y,win:false},previous:y,live:null,rank:'focus',trials}
  const r=report([row])
  eq([r.live,r.again,r.strict,r.rescue,r.fixed,r.ranked,r.limit],[1,1,1,1,0,1,240])
  eq(next({dry:3,bad:0},[row]).dry,0)
})
test('counterfactual receipt requires the same prefix, a different ally and exact target',()=>{
  const original={trace:[[1,21,end],[0,22,a]],combat:3,terrain:'test'}
  const other=replace(e),q={...e,offset:1}
  const one={data:{...original,trace:[original.trace[0],[0,22,other]],repairs:[]},
    orders:[[{stage:'command/ladder',mode:'handoff',round:22,event:e,offset:1,ordinal:0,action:other}]]}
  eq(verifyTeam(original,one,0,q,'handoff',0),false)
  one.data.trace[0]=[1,21,a]
  assert.throws(()=>verifyTeam(original,one,0,q,'handoff',0))
})
test('a signed zero in a forecast survives JSON but a changed forecast is rejected',()=>{
  const original={trace:[[0,22,a]],combat:3,terrain:'test'}
  const other=replace(e),q={...e,options:[{...e.options[0],damage:-0}]}
  const receipt={stage:'command/ladder',mode:'handoff',round:22,event:q,offset:0,ordinal:0,action:other}
  const one={data:{...original,trace:[[0,22,other]],repairs:[]},orders:[[JSON.parse(JSON.stringify(receipt))]]}
  const verify=()=>verifyTeam(original,one,0,{...q,offset:0},'handoff',0)
  eq(verify(),false)
  q.options[0].damage=.00001
  assert.throws(verify)
})
