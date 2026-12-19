import test from 'node:test'
import assert from 'node:assert/strict'
import {authenticate} from '../scripts/mistvale-evolution-inlet-lance-starling-forward.mjs'
import {arms as openings} from '../scripts/mistvale-evolution-inlet-lance-starling-policy.mjs'
import {allow} from '../scripts/mistvale-evolution-inlet-lance-starling-coast.mjs'
import {initial,arms,train,choose,queue} from '../scripts/mistvale-evolution-inlet-lance-starling-shore.mjs'
import {single} from '../scripts/mistvale-evolution-inlet-lance-starling-shot.mjs'
import {compare,root} from '../scripts/mistvale-evolution-inlet-lance-starling-book.mjs'
import {digest,get} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {strict} from '../scripts/mistvale-evolution-inlet-contact-model.mjs'

const eq=assert.deepEqual
const entries=()=>[0,1,2].map(k=>Object.fromEntries(openings.map(a=>[a,{
  hash:digest(a),rounds:10,actions:250,winner:1,win:k===1,timeout:false,losses:k
}])))
test('whole-map verification keeps losses seat-specific and rejects mixed control receipts',()=>{
  authenticate(entries())
  for(const edit of [
    t=>{t.base.hash=digest('other')},t=>{t.base.actions++},t=>{t.guild.timeout=true},
    t=>{t.line.win=true},t=>{t.guild.winner=null},t=>{delete t.base},t=>{t.extra=t.line}
  ]){
    const all=entries()
    edit(all[0]);assert.throws(()=>authenticate(all))
  }
  const q=entries()
  Object.assign(q[0].line,{timeout:true,winner:null})
  authenticate(q)
})
test('coast never sees the discovery map, duels, clear boards, quota or elimination rules',()=>{
  const m={i:468029,players:4,config:{fog:'partial',victory:'leaders'}}
  assert.ok(allow(m))
  for(const t of [{...m,i:468109},{...m,players:2},
    ...[{fog:'off'},{townLimits:{actions:2}},{victory:'eliminate'}].map(d=>({...m,config:{...m.config,...d}}))])
    assert.ok(!allow(t))
})
const f={n:3,first:1,city:0,fog:1,seen:1,exposed:1,routes:['wait','1101']}
const base={win:false,timeout:false,actions:10}
const results=Object.fromEntries(arms.map(a=>[a,base]))
test('coast refuses partial maps and decouples search recovery from live play',()=>{
  const s=initial(),row={f,b:base,order:arms,results}
  assert.throws(()=>train(s,[row,{...row,results:{}}]))
  eq(s,initial())
  for(let j=0;j<4;j++)train(s,[row])
  eq(queue(s,f,base)[0],arms[1])
  eq(choose(s,f),'base')
  const y={win:true,timeout:false,actions:15}
  for(let j=0;j<5;j++)train(s,[{...row,order:[arms[3]],results:{...results,[arms[3]]:y}}])
  eq(s.stale,0)
  eq(choose(s,f),arms[3])
  eq(queue(s,f,base)[0],arms[3])
  eq(choose(s,null),'base')
  eq(queue(s,null,y),[])
})
test('a held horn does not buy a second strike, command six cannot start a new charge',()=>{
  const unit=(id,type,side,x)=>({id,type,side,x,y:1,z:0,mp:0,hp:30})
  const v={phase:'playing',config:{sides:3,victory:'leaders'},seat:0,round:4,side:0,
    bag:Object.freeze({skyhorn:1}),commands:[{points:4,used:false}],
    units:[unit(1,'leader',0,0),unit(2,'bow',0,1),unit(3,'leader',1,3)]}
  const M={
    distance:(a,b)=>Math.abs(a.x-b.x),v4Visible:s=>s,formation:()=>null,
    explored:()=>true,moves:()=>[],routes:()=>[],
    stats:()=>({mp:3,hp:30,reach:2,attacks:[{reach:2,damage:8}]}),
    v7Context:s=>({chief:s.units[0],line:s.units.slice(0,2),range:new Map(s.units.map(u=>[u,M.stats(u)]))}),
    inReach:(s,a,b,d)=>M.distance(a,b)<=d,preview:()=>true,
    forecast:(s,a,b,w)=>{eq(s.bag.skyhorn,0);return w},
    exchangeOdds:(a,b,w)=>({kill:0,dealt:w.damage,loss:0,taken:0}),
    commandTypes:{charge:{cost:3}},recipients:()=>[v.units[1]]
  }
  const original=()=>({next:s=>{eq(s.bag.skyhorn,1);return {kind:'end'}}})
  const turn=single(()=>original)(M,{notify:()=>{}},original,()=>{})(v)
  for(let k=0;k<5;k++)eq(turn.next(v).kind,'order')
  eq(turn.next(v).kind,'attack')
  eq(turn.next(v).kind,'end')
  eq(v.bag.skyhorn,1)
})
test('every archived winning edit follows its public prefix and the whole-map chain is intact',()=>{
  const p=get(root,'plan')
  let chain=digest(p),seats=0,wins=0,improved=0
  for(const j of p.maps){
    const b=get(root,'wins-'+j)
    eq([b.chain,b.j],[chain,j])
    for(const t of b.rows){
      seats++
      const seen=new Set()
      assert.ok(t.lines.length)
      improved+=+strict(t.b,t.lines[0].y)
      for(const line of t.lines){
        const {y,trace,edit}=line
        eq([y.winner,y.win,trace.length,digest(trace.slice(0,t.offset))],[t.seat,true,y.actions,t.prefix])
        assert.ok(!seen.has(y.hash)&&compare(t.lines[0],line)<=0)
        seen.add(y.hash);wins++
        if(edit){
          eq(trace[edit.at],[t.seat,edit.round,edit.chosen])
          assert.notDeepEqual(edit.prior,edit.chosen)
        }else eq(y,t.b)
      }
    }
    chain=digest(b)
  }
  eq([chain,seats,wins,improved],[get(root,'summary').chain,52,228,43])
})
