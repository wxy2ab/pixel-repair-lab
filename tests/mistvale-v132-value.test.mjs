import assert from 'node:assert/strict'
import test from 'node:test'
import {M} from '../scripts/mistvale-v131-runtime.mjs'
await import('../scripts/mistvale-ehp-runtime.mjs')
await import('../games/mistvale/ehp-six.js')
await import('../games/mistvale/v132-routes.js')
await import('../games/mistvale/v132-potential.js')
await import('../games/mistvale/v132-value.js')

const V=M.v132Value
const game=extra=>M.createExpedition({seed:13203,size:0,sides:2,mode:'war',victory:'leaders',...extra})
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-10,x+' != '+y)
const move=({x,y,z})=>({kind:'move',id:1,x,y,z})
const denyRolls=s=>{
  for(const [o,k] of [[s,'seed'],[s,'rng'],[s.eco,'rng']])
    Object.defineProperty(o,k,{get(){throw Error('Live random stream')}})
}

test('Positional credit telescopes through temporary detours and cancels on game end',()=>{
  const g=.89
  close(V.delta(6,11,g)+g*V.delta(11,2,g),V.delta(6,2,g*g))
  close(V.delta(6,11,g)+g*V.delta(11,undefined,g,true),-6)
  close(V.shape(8,10,24,{discount:g,weight:.7}),8+.7*(g*24-10))
  assert.equal(V.shape(8,10,24,{weight:0}),8)
  assert.equal(V.delta(56,56),0)
  assert.throws(()=>V.delta(2,4,1.5))
  assert.throws(()=>V.shape(2,4,NaN))
})

test('A better supported continuation can change a greedy move without changing the baseline',()=>{
  const s=game(),saved=structuredClone(s),actions=M.moves(s,1).slice(0,2).map(move)
  const base=V.rank(s,actions,{samples:1,weight:0})
  assert.equal(base.length,2)
  for(const t of base)close(t.change,M.ehpAction(s,t.action,1).change)
  const goal=base[1].action
  const opts={samples:1,discount:.9,potential:v=>({value:v.units[0].x===goal.x&&v.units[0].y===goal.y?50:0})}
  const improved=V.rank(s,[...actions,{kind:'move',id:1,x:-1,y:-1}],opts)
  assert.equal(improved.length,2)
  assert.equal(improved[0].action,goal)
  close(improved[0].score,.98*Math.tanh(Math.atanh(base[1].score/.98)+45/200))
  assert.deepEqual(s,saved)
  denyRolls(s)
  assert.deepEqual(V.rank(s,actions,opts),improved)
})

test('The default evaluator uses the visible route forecast on each resolved position',()=>{
  const s=game(),actions=M.moves(s,1).slice(0,2).map(move)
  const expected=M.v132Potential(s).value
  const ranked=V.rank(s,actions,{samples:1,weight:.65,discount:.95})
  assert.equal(ranked.length,2)
  for(const t of ranked){
    const next=M.strategyFork(s,0x9e3779b9)
    assert.ok(M.act(next,t.action))
    const base=M.ehpSixValue(next),adjustment=.65*(.95*M.v132Potential(next).value-expected)
    close(t.score,.98*Math.tanh(Math.atanh(base/.98)+adjustment/200))
  }
  const r=V.search(s,{depth:1,width:2,samples:1})
  assert.ok(r.ranked.length===2&&r.ranked.every(t=>Number.isFinite(t.score)))
})

test('Only real terminal branches supersede tactical estimates, even with one sample',()=>{
  const s=game(),[,u,,,,,target]=s.units
  Object.assign(target,{x:6,y:4,hp:6})
  u.learned=['piercingtip']
  const action={kind:'skill',skill:'piercingtip',id:u.id,target:target.id}
  const p=M.skillPreview(s,u.id,action.skill,target.id).killChance
  assert.ok(p>0&&p<1)
  const sides=[],potential=v=>{
    assert.equal(v.phase,'playing')
    sides.push(v.side)
    return {value:5*v.units.length}
  }
  const [cast]=V.rank(s,[action],{samples:1,potential})
  assert.ok(cast.binary)
  close(cast.winProbability,p)
  const [unshaped]=V.rank(s,[action],{samples:1,weight:0})
  close(cast.score,unshaped.score)
  const [end]=V.rank(s,[{kind:'end'}],{samples:1,potential})
  assert.ok(sides.includes(1))
  assert.ok(Math.abs(end.score)<1)
})

test('Discounted minimax shares legal replies, exact root values and alpha-beta pruning',()=>{
  const s=game(),saved=structuredClone(s),opts={depth:3,width:2,replies:2,samples:1}
  const prior=M.ehpSixSearch(s,opts)
  assert.deepEqual(V.search(s,{...opts,weight:0}),prior)
  const potential=v=>({value:10*v.round}),discount=.83
  const ranked=V.search(s,{...opts,potential,discount}).ranked
  assert.deepEqual(ranked,V.search(s,{...opts,potential,discount,prune:false}).ranked)
  for(const t of ranked){
    const base=prior.ranked.find(p=>p.index===t.index)
    // Three plies leave red to act in round two.
    close(t.score,.98*Math.tanh(Math.atanh(base.score/.98)+(20*discount**3-10)/200))
  }
  assert.deepEqual(s,saved)
  denyRolls(s)
  assert.deepEqual(V.search(s,{...opts,potential,discount}).ranked,ranked)
})

test('Greedy fog evaluation ignores concealed units, destinations and live random streams',()=>{
  const s=game({size:3,sides:3,fog:'all'}),hidden=s.units.find(u=>u.side&&!M.explored(s,u))
  const actions=[{kind:'attack',id:1,target:hidden.id,attack:0},move(hidden),{kind:'end'}]
  const opts={samples:1,potential:v=>{
    assert.ok(v.units.every(u=>!u.side||M.explored(v,u)))
    assert.equal(v.rng,undefined)
    assert.equal(v.eco.rng,undefined)
    return {value:v.units.length}
  }}
  const result=V.rank(s,actions,opts)
  assert.equal(result.length,1)
  assert.equal(result[0].action.kind,'end')
  assert.equal(V.search(s,opts),null)
  hidden.hp=1
  denyRolls(s)
  assert.deepEqual(V.rank(s,actions,opts),result)
})
