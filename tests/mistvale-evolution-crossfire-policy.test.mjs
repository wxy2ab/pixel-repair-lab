import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {input,parent} from '../scripts/mistvale-evolution-council-games.mjs'
import {baseline} from '../scripts/mistvale-evolution-pivot-source.mjs'
import {checked} from '../scripts/mistvale-evolution-beacon-orders.mjs'
import {match} from '../scripts/mistvale-evolution-rendezvous-play.mjs'
import {masked} from '../scripts/mistvale-evolution-relief-mask.mjs'
import {book} from '../scripts/mistvale-evolution-crossfire-source.mjs'
import {decision,trade} from '../scripts/mistvale-evolution-crossfire-policy.mjs'
import {status} from '../scripts/mistvale-evolution-crossfire-guard.mjs'
import {train,player,forecast,vector,play} from '../scripts/mistvale-evolution-crossfire-learn.mjs'
import {pilot} from '../scripts/mistvale-evolution-crossfire-driver.mjs'
import {kernel,weights} from '../scripts/mistvale-evolution-crossfire-port.mjs'
import {add} from '../scripts/mistvale-evolution-crossfire-index.mjs'
import {second} from '../scripts/mistvale-evolution-crossfire-fit.mjs'
import {setup} from '../scripts/mistvale-evolution-crossfire-games.mjs'
import {packed} from '../scripts/mistvale-evolution-jobs.mjs'

const M=runtime(),fetch=input()
const t=book(33).rows.find(t=>t.i===1204&&t.seat===1)
test('a support response changes the best hostile target after the real shot',()=>{
  const src=fetch(t),base=baseline(t,src).data,g=open(src.proof.row.config),undo=installKnownForts(M)
  try{
    for(const [,,a] of base.trace.slice(0,t.point.offset))assert.ok(g.act(a))
    const live=g.view(),P=masked(M)
    live.config.seed=0
    const before=digest(live.units)
    const p=decision(P,live,22)
    assert.deepEqual(p,t.point.proposal)
    assert.equal(p.base[0].target,22)
    assert.equal(p.cover.worst.target,p.cover.id)
    assert.ok(p.cover.benefit>0)
    assert.notEqual(p.cover.id,p.hunt.id)
    assert.deepEqual(status(P,live,22).cover,p.cover)
    assert.equal(digest(live.units),before)
    assert.equal(decision(P,live,999999),null)
    assert.ok(g.act(p.cover.move))
    assert.equal(g.s.units.find(u=>u.id===37).x,31)
  }finally{undo();g.dispose()}
})
test('combat odds have signed utility including loss of a leader',()=>{
  const lord={type:'leader'},u={type:'archer'},odds={dealt:4,taken:6,kill:0,loss:.5}
  assert.ok(trade(lord,u,odds)<trade(u,lord,odds))
  assert.ok(trade(u,lord,{...odds,kill:.6})>0)
})
test('public inputs do not encode unit identities, terrain hashes or the outcome',()=>{
  const p=t.point.proposal,x=vector(p,t.players)
  const alt=structuredClone(p)
  alt.unit.id+=400
  alt.base.forEach(a=>{a.id+=400;a.target+=400})
  alt.hunt.attack.target+=400
  assert.equal(x.length,21)
  assert.deepEqual(vector({...alt,terrain:'other',winner:1,seat:1},t.players),x)
  assert.throws(()=>vector({...p,base:[]},t.players))
  assert.throws(()=>play({delta:{w:[0]}},p,t.players))
})
test('retry targets enter on baseline losses only, head can be exported alone',()=>{
  const yes={win:true,actions:100,hash:'w',timeout:false},no={...yes,win:false,hash:'l'}
  const r={...t,results:{base:yes,hunt:no,pass:no,cover:yes}}
  const q={...r,results:{base:no,hunt:yes,pass:no,cover:no},trials:{hunt:{},pass:{}},prediction:{retry:'hunt'}}
  const prev={},model=train(prev,[r,q])
  assert.deepEqual(prev,{})
  assert.equal(model.delta.n,2)
  assert.equal(model['win/hunt'].n,1)
  assert.deepEqual(Object.keys(player(model)),['delta'])
  assert.equal(play(player(model),t.point.proposal,t.players),forecast(model,t.point.proposal,t.players).choice)
  assert.deepEqual(second(q).results.learned.used,['base','hunt'])
  assert.deepEqual(second({...q,trials:{}}).results.learned.used,['base'])
  assert.deepEqual(second({...q,results:r.results}).results.learned.used,['base'])
  assert.deepEqual(forecast(model,null,t.players),{choice:'base',retry:null})
  assert.doesNotMatch(kernel(),/node:|\.seed|\.rng|\.results|readFileSync|\bretry\b|checkpoint/)
})
test('merge by seat and trace, reject changed control state',()=>{
  const base={...t,baseline:t.source,wins:[],attempts:1}
  const trial={...t,results:{base:t.source},wins:[{arm:'x',score:{hash:'a',win:true,timeout:false,losses:3,rounds:20}}],trials:{x:{}}}
  const {merged,added}=add([base],[trial])
  assert.equal(added.length,1)
  assert.equal(add(merged,[trial]).merged[0].wins.length,1)
  assert.throws(()=>add([base],[{...trial,terrain:'other'}]))
  assert.throws(()=>add([base],[trial,trial]))
})
test('native learned controller reproduces the frozen public choice and full continuation',()=>{
  const db=setup(34),u=db.db.rows.find(t=>t.i===1229&&t.seat===2),src=fetch(u)
  const {head,intent}=weights(),seen=[],undo=installKnownForts(M)
  try{
    const choice=play(head,u.point.proposal,u.players)
    assert.equal(choice,'hunt')
    const file=join(db.dir,choice,u.i+'-'+u.seat+'.json.gz')
    const archived=packed(file)
    assert.equal(archived.link,digest([archived.request,archived.game]))
    const data=match(M,src.proof,ctx=>{
      const team=parent(ctx,src.env.config.policy)
      return checked(M,team,pilot(M,team,intent,head,p=>seen.push(p)))
    })
    assert.deepEqual(seen,[{choice,proposal:u.point.proposal}])
    assert.deepEqual(data,archived.game.data)
  }finally{undo()}
})
