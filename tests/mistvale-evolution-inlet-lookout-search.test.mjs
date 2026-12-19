import assert from 'node:assert/strict'
import test from 'node:test'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {native} from '../scripts/mistvale-evolution-toll-eval-control.mjs'
import {protectedView} from '../scripts/mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {observe,trajectory} from '../scripts/mistvale-evolution-inlet-lookout-state.mjs'
import {predict} from '../scripts/mistvale-evolution-inlet-lookout-value.mjs'
import {search,online,recorded} from '../scripts/mistvale-evolution-inlet-lookout-search.mjs'
import {reserve} from '../scripts/mistvale-evolution-inlet-lookout-reserve.mjs'
import {fit} from '../scripts/mistvale-evolution-inlet-lookout-learn.mjs'

const eq=assert.deepEqual
test('public value ignores enemy reserves, hidden units and the seed, and tracks only prior gates',()=>{
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  const g=open({seed:1381,race:0,races:[0,1,2],sides:3,fog:'all',size:3,richness:2,victory:'eliminate',mode:'city'})
  try{
    const v=g.view()
    const sample=()=>mask.wrap(s=>({next:()=>observe(M,s)}))(v).next(v)
    const a=sample()
    eq(a.foe_units,0)
    v.config.seed=0
    v.gold[1]+=500
    for(const u of v.units)if(u.side&&!M.explored(v,u))u.hp=1
    eq(sample(),a)
    const one=trajectory(),two=trajectory()
    const p=one({...a,round:4})
    eq(Object.keys(p).length,301)
    const second={...a,round:7,cash:a.cash+30}
    eq(one(second).change_cash,30)
    eq(two(second).change_cash,0)
    assert.throws(()=>one(second))
  }finally{g.dispose();mask.close();undo()}
})
const model={keys:['risk'],forest:{nx:1,bias:[.03],trees:[{splits:[[0,0]],values:[0,.88]}]}}
const base={win:false,actions:10,rounds:22,losses:4}
const spec={base,mode:'board',model,c:{n:2},order:[{k:'a',cost:1,p:.45},{k:'b',cost:1,p:.39}]}
function* tape(arm,calls){
  const count=arm==='a'?12:6
  try{
    for(let j=1;j<=count;j++){
      calls.push(arm)
      const point=j===4?{spent:j,round:13,x:{risk:arm==='a'?0:1}}:null
      const y=j===count?{win:true,actions:j,rounds:arm==='a'?18:20,losses:1}:null
      yield {point,y}
    }
  }finally{calls.push('closed:'+arm)}
}
test('stream and recorded continuation agree, one suspension, resume the same branch, improve twice',()=>{
  const calls=[],paths={}
  for(const k of ['a','b']){
    const rows=[...tape(k,[])]
    paths[k]=()=>recorded(rows.filter(t=>t.point).map(({point})=>({...point,x:[point.x.risk]})),rows.at(-1).y,['risk'])
  }
  const actual=reserve(spec,k=>online(tape(k,calls)))
  eq(actual,reserve(spec,k=>paths[k]()))
  eq([actual.spent,actual.swapped,actual.best],[18,true,['b','a']])
  eq(calls.filter(k=>k.length===1).join(''),'aaaabbbbbbaaaaaaaa')
  eq(calls.filter(k=>k.startsWith('closed:')).sort(),['closed:a','closed:b'])
  assert.throws(()=>predict(model,{}))
  const no=reserve({...spec,base:{...base,actions:6}},k=>paths[k]())
  eq([no.swapped,no.spent],[true,12])
  const tight=reserve({...spec,base:{...base,actions:3}},k=>paths[k]())
  eq([tight.swapped,tight.spent,tight.best],[false,6,[]])
})
test('never advance after budget exhaustion and do not inspect unpaid labels',()=>{
  const calls=[]
  const request={...spec,base:{...base,actions:4}}
  const first=search(request,k=>online(tape(k,calls)))
  eq(first.spent,8)
  eq(first.best,[])
  eq(calls.filter(k=>k.length===1).length,8)
  const unseen={actions:9,get win(){throw Error('unpaid')}}
  const paid=recorded([],unseen,[])
  eq(paid.advance(8),{paid:8})
  assert.throws(()=>reserve(spec,()=>({advance:n=>({paid:n+1})})))
  assert.throws(()=>search({...spec,order:spec.order.concat(spec.order[0])},()=>null))
  assert.throws(()=>search(spec,()=>({advance:()=>({paid:1,y:unseen})})))
  assert.throws(()=>search(spec,()=>({advance:()=>({paid:1,point:{spent:2,round:7}})})))
})
test('do not stop a tied round too soon, prune only after a missed deadline',()=>{
  const trial=round=>search({...spec,base:{...base,win:true},mode:'fixed',order:[spec.order[0]]},
    ()=>recorded([{spent:5,round,x:[0]}],{actions:7,rounds:22,losses:3,win:true},['risk']))
  eq(trial(22).best,['a'])
  eq([trial(23).spent,trial(23).best],[5,[]])
})
test('model selection aggregates by terrain and uses only prior labels',()=>{
  const miss={best:[]},good={best:['k']}
  const item={terrain:'same',calls:{fixed:miss,simple:miss,board:good,learn:miss},points:[]}
  const t=fit([[item,item],[{...item,terrain:'b',calls:{...item.calls,board:miss}}],[]])
  eq(t.mode,'board')
  assert.ok(Math.abs(t.scores.board.score-.6)<1e-7)
  eq(t.n,0)
  // No evidence supporting the challenger: retain the baseline schedule.
  eq(fit([[],[],[]]).mode,'fixed')
})
