// Fixed development sample only. Check the common natural prefix on recorded
// menus, then take the *whole* selected game's outcome from the paired archive.
// Never continue scoring an alternative on the other player's future menus.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {gate} from './mistvale-evolution-rank-policy.mjs'
import {player} from './mistvale-evolution-relay-policy.mjs'
import {distribution} from './mistvale-evolution-relay-stats.mjs'

const root=new URL('../training/mistvale/evolution/',import.meta.url)
const read=file=>readFileSync(new URL(file,root))
const json=file=>JSON.parse(read(file+'.json'))
const digest=v=>createHash('sha256').update(typeof v==='string'?v:JSON.stringify(v)).digest('hex')
const transfer='1e09836465c1f2062d0f08ce9ea928e5d7bb505a1900fd8f230c8e232f3062a8'
const control='860acd60d7d8ad60de8013b35a7edac089d2f03b3a04cce881e9fcf576c12dd4'
const axis={base:'shared',axis:'flank'}

export function checkPrefix(policy,menus){
  const decisions=[],ballots=[]
  const choose=gate(policy,decisions),candidate=player(policy,axis,ballots)
  for(const [at,{kind,plans,choice,offset}] of menus.entries()){
    assert.equal(choice,0,'Expected natural prefix')
    const proposal=candidate(kind,plans,0),pick=choose(kind,plans,0)
    if(proposal===0){
      assert.equal(pick,0)
      assert.equal(decisions.length,0)
      continue
    }
    const {mode,role,ballots:{shared}}=ballots.at(-1)
    const city=!!plans[0].x.city,accepted=city&&role==='axis'&&shared===0
    assert.equal(pick,accepted?proposal:0)
    assert.deepEqual(decisions,[{kind,mode,city,shared,proposed:proposal,choice:pick,accepted}])
    return {at,offset,...decisions[0]}
  }
  return null
}

export function verifyGate(){
  const cfg=json('relay/transfer/config'),book=json('relay/transfer/summary')
  const controllers=json('campaign/control/config'),policy=json('reactive/public/policy')
  assert.equal(digest(book),transfer,'Changed development outcomes')
  assert.equal(book.key,digest(cfg))
  assert.equal(cfg.panel,digest(json('relay/panel/dev/summary')))
  assert.equal(control,digest(controllers),'Changed control assignments')
  assert.equal(controllers.policy,digest(policy))
  assert.deepEqual(cfg.programs.base,{base:'base'})
  assert.deepEqual(cfg.programs.sharedAxis,axis)
  assert.equal(cfg.tasks.length,24)
  const games=[],decisions=[]
  for(const [k,{stage,...task}] of cfg.tasks.entries()){
    const {i,players,seat}=task
    assert.ok(stage===0&&i===k&&players===2+i%3&&seat===Math.floor(i/3)%players)
    const {data,hash}=JSON.parse(gunzipSync(read('campaign/control/games/'+i+'-'+seat+'.json.gz')))
    assert.equal(hash,digest([control,task,data]))
    const {trace,menus,combat}=data.base
    const rows=book.games.filter(g=>g.i===i)
    function arm(name){
      const options=rows.filter(g=>g.arm===name)
      assert.equal(options.length,1)
      const g=options[0]
      assert.ok(g.stage===stage&&g.seat===seat&&g.players===players&&g.combat===combat&&g.stream===0)
      assert.deepEqual(g.program,cfg.programs[name])
      return g
    }
    const base=arm('base'),candidate=arm('sharedAxis')
    assert.equal(base.hash,digest(trace.map(a=>JSON.stringify(a)+'\n').join('')))
    assert.equal(base.win,data.base.win)
    assert.equal(base.edits,0)
    const decision=checkPrefix(policy,menus)
    assert.equal(candidate.edits>0,!!decision,'Unexpected first divergence')
    if(!decision)assert.equal(base.hash,candidate.hash)
    const selected=decision?.accepted?candidate:base
    games.push(base,candidate,{...selected,arm:'gate'})
    decisions.push({i,players,decision,win:selected.win,baseline:base.win,hash:selected.hash})
  }
  const report=distribution(games)
  const {arms,vsBase}=report.all
  const summary={maps:decisions.length,accepted:decisions.filter(t=>t.decision?.accepted).length,
    unchanged:decisions.filter(t=>!t.decision).length,
    wins:{base:arms.base.wins,sharedAxis:arms.sharedAxis.wins,gate:arms.gate.wins},
    gained:vsBase.gate.gained,lost:vsBase.gate.lost,deltaPP:vsBase.gate.deltaPP,ci95PP:vsBase.gate.ci95PP}
  return {summary,decisions,report}
}
if(import.meta.main)console.log(JSON.stringify(verifyGate().summary))
