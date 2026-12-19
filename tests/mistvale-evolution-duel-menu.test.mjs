import test from 'node:test'
import assert from 'node:assert/strict'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {matrix} from '../scripts/mistvale-evolution-role-matrix.mjs'
import {evaluateMatrix} from '../scripts/mistvale-evolution-role-moves.mjs'
import {roleEffect} from '../scripts/mistvale-evolution-role-effects.mjs'
import {duelMenu} from '../scripts/mistvale-evolution-duel-menu.mjs'
const M=runtime()
function scene(t){
  const g=open({seed:135,size:3,races:[0,4]})
  t.after(()=>g.dispose())
  const {s}=g
  s.round=17
  s.units=s.units.filter(u=>u.type==='leader')
  const add=(x,y,type,side=0,extra={})=>Object.assign(M.spawn(s,{x,y,z:0,side,type}),{ffa:true,mp:1},extra)
  const a=add(14,7,'archer'),b=add(14,9,'archer',1),c=add(13,8,'sunwing')
  return {g,a,b,c,add}
}
const cast=(a,b,skill)=>({kind:'skill',id:a.id,target:b.id,skill})
const strike=(a,b,attack=0)=>({kind:'attack',id:a.id,target:b.id,attack})
import {packed,root} from '../scripts/mistvale-evolution-jobs.mjs'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
function archive(t,i,j){
  const f=join(root,'training/mistvale/evolution/river/stage-000007/search/'+i+'.json.gz')
  if(!existsSync(f))return
  const {row}=packed(f),g=open(row.config)
  t.after(()=>g.dispose())
  t.after(installKnownForts(M))
  for(const [k,r,a] of row.trace.slice(0,j)){
    assert.equal(g.side,k)
    assert.equal(g.s.round,r)
    g.act(a)
  }
  const v=g.view()
  M.wildUnits(v)
  v.config.seed=0
  return {g,v,original:row.trace[j][2]}
}
import {runInNewContext} from 'node:vm'
const browser=runInNewContext('('+duelMenu.toString()+')',{matrix,evaluateMatrix,roleEffect})
const best=(rows,mode)=>rows.toSorted((a,b)=>b.scores[mode]-a.scores[mode])[0]
function checked(g,original,v=g.view()){
  const before=structuredClone(v),save=g.snapshot(),rows=duelMenu(M,v,original)
  assert.ok(rows.length>=2)
  assert.deepEqual(rows[0].action,original)
  assert.equal(rows.filter(r=>r.original).length,1)
  assert.equal(rows[0].original,true)
  assert.deepEqual(rows,structuredClone(browser(M,v,original)))
  assert.deepEqual(g.snapshot(),save)
  assert.deepEqual(v,before)
  assert.equal(new Set(rows.map(r=>JSON.stringify(r.action))).size,rows.length)
  for(const {action,features,scores} of rows){
    assert.equal(action.id,original.id)
    assert.deepEqual(Object.keys(features),Object.keys(rows[0].features))
    assert.equal(Object.keys(features).length,38)
    assert.ok([...Object.values(features),...Object.values(scores)].every(Number.isFinite))
    assert.deepEqual(Object.keys(scores),['net','kill','support'])
    assert.ok(!Object.keys(features).some(k=>/seed|hash|winner|targetId|seat|result/i.test(k)))
    assert.deepEqual(Object.keys(action),['kind','id','target',action.kind==='attack'?'attack':'skill'])
    g.restore(save)
    assert.ok(g.act(action))
  }
  g.restore(save)
  return rows
}

test('both ordinary weapons and a legal mark are distinct, with the original first',t=>{
  const {a,b,g}=scene(t)
  b.y=8
  const rows=checked(g,strike(a,b,1))
  assert.deepEqual(rows.filter(r=>r.features.attack).map(r=>r.action.attack),[1,0])
  assert.ok(rows.some(r=>r.features.debuff&&r.action.skill==='mark'))
  const v=g.view()
  for(const r of rows.filter(r=>r.features.attack)){
    const q=M.preview(v,a.id,b.id,r.action.attack),odds=M.exchangeOdds(a,b,q)
    for(const k of ['dealt','taken','kill','loss'])assert.equal(r.features[k],odds[k])
  }
})

test('team net can favour a healthy target while the key-kill ranking favours a wounded lord',t=>{
  const {g,a,b,c}=scene(t)
  const lord=g.s.units.find(u=>u.side&&u.type==='leader')
  Object.assign(lord,{x:15,y:8,hp:1})
  b.type='rider'
  c.acted=true
  const rows=checked(g,strike(a,b))
  assert.equal(best(rows,'net').action.target,b.id)
  assert.equal(best(rows,'kill').action.target,lord.id)
  assert.ok(best(rows,'kill').features.kill>.95)
})

test('status cooperation can outweigh a marginal attack and goes away when its ally is spent',t=>{
  const {a,b,c,g}=scene(t)
  Object.assign(b,{type:'turtle',hp:20})
  const rows=checked(g,strike(a,b))
  assert.equal(best(rows,'net').action.kind,'attack')
  const mark=best(rows,'support')
  assert.equal(mark.action.skill,'mark')
  assert.ok(mark.features.support>0)
  const v=g.view()
  v.units.find(u=>u.id===c.id).acted=true
  const spent=duelMenu(M,v,strike(a,b)).find(r=>r.action.skill==='mark')
  assert.equal(spent.features.support,0)
})

test('same actor, exact status marginal and one opportunity cost, including when original is a buff',t=>{
  const {g,a,c}=scene(t)
  const action=cast(c,a,'aim'),e=roleEffect(M,g.view(),action)
  const rows=checked(g,action),f=rows[0].features
  assert.equal(f.buff,1)
  assert.equal(f.spCost,e.spCost)
  assert.equal(f.cost,e.cost.net)
  assert.equal(f.gain,e.gain.net)
  assert.ok(Math.abs(rows[0].scores.net-e.total.net)<1e-8)
})

test('illegal, spent, depleted, damaging and hidden commands expose no menu',t=>{
  const {g,a,b}=scene(t)
  const mark=cast(a,b,'mark'),v=g.view(),actor=v.units.find(u=>u.id===a.id)
  for(const action of [null,{kind:'end'},strike(a,b,76),strike(b,a),cast(a,b,'cometfall')])
    assert.deepEqual(duelMenu(M,v,action),[])
  actor.sp=0
  assert.deepEqual(duelMenu(M,v,mark),[])
  assert.ok(!duelMenu(M,v,strike(a,b)).some(r=>r.action.kind==='skill'))
  actor.acted=true
  assert.deepEqual(duelMenu(M,v,strike(a,b)),[])
  actor.acted=false
  actor.sp=6
  const m=M.mapOf(v).layers[0],mask=Array(m.w*m.h).fill('0')
  for(const y of [8,9]){
    mask.fill('0')
    mask[y*m.w+14]='1'
    const hidden={...v,fog:[mask.join('')]}
    assert.deepEqual(duelMenu(M,hidden,mark),[])
    assert.deepEqual(duelMenu(M,hidden,strike(a,b)),[])
  }
})

for(const [i,j,kind] of [[34,908,'skill'],[89,921,'attack']])test('7-'+i+' real training prefix checks spend vs. cast',t=>{
  const record=archive(t,i,j)
  if(!record)return t.skip('Missing training prefix')
  const {g,v,original}=record
  const rows=checked(g,original,v)
  assert.equal(best(rows,'net').action.kind,kind)
  assert.ok(rows[0].features.gain>0)
  assert.equal(rows[0].scores.net>0,i===34)
})
