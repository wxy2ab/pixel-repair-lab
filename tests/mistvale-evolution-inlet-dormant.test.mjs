import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {post,planPost,role,standard} from '../scripts/mistvale-evolution-inlet-dormant-policy.mjs'

const P={stats:t=>({hp:40,heal:t.job==='mend'?8:0,mp:5,reach:2}),formation:t=>t.job,
  distance:(a,b)=>Math.abs(a.x-b.x),explored:(s,t)=>t.known}
const lord={type:'leader',id:2,hp:40,side:0,x:5}
const wall={id:3,job:'armor',hp:34,side:0,x:4}
const heal={id:4,job:'mend',hp:30,side:0,x:2}
const board={units:[lord,wall,heal],config:{victory:'leaders'},round:6,fog:true}
test('a fighter and a healer have separate protected roles',()=>{
  assert.equal(role(P,lord),null)
  assert.equal(role(P,wall),'shield')
  assert.equal(role(P,heal),'heal')
  assert.equal(role(P,{...wall,side:1}),null)
  assert.equal(role(P,{...wall,transport:1}),null)
  assert.equal(role(P,{...wall,job:'bow'}),null)
  const {fixed,open}=post(P,board)
  assert.deepEqual(fixed,{shield:3})
  assert.deepEqual(open,['heal'])
  assert.deepEqual(post(P,{...board,units:[lord,{...wall,hp:1},heal]}).open,['shield','heal'])
})
test('only public contacts override the sprint precaution',()=>{
  const enemy={...wall,x:6,side:1}
  const changed=t=>({...board,units:[...board.units,t]})
  assert.deepEqual(post(P,changed(enemy)),post(P,board))
  assert.equal(post(P,changed({...enemy,known:true})),undefined)
  assert.equal(post(P,{...board,config:{victory:'eliminate'}}),undefined)
  assert.equal(post(P,{...board,round:3}),undefined)
  assert.equal(post(P,{...board,round:11}),undefined)
})
test('a single slot prioritizes the shield and the hard stop precedes any further scan',()=>{
  assert.deepEqual(post(P,board,{...standard,limit:1}).open,[])
  assert.equal(planPost(P,null,[{id:3},{id:4}]),undefined)
  assert.equal(planPost(P,null,[],{...standard,limit:0}),undefined)
})
const key='135d82dc8808e290c37d3c4b1e0a5f464d95219adbca84db717185a4e2a1e3be'
const get=k=>JSON.parse(readFileSync(new URL('../training/mistvale/evolution/inlet-dormant/'+key+'/'+k+'.json',import.meta.url)))
test('all dormant leader games showed same-turn burst movement, no pre-existing targets',()=>{
  const before=get('before').filter(t=>t.group.startsWith('leaders/'))
  assert.equal(before.length,9)
  assert.equal(before.reduce((n,t)=>n+t.starts,0),29)
  assert.ok(before.every(t=>!t.targets&&!t.pairs&&t.opportunities))
  assert.ok(get('health').every(({old})=>old.hits[0].moves>=3&&old.hits[0].r===old.death.round&&
    old.hits[0].setup.some(a=>a.kind==='use'&&['tailwind','elixir'].includes(a.item))))
})
test('two changed histories with active orders must not be reported as survival gains',()=>{
  const p=get('plan'),e=get('health').filter(t=>t.next)
  assert.equal(e.length,2)
  for(const rank of p.selected){
    const job=p.jobs.find(t=>t.rank===rank),trial=get('trial-'+rank)
    assert.ok(!job.arms.includes(p.label)&&!job.alternate.includes(p.label))
    assert.notEqual(trial.old.hash,trial.y.hash)
    assert.ok(trial.orders>0&&trial.first[1]===4&&!trial.y.win)
    const {old,next}=e.find(t=>t.old.i===job.i)
    assert.equal(next.death.round,old.death.round)
    assert.ok(next.hits.every(t=>t.support.every(g=>!g.screen)))
  }
})
