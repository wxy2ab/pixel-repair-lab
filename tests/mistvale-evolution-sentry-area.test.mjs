import assert from 'node:assert/strict'
import test from 'node:test'
import {center,design,learn,project,distribution,softmax} from '../scripts/mistvale-evolution-sentry-area-policy.mjs'
import {attach,vote,stats,rank} from '../scripts/mistvale-evolution-sentry-area.mjs'
import {oracle} from '../scripts/mistvale-evolution-sentry-area-audit.mjs'
import {gap} from '../scripts/mistvale-evolution-rendezvous-zones.mjs'

function fixture(){
  const w=28,h=12
  const u={side:0,hp:35,mp:5,reach:1,woods:2,hills:2,remaining:5,fly:0}
  const units=[{...u,id:1,type:'leader',role:'lord',x:2,y:6},
    {...u,id:2,type:'foot',role:'line',x:6,y:7},
    {...u,id:3,type:'archer',role:'bow',x:5,y:7,reach:3,mp:8,remaining:7},
    {...u,id:4,type:'leader',side:1,role:'lord',x:24,y:5,remaining:null},
    {...u,id:5,type:'bow',side:1,role:'bow',x:20,y:6,reach:3,remaining:null}]
  const frame={units,w,h,round:5,fog:1,city:0,players:2,
    homes:[{x:2,y:6,side:0},{x:24,y:5,side:1}],tiles:Array(h).fill('.'.repeat(w))}
  const frames=[{...frame,round:4},frame]
  return {frame,frames,teams:[{side:1,press:.4}]}
}
const h={id:3,x:17,y:5,z:0}
function model(){
  const d=design(fixture())
  return {d,net:learn([{d,hits:[h,h,{...h,id:500}]}],.01)}
}
test('Sentry receives only public fields, never a continuation, map seed, or hidden ID',()=>{
  const x=fixture(),d=design(x)
  assert.deepEqual(d.units.map(t=>t.id),[1,2,3])
  assert.deepEqual(design({...x,frame:{...x.frame,seed:9},labels:[h],winner:0,seat:1}),d)
  assert.throws(()=>design({...x,frames:[{...x.frame,round:6},x.frame]}),/pre-deployment/)
  const y=fixture()
  y.frame.units[1].role='rider'
  assert.notDeepEqual(design(y).units[2],d.units[2])
  const z=fixture()
  z.frame.units[4].reach=6
  assert.notDeepEqual(design(z).units[2],d.units[2])
})
test('Sentry distinguishes remaining movement and does not fabricate enemy observations',()=>{
  const x=fixture(),base=design(x)
  x.frame.units[2].remaining=0
  assert.notDeepEqual(design(x).units[2].options,base.units[2].options)
  x.frame.units=x.frame.units.filter(t=>!t.side)
  assert.throws(()=>design(x),/threat/)
})
test('Matched recipients drive probabilities and unavailable IDs do not become negative labels',()=>{
  const {d,net}=model()
  assert.equal(net.n,2)
  assert.throws(()=>learn([{d,hits:[{...h,id:999}]}],.1),/No matched/)
  const {risk,cloud}=distribution(d,net)
  assert.equal(risk[0].id,3)
  for(const ps of [risk.map(t=>t.prob),cloud.map(t=>t.weight),softmax([-1e4,1e4])]){
    assert.ok(Math.abs(ps.reduce((s,t)=>s+t)-1)<1e-9)
    assert.ok(ps.every(t=>t>=0&&t<=1))
  }
})
test('Second disk spends its budget on uncovered probability and obeys bounds',()=>{
  const d={w:24,h:10}
  const cloud=[{p:{x:1,y:1},weight:.6},{p:{x:23,y:9},weight:.4}]
  const first=center(d,cloud)
  assert.deepEqual(first,cloud[0].p)
  assert.deepEqual(center(d,cloud,first),cloud[1].p)
  assert.notDeepEqual(center(d,cloud.slice(0,1),first),first)
  const {d:board,net}=model()
  const {one,two,backup}=project(board,net,{x:11,y:5})
  assert.equal(one.length,1)
  assert.deepEqual(two[0],one[0])
  for(const ps of [two,backup]){
    assert.equal(ps.length,2)
    assert.ok(gap(...ps)>0)
  }
})
test('Position scoring retains unavailable units, excludes other layers and rejects crossed pivots',()=>{
  const {d,net}=model()
  const home={x:2,y:6},meeting={x:12,y:5}
  const meta={terrain:'t',index:12,i:1,seat:1,players:2,round:5,actor:0}
  const p=vote({...meta,d,home,meeting},net)
  const r={...meta,zone:{home,meeting},a:{step:1,to:{...h,id:500},meeting:gap(h,meeting),home:gap(h,home)},
    b:{step:4,to:{...h,z:1}}}
  const row=attach(p,r),{all}=stats([row])
  assert.equal(all.a.n,1)
  assert.equal(all.a.top,0)
  assert.equal(all.a.observed,0)
  assert.equal(all.b.n,0)
  assert.equal(all.b.otherLayer,1)
  assert.equal(all.both,0)
  assert.throws(()=>attach(p,{...r,seat:0}))
  assert.throws(()=>attach(p,{...r,b:{...r.b,step:5}}))
  assert.throws(()=>attach(p,{...r,a:{...r.a,meeting:7}}))
})
test('Whole-batch selection rejects reused terrain even with distinct seat identifiers',()=>{
  const {d}=model()
  const samples=[12,8,9].map((index,seat)=>({index,seat,d,terrain:'same',hits:[h]}))
  assert.throws(()=>rank(samples,[]),/Overlapping terrain/)
})
test('A post-hoc route check leaves the archived public vote unchanged',()=>{
  const {d,net}=model()
  const home={x:2,y:6},meeting={x:12,y:5}
  const p=vote({d,home,meeting},net),before=structuredClone(p)
  const entry={to:h,rank:1,type:'archer',moved:gap(h,d.units[2].p),distance:{one:7,two:5}}
  const result=oracle(d,net,p,entry)
  assert.equal(result.available,true)
  assert.equal(result.anyMarker,Math.min(...d.units[2].options.map(t=>gap(t.p,h))))
  assert.equal(oracle(d,net,p,{...entry,rank:0,to:{...h,id:444}}).available,false)
  assert.deepEqual(p,before)
})
