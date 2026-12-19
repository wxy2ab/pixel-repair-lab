import test from 'node:test'
import assert from 'node:assert/strict'
import {render,validate,project} from '../scripts/mistvale-evolution-ledger-port-bundle.mjs'
import {reference,isolated} from '../scripts/mistvale-evolution-ledger-port-check.mjs'
import {hold} from '../scripts/mistvale-evolution-ledger-play.mjs'
function head(k){
 const w=Array(41).fill(0)
 w[0]=k
 return {w,minimum:.1}
}
const player={draft:head(.1),save:head(.12),supply:head(.14)}
function proposal(){
 const unit={hp:30,reach:3,heal:0,mp:6,damage:24,fly:false}
 return {board:{round:7,players:4,cap:0,fog:false,army:6,heroes:0,ranged:1,guards:0,
  healers:0,ready:4,enemies:5,fronts:2,danger:1,near:5,hp:.8,evade:14,gold:25,
  stocks:{crystal:5,gem:1},points:2,mobility:1,potion:0,remaining:0},
  original:{action:{kind:'recruit',type:'x',x:14,y:6},cost:{gold:20},unit},
  choices:{draft:{action:{kind:'hireHero',hero:3},cost:{gold:13},unit:{...unit,mp:4}},
    save:{cost:{gold:0}},supply:{action:{kind:'economy',op:'craft',type:'tailwind'},cost:{crystal:3}}}}
}
test('reject invalid, incomplete or training-only model dimensions',()=>{
 assert.equal(validate(player),player)
 assert.throws(()=>validate({...player,history:[]}))
 assert.throws(()=>validate({...player,draft:{...player.draft,n:2}}))
 assert.throws(()=>validate({...player,draft:{...player.draft,w:Array(40).fill(0)}}))
 assert.throws(()=>validate({...player,save:head(NaN)}))
})
test('strict input projection leaves score invariant and drops unrelated state',()=>{
 const p=proposal(),q=project(p)
 p.winner=0;p.choices.draft.label='win';p.board.terrain='example';p.board.stocks.history=[]
 assert.deepEqual(project(p),q)
 assert.equal(project(p).original.action.x,undefined)
 assert.deepEqual(reference(player,q),reference(player,p))
 p.board.gold=NaN
 assert.throws(()=>project(p))
})
test('browser score uses quoted choices only and requires strictly higher gain',()=>{
 const api=isolated(render(player)),p=proposal()
 assert.deepEqual(structuredClone(api.inspect(p)),reference(player,p))
 assert.equal(api.select(p),'supply')
 delete p.choices.supply
 assert.equal(api.select(p),'save')
 delete p.choices.save
 assert.equal(api.select(p),'base')
 assert.equal(api.select(null),'base')
})
test('hold is local to the planning copy and does not debit other players',()=>{
 const api=isolated(render(player)),v={gold:[20,13],eco:{stocks:[{crystal:4,wood:1},{wood:3}]}}
 const snapshot=structuredClone(v),cost={gold:10,crystal:5,wood:1}
 const got=structuredClone(api.hold(v,cost))
 assert.deepEqual(got,hold(v,cost))
 assert.deepEqual(got,{gold:[10,13],eco:{stocks:[{crystal:0,wood:0},{wood:3}]}})
 assert.deepEqual(v,snapshot)
})
