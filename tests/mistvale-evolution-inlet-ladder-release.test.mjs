import test from 'node:test'
import assert from 'node:assert/strict'
import {count,decision} from '../scripts/mistvale-evolution-inlet-ladder-release.mjs'
import {publicModel} from '../scripts/mistvale-evolution-inlet-ladder-web.mjs'
import {eligible} from '../scripts/mistvale-evolution-inlet-ladder-late.mjs'

function fixture(wins=[168,180,192]){
  const row=(n,a,b,maps)=>({n,a,b,maps,gain:Math.max(a-b,0),loss:Math.max(b-a,0),changed:n,
    candidateRate:a/n,shoalRate:b/n,aTimeout:0,bTimeout:0,interval:a>b?[.01,.4]:[-.4,-.01]})
  const players=wins.map((a,i)=>({...row(120*(i+2),a,110,120),players:i+2}))
  const all=row(1080,wins.reduce((a,b)=>a+b),330,360)
  for(const k of ['gain','loss'])all[k]=players.reduce((n,p)=>n+p[k],0)
  return {games:1440,all,players}
}
test('a single prospective checkpoint exactly at all three targets is diagnostic only',()=>{
  assert.equal(count,36)
  const d=decision(fixture())
  assert.deepEqual([d.reached,d.positive,d.net,d.promoted],[true,true,210,false])
  const bad=decision(fixture([108,180,192]))
  assert.deepEqual([bad.regressed,bad.reached,bad.positive,bad.promoted],[[2],false,true,false])
  for(let j=0;j<3;j++){
    const w=[168,180,192]
    w[j]--
    assert.equal(decision(fixture(w)).reached,false)
  }
})
test('reject partial panels, invalid denominators and inconsistent win, timeout and change counts',()=>{
  for(const edit of [q=>q.games--,q=>q.players[1].n--,q=>q.players[2].maps--,q=>q.all.a--,
    q=>q.players[0].candidateRate++,q=>q.players[1].aTimeout++,q=>q.players[2].changed=0]){
    const q=fixture()
    edit(q)
    assert.throws(()=>decision(q))
  }
})
test('only live weights and thresholds are portable',()=>{
  const x={live:Array(33).fill(0),team:Array(32).fill(0),threshold:.04,margin:.1}
  assert.deepEqual(publicModel({...x,seed:2,rank:[1],labels:['win'],future:17}),x)
  for(const y of [{threshold:NaN},{margin:Infinity},{team:x.live},{live:x.team},{live:[...x.team,NaN]}])
    assert.throws(()=>publicModel({...x,...y}))
})
test('the delayed handoff requires kill, survival, savings and finish simultaneously',()=>{
  const ok=change=>eligible({options:[{allyKill:.85,allyLoss:.025,saved:3,finish:-.025,...change}]})
  assert.ok(ok({}))
  for(const x of [{allyKill:.849},{allyLoss:.026},{saved:2.999},{finish:-.026}])assert.ok(!ok(x))
})
