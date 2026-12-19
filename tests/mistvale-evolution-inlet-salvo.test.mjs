import test from 'node:test'
import assert from 'node:assert/strict'
import {battery,salvo} from '../scripts/mistvale-evolution-inlet-salvo-policy.mjs'

function scene(){
  const s={fog:true,commands:[{points:3,used:false}],round:14,units:[
    {id:1,hp:30,side:0,x:1,type:'line',acted:true},
    {id:2,hp:25,side:0,x:0,type:'bow'},
    {id:3,hp:23,side:0,x:2,type:'bow'},
    {id:4,hp:24,side:1,x:3,type:'rider'},
    {id:5,hp:24,side:2,x:3,type:'leader',hidden:true}]}
  const M={
    moves(){},routes(){},v4Visible:v=>v,townLimits:()=>({actions:1}),
    stats:()=>({reach:3,mp:3,hp:30,attacks:[{reach:3}]}),
    preview:(v,id,target)=>{assert.notEqual(target,5);return {dealt:10}},
    forecast:(v,u)=>({dealt:u.order==='charge'?14:10}),
    exchangeOdds:(u,t,p)=>({loss:0,kill:0,taken:0,...p}),
    distance:(a,b)=>Math.abs(a.x-b.x),explored:(v,u)=>!u.hidden,
    recipients:(v,id)=>v.units.filter(u=>!u.side&&Math.abs(u.x-v.units.find(t=>t.id===id).x)<=1),
    commandTypes:{charge:{cost:3}}
  }
  return {s,M}
}
test('a shield can relay charge to two shooters without exposing hidden units',()=>{
  const {s,M}=scene(),copy=structuredClone(s)
  const [a]=battery(M,s)
  assert.deepEqual([a.anchor,a.extra,a.target],[1,8,4])
  assert.deepEqual(s,copy)
  s.commands[0].points=2
  assert.equal(battery(M,s)[0].anchor,null)
  s.commands[0].points=3
  M.forecast=()=>({dealt:10})
  assert.equal(battery(M,s)[0].anchor,null)
})
test('recalculate shots after a casualty, then return all remaining actions',()=>{
  const {s,M}=scene(),notes=[]
  const drive=salvo(M,{notify:a=>notes.push(a)},()=>({next:()=>({kind:'end'})}),()=>{},'focus')
  assert.equal(drive({...s,round:13}).next().kind,'end')
  const turn=drive(s)
  assert.deepEqual(turn.next(s),{kind:'order',id:1,order:'charge'})
  s.commands[0].used=true
  assert.deepEqual(turn.next(s),{kind:'attack',id:2,target:4,attack:0})
  s.units[3].hp=0
  assert.equal(turn.next(s).kind,'end')
  assert.equal(notes.length,2)
})
test('no boost for a lone shooter, high retaliation, or exposed leader',()=>{
  const {s,M}=scene()
  s.units.push({id:7,side:0,hp:14,x:2,type:'leader'})
  assert.equal(battery(M,s)[0].anchor,null)
  s.units[1].acted=true
  assert.deepEqual(battery(M,s),[])
  s.units[1].acted=false
  M.exchangeOdds=()=>({loss:.5,kill:1,dealt:24,taken:20})
  assert.deepEqual(battery(M,s),[])
})
