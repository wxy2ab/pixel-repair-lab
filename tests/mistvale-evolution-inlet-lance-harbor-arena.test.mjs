import test from 'node:test'
import assert from 'node:assert/strict'
import {validateBranch,final} from '../scripts/mistvale-evolution-inlet-lance-harbor-arena.mjs'
const data=(round,a)=>({terrain:'t',combat:6,trace:[[0,1,{kind:'end'}],[1,round,{kind:a}]],hash:a,result:{}})
test('unchanged policies must reproduce the whole game including opponents',()=>{
  const c={data:data(5,'end'),openings:['base','base']}
  const proof=validateBranch(c,structuredClone(c),1,{})
  assert.deepEqual(proof,{first:null,offered:0,switched:0})
  assert.throws(()=>validateBranch(c,{data:data(5,'move')},1,{}),/perturbed/)
  assert.throws(()=>validateBranch(c,{data:data(5,'move')},0,{}))
  assert.throws(()=>validateBranch(c,{data:data(5,'move'),harbor:{c:{slots:1},round:5,arm:'guild',incumbent:'base'}},1,{}))
})
test('no partial scores, no dropping draws or counting the control once per game',()=>{
  const maps=Array.from({length:360},(_,j)=>({i:j,players:j%3+2,seats:Array.from({length:j%3+2},(_,k)=>k)}))
  const rows=maps.map(({i,seats})=>({rows:seats.map(seat=>{
    const base={win:seat===0,timeout:false}
    return {i,seat,players:seats.length,first:seat===1?50:null,offered:1,switched:+(seat===1),
      links:{shoal:'b'+i,candidate:i+'/'+seat},routes:{candidate:'candidate',shoal:'shoal'},
      results:{shoal:base,candidate:seat===1?{win:false,timeout:true}:base}}
  })}))
  const plan={targets:[.7,.5,.4]}
  assert.throws(()=>final(maps,rows.slice(0,-1),plan))
  const r=final(maps,rows,plan)
  assert.deepEqual([r.games,r.all.n,r.all.a,r.all.b,r.all.aTimeout,r.goals,r.promoted],[1440,1080,360,360,360,false,false])
  assert.deepEqual(r.players.map(p=>[p.n,p.maps,p.switched]),[[240,120,120],[360,120,120],[480,120,120]])
  rows[0].rows[1].links.candidate=rows[0].rows[0].links.candidate
  assert.throws(()=>final(maps,rows,plan))
})
