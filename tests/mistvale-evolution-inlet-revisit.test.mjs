import assert from 'node:assert/strict'
import test from 'node:test'
import {price,position,alternate,override} from '../scripts/mistvale-evolution-inlet-revisit-policy.mjs'
import {amend,fit,propose,improves} from '../scripts/mistvale-evolution-inlet-revisit-rank.mjs'

const win={win:true,rounds:42,losses:23,hash:'A'}
const loss={win:false,rounds:35,losses:18,hash:'B'}
const x={urgent:1,lord:true,ready:3,pairs:2}
test('keep every win, then require strict improvement without trading lives for speed',()=>{
  assert.equal(improves(win,loss),false)
  assert.equal(improves(loss,win),true)
  assert.equal(improves(loss,{...loss,rounds:2,losses:0}),false)
  for(const [rounds,losses,ok] of [[41,23,true],[42,22,true],[42,23,false],[43,12,false],[39,24,false]])
    assert.equal(improves(win,{win:true,rounds,losses}),ok)
})
test('chronological updating favors a successful variation over a redundant one',()=>{
  const plan=[{method:'rotate',before:win,after:win},{method:'ordinary',before:win,after:{...win,hash:'C',losses:9}}]
  const trials=plan.map(t=>({...t,index:184,x,depth:0}))
  assert.throws(()=>fit(trials,184))
  const model=fit(trials,185)
  assert.deepEqual(model.rows.map(t=>[t.hit,t.duplicate]),[[false,true],[true,false]])
  assert.equal(propose(fit([],184),[{round:30,x}],win,[],[]).method,'rotate')
  assert.equal(propose(model,[{round:30,x}],win,[],[]).method,'ordinary')
})
test('back up to earlier contact and keep the later change on the new route',()=>{
  const points=[{round:14,x},{round:28,x},{round:29,x}],model=fit([],184)
  const a=propose(model,points,win,[],[])
  assert.equal(a.round,29)
  const edits=amend([],a)
  assert.throws(()=>amend(edits,a))
  const b=propose(model,points,win,[a],edits)
  assert.equal(b.round,28)
  const c=propose(model,points,win,[a,b],edits)
  assert.equal(c.round,14)
  assert.deepEqual(amend(edits,c).map(t=>t.round),[14,29])
  assert.deepEqual(edits.map(t=>t.round),[29])
  const lone=[{round:14,x:{...x,pairs:0}}]
  const only=propose(model,lone,loss,[],[])
  assert.equal(only.method,'advance')
  assert.equal(propose(model,lone,loss,[only],[]),undefined)
  assert.equal(propose(model,[],win,[],[]),undefined)
})
test('compare visible targets only, rescore after a kill, reject an unknown override',()=>{
  const s={fog:true,round:16,units:[
    {id:1,x:0,type:'leader',side:0},{id:2,x:1,type:'bow',side:0},
    {id:3,x:1,type:'bow',side:0},{id:4,x:3,type:'rider',side:1},
    {id:5,x:3,type:'leader',side:2,hidden:true},{id:6,x:4,type:'rider',side:1}
  ].map(t=>({...t,mp:2,hp:30}))}
  const M={
    stats:()=>({reach:3,hp:30,mp:2,attacks:[{reach:3}]}),
    explored:(s,u)=>!u.hidden,distance:(a,b)=>Math.abs(a.x-b.x),
    preview:(s,id,target)=>{assert.notEqual(target,5);return {dealt:10}},
    exchangeOdds:(u,t,f)=>({...f,loss:0,kill:0,taken:0})
  }
  const a=position(M,s)
  assert.deepEqual([a.x.lord,a.x.pairs,a.x.urgent,a.x.targets],[false,2,2,2])
  const first=a.plans[0].shots[0]
  const other=alternate(M,s,first)
  assert.notEqual(other.id,first.u.id)
  assert.equal(other.target,4)
  s.units.find(u=>u.id===4).hp=0
  assert.equal(alternate(M,s,null,4).target,6)
  assert.equal(position(M,s).x.targets,1)
  assert.ok(price({dealt:10,loss:1,kill:0,taken:3},{})<0)
  const ordinary=()=>{}
  assert.equal(override(null,null,ordinary,'ordinary'),ordinary)
  assert.throws(()=>override(M,null,ordinary,'unknown'))
})
