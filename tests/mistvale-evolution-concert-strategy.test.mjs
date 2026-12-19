import assert from 'node:assert/strict'
import test from 'node:test'
import {propose,allocate} from '../scripts/mistvale-evolution-concert-plan.mjs'
import {exposure} from '../scripts/mistvale-evolution-concert-shelter.mjs'
import {fit} from '../scripts/mistvale-evolution-concert-watch.mjs'
import {previewWard} from '../scripts/mistvale-evolution-concert-ward.mjs'
import {windows,describe} from '../scripts/mistvale-evolution-concert-alarm.mjs'
import {choose,context,sample,search} from '../scripts/mistvale-evolution-concert-rank.mjs'

test('a reserved command does not spend real points before recruitment',()=>{
  const M={command(s,a){
    if(s.commands[0].used)return false
    s.commands[0].points-=2
    s.commands[0].used=true
    for(const u of s.units)u.order=a.order
    return true
  }}
  const v={commands:[{points:3,used:false}],units:[{id:1}]},ward={kind:'order',order:'ward',id:1}
  const predicted=previewWard(M,v,ward)
  assert.equal(predicted.commands[0].points,1)
  assert.equal(v.commands[0].points,3)
  assert.equal(v.units[0].order,undefined)
  v.units.push({id:2})
  assert.deepEqual(previewWard(M,v,ward).units.map(u=>u.order),['ward','ward'])
  assert.throws(()=>previewWard(M,predicted,ward),/reserved ward/)
})

test('do not steal a ward, a march, healing, an attack, or a spent command',()=>{
  for(const order of ['ward','march','heal'])assert.equal(propose({},null,{kind:'order',order}),null)
  assert.equal(propose({},null,{kind:'attack'}),null)
  const P={v4Visible:x=>x,commandTypes:{charge:{cost:3}}}
  for(const bank of [{points:2},{points:4,used:true}]){
    assert.equal(propose(P,{commands:[bank]},{kind:'order',order:'charge'}),null)
  }
})
const shot=(id,target,cell)=>({id,cell,target,hp:12,leader:false,loss:0,kill:1,
  dealt:12,plain:7,value:15,unbuffed:{kill:0,dealt:6,loss:0}})
test('one actor per firing cell and one cell per actor',()=>{
  const list=[shot(1,5,'a'),shot(2,6,'a'),shot(2,6,'b'),shot(2,7,'c')]
  const q=allocate(list,[1,2])
  assert.equal(q.picks.length,2)
  assert.equal(q.score,30)
  assert.equal(allocate(list.slice(0,2),[1,2]).picks.length,1)
})
test('do not price an already killed target twice, or assume all units were recipients',()=>{
  const rows=[shot(1,5,'a'),shot(2,5,'b')]
  assert.equal(allocate(rows,[1,2]).picks.length,1)
  assert.equal(allocate(rows,[1,2]).score,15)
  assert.equal(allocate(rows,[]).score,14)
  assert.equal(allocate(rows,[]).picks.length,0)
})
test('competing threats from the same origin and different factions carry less weight',()=>{
  const first={side:1,x:0,y:1,damage:15,kill:.18}
  const full=exposure([first,{...first,x:1}],40)
  const mixed=exposure([first,{...first,side:2}],40)
  assert.ok(mixed.damage>15&&mixed.damage<full.damage)
  assert.equal(mixed.sides,2)
  assert.equal(mixed.fatal,.18)
})
const end={kind:'end'}
const charge={kind:'use',item:'elixir',id:3}
const hit={kind:'attack',id:3,target:7}
test('only same-seat same-turn refills of the actual attacker count for wind dew',()=>{
  const r=windows([[0,1,end],[1,1,charge],[2,1,charge],[2,1,hit],[0,2,end],
    [1,2,charge],[1,2,{...charge,id:5}],[1,2,hit],[1,2,charge],[1,2,hit],[0,3,end],[1,3,hit]],0,7)
  assert.deepEqual(r.map(w=>w.attacks.map(t=>t.dew)),[[1],[1,2],[0]])
  assert.equal(describe(r[1]).group,false)
  assert.equal(describe(r[1]).burst,true)
})
test('count the entire at-risk group and separate town rules, including intervals without attacks',()=>{
  const calm={round:4,attacks:[]},alarm={round:5,attacks:[{id:6,wind:2}]}
  const rows=Array.from({length:18},(_,i)=>({town:0,windows:[calm,i<6?alarm:{...calm,round:5}]}))
  const model=fit([...rows,{town:1,windows:[alarm]}])
  assert.equal(model.counts[0][5].n,18)
  assert.equal(model.counts[0][5].burst,6)
  assert.deepEqual(model.start,{0:5})
})
const base={win:false,actions:321,rounds:9,losses:2,hash:'a'}
const input={players:3,results:{base},scene:{town:'one'},available:{team:true,solo:true}}
test('the ranker only receives the incumbent, never the current retry outcomes',()=>{
  const x=context({...input,results:{base,get team(){throw Error('leak')}}})
  const memory=[sample({...input,results:{base,team:{...base,hash:'b'},solo:{...base,hash:'b'}}},['team','solo'])]
  assert.equal(memory[0].trials.team.path,memory[0].trials.solo.path)
  assert.equal(JSON.stringify(memory).includes('hash'),false)
  assert.equal(choose(memory,x,['team','solo'],500,'team').first,'solo')
  assert.equal(choose(memory,x,['solo'],0),null)
})
test('do not admit a partial result or a second attempt after an improvement',()=>{
  const x=context(input)
  const policy=(cap,prior)=>({first:prior?'team':'solo'})
  assert.deepEqual(search(x,policy,()=>null,400),{best:'base',partial:'solo',spent:400,used:[]})
  const win=search(x,policy,()=>({...base,win:true}),400)
  assert.deepEqual(win,{best:'solo',partial:null,spent:321,used:['solo']})
  assert.throws(()=>search(x,policy,()=>base,400),/Unpaid/)
  assert.throws(()=>search(x,()=>({first:'team'}),()=>base,900),/Invalid retry/)
})
test('an incumbent win can only be improved without sacrificing losses or rounds',()=>{
  const x={...context(input),base:{...base,win:true}}
  const decision=search(x,(_,prior)=>({first:prior?'team':'solo'}),a=>
    ({...x.base,rounds:7,losses:a==='team'?2:3}),900)
  assert.equal(decision.best,'team')
  assert.equal(decision.spent,642)
})
