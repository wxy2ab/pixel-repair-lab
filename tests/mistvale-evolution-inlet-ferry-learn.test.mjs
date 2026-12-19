import {test} from 'node:test'
import assert from 'node:assert/strict'
import {actions,gates} from '../scripts/mistvale-evolution-inlet-ferry-lineup.mjs'
import {assess,decide,examples,improve,player,predict,train} from '../scripts/mistvale-evolution-inlet-ferry-learn.mjs'
import {frontier} from '../scripts/mistvale-evolution-inlet-ferry-vault.mjs'
import {position} from '../scripts/mistvale-evolution-inlet-ferry-position.mjs'
import {policy,squad,programs} from '../scripts/mistvale-evolution-inlet-ferry-formation.mjs'
const eq=assert.deepEqual
const y=(win,rounds=15,losses=1,actions=100)=>({win,rounds,losses,actions,timeout:false})
const empty={gate:{player:'base',search:'fixed'},rows:[]}
const x={1:{city:0,stock:1},4:{city:0,stock:0},6:{city:0,stock:1}}
function example(i=1){
  const trials=Object.fromEntries(actions.map(({name})=>[name,{y:y(name==='castle7')}]))
  return {i,seat:0,x,b:y(false),offset:{1:8,4:30,6:45},trials}
}
test('twice the reference budget, variable cut points and a repeat improvement',()=>{
  const order=['release8','castle6','scout-4','column','arrow'],calls=[]
  const result=improve(y(false),{4:30,6:45},order,(k,offset,room)=>{
    calls.push([k,offset,room])
    if(k==='release8')return {paid:40,y:y(true,10,3,70)}
    if(k==='castle6')return {paid:25,y:y(true,9,2,70)}
    if(k==='scout-4')return {paid:50,y:y(true,8,4,80)}
    return {paid:room}
  })
  eq(calls,[['release8',30,170],['castle6',45,115],['scout-4',30,90],['column',0,40]])
  eq(result.best,['release8','castle6'])
  eq(result.spent,200)
  eq(result.log.at(-1).status,'cap')
  assert.throws(()=>improve(y(false),{},['column'],()=>({paid:100})),/cost/)
})
test('no result is required for an unstarted branch',()=>{
  const result=improve(y(false),{6:45},['arrow','castle6'],k=>{
    eq(k,'arrow')
    return {paid:160,y:y(false,19,8,160)}
  })
  eq(result.log[1],{name:'castle6',prefix:40,paid:0,status:'cap'})
})
test('the public policy cannot see the previous game outcome or a future state',()=>{
  const t=example(),p=predict(empty,x,t.b)
  const model={...empty,rows:Array(8).fill(examples(t,p))}
  const win=predict(model,x,y(true)),loss=predict(model,x,y(false))
  eq(win.picks,loss.picks)
  eq(win.picks.local,{1:'base',4:'base',6:'castle7'})
  eq(decide(model,{city:1,stock:1},6,'local'),'base')
  eq(decide(model,x[1],1,'timing'),'base')
  eq(win.orders.local[0],'castle7')
  const past=examples(t,win)
  eq(past.play.column,[0,-1])
  eq(past.play.castle7,[1,1])
  t.trials.arrow.y=y(true,3,0)
  eq(predict(model,x,t.b),loss)
})
test('the automatic policy falls back on stalls and refits after a gain',()=>{
  const t=example(),p=predict(empty,x,t.b)
  const h=Array.from({length:24},(_,i)=>({...assess({...t,i},p),training:examples(t,p)}))
  const cold=train(h,0)
  eq(cold.gate.player,'base')
  eq(cold.gate.stalled,true)
  eq(cold.rows.length,20)
  const improved=predict(cold,x,t.b)
  for(let i=0;i<8;i++)h.push({...assess({...t,i:i+24},improved),training:examples(t,improved)})
  const next=train(h,0)
  eq(next.gate.stalled,false)
  eq(predict(next,x,t.b).routes.auto,'castle7')
  eq(train(h,1).rows.length,0)
})
test('a win trades speed for losses only on a separate frontier',()=>{
  const rows=[[7,1],[7,1],[9,1],[8,0],[7,4],[15,0]].map(([r,l])=>({y:{...y(true,r,l),hash:[r,l].join('-')}}))
  rows.push({y:{...y(false,3,0),hash:'lost'}})
  const f=frontier(rows)
  eq([f.total,f.unique,f.wins],[7,6,5])
  eq(f.keep.map(t=>t.y.hash),['8-0','7-1'])
})
test('screens reserve the front and bows or fast units lead on demand',()=>{
  const chief={id:1,hp:20,x:0},guard={id:2,hp:38,x:1},archer={id:3,hp:22,x:2},fast={id:4,hp:16,x:4}
  const M={formation:u=>u===guard?'armor':'bow',distance:(u,p)=>Math.abs(u.x-p.x)}
  const own=[chief,guard,archer,fast],goal={x:16}
  const range=new Map(own.map(u=>[u,{mp:u===fast?9:4,reach:u===archer?4:1}]))
  eq(squad(M,{chief,own,range},goal,programs.gather,false),[archer,fast])
  eq(squad(M,{chief,own,range},goal,programs.wing,false),[fast,archer])
  assert.throws(()=>policy({arm:'castle',start:1}))
  eq(position({v4Visible:v=>v},{units:[]}),null)
  const fall=v=>v
  eq(player(empty)({},null,fall)({round:1}),{round:1})
  eq(gates,[1,4,6])
})
