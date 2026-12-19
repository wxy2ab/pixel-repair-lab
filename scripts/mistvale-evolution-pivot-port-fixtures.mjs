// Fixture selection uses only training batch 35. No test arena allocation.
// Picks are the pre-batch player choices, verified against the same frozen
// weights as the portable page. Runs are selected without terminal scores.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {packed} from './mistvale-evolution-jobs.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {source,baseline,home} from './mistvale-evolution-pivot-source.mjs'
import {book,prefix} from './mistvale-evolution-pivot-games.mjs'
import {pick,player} from './mistvale-evolution-pivot-learn.mjs'
export const fit='fc879e25d250df782d1d65406714322eb922e499110cfdab4be991b73924f55b'
export function fixtures(weights){
  const panel=source(35,'staged'),path=join(home,'fit',fit)
  const load=n=>read(join(path,n+'.json'))
  const plan=load('plan'),initial=load('initial'),picks=load('picks')
  assert.equal(digest(plan),fit)
  assert.equal(plan.n,35)
  assert.equal(plan.source,digest(panel.summary))
  assert.equal(plan.initial,digest(initial))
  assert.deepEqual(player(initial),weights.player)
  assert.deepEqual(picks,panel.rows.map(t=>pick(initial,t.point?.state)))
  const get=input(),arms=new Map()
  const cases=[]
  for(const [i,t] of panel.rows.entries()){
    const state=t.point?.state,arm=pick(weights.player,state).primary
    assert.equal(arm,picks[i].primary)
    if(!state||state.fog||arm==='stay')continue
    if(!arms.has(arm))arms.set(arm,book(35,'staged',arm))
    const b=arms.get(arm),j=b.tasks.findIndex(u=>u.i===t.i&&u.seat===t.seat)
    assert.ok(j>=0)
    const row=b.rows[j]
    assert.deepEqual(t,b.tasks[j])
    if(!row.n||row.repairs||row.score.hash===t.source.hash)continue
    cases.push({t,b,row,arm})
  }
  const selected=[3,4].map(n=>cases.filter(c=>c.t.players===n)
    .sort((a,b)=>a.t.point.state.round-b.t.point.state.round||a.t.point.offset-b.t.point.offset)[0])
  return selected.map(c=>{
    assert.ok(c,'Need an effective non-fog training response')
    const {t,b,row,arm}=c,src=get(t),{proof,env}=src
    assert.equal(proof.row.split,'search')
    assert.equal(proof.row.config.fog,'off')
    assert.equal(proof.row.config.victory,'leaders')
    assert.deepEqual(env.config.policy,weights.shared)
    const {request,game,link}=packed(join(b.dir,arm,t.i+'-'+t.seat+'.json.gz'))
    assert.equal(row.link,link)
    assert.equal(digest([b.key,arm,proof,env.config.policy,t.link]),request)
    assert.equal(digest([request,game]),link)
    const {data,log}=game
    prefix(t,baseline(t,src).data,game,arm)
    assert.deepEqual(terminal(data,t.seat),row.score)
    assert.deepEqual(log.repairs,[])
    const until=t.point.state.round+3
    const events=data.events.filter(e=>e.round<=until)
    assert.equal(events.filter(e=>e.stage==='pivot-'+arm).length,row.n)
    return {proof,t,data,events,log,arm,until,link,book:b.key}
  })
}
