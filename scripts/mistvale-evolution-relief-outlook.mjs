// Frozen transfer check. Every seat already played the low-pressure plan.
// Estimate first, then recover labels by replay. No updates on development maps.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {root,version,packed} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {design} from './mistvale-evolution-relief-eval.mjs'
import {forecast,replay} from './mistvale-evolution-relief-reaction.mjs'
import {measured} from './mistvale-evolution-relief-axis-check-report.mjs'
import {strategy} from './mistvale-evolution-relief-axis.mjs'

const home=join(root,'training/mistvale/evolution/relief')
const train=join(home,'axis-check/d89c2ec9cfeb3922f0d6141be604b4fd461fa8835b55f4c73ef9fe507ff748b0/report/616c98464f71e3d0888668ac0772973b7f60f0cbb7ef97ce259f50ea3ee5bc0b')
const test=join(home,'clean-trial/a97c8f543dbd05ae5665c48637d7a70b7e0628d6667b1c9b867598ada8fabcaf')
const revision=version([import.meta.url,...['relief-axis','relief-axis-check-report','relief-reaction',
  'maneuver-intent-fit','tempo-direction'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const get=(path,name)=>read(join(path,name+'.json'))
const roles=['pressure','flank']

export function evaluate(rows){
  const values=rows.flatMap(t=>t.responses)
  const stats=xs=>{
    if(!xs.length)return {n:0}
    const mse=key=>xs.reduce((n,t)=>n+(t.prediction[key]-Number(t.label==='press'))**2,0)/xs.length
    return {n:xs.length,press:xs.filter(t=>t.label==='press').length,
      raw:mse('raw'),pooled:mse('pooled'),conditional:mse('conditional')}
  }
  return {maps:new Set(rows.map(t=>t.i)).size,seats:rows.length,assigned:rows.filter(t=>t.responses.length).length,
    total:stats(values),fourFullTurns:stats(values.filter(t=>t.turnsSeen===4)),
    ...Object.fromEntries(roles.map(k=>[k,stats(values.filter(t=>t.role===k))]))}
}
function inspect(M,config,seat,data,decision){
  const g=open(config),turns=[],shots=[]
  let first=true,remnant=false
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,data.combat)
    for(const [offset,[actor,round,a]] of data.trace.entries()){
      assert.ok(g.side===actor&&g.s.round===round)
      if(first)turns.push({actor,round,offset})
      if(!remnant&&!g.s.units.some(t=>!t.side&&t.type==='leader')){
        g.remnantTurns[actor]++
        remnant=true
      }
      if(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack'){
        const victim=g.s.units.find(t=>t.id===a.target)
        assert.ok(victim?.side>0)
        shots.push({offset,actor,round,from:{id:a.id},defender:(actor+victim.side)%config.sides,
          leader:victim.type==='leader'})
      }
      assert.ok(g.act(a))
      first=actor!==g.side||a.kind==='end'
      if(first)remnant=false
    }
    assert.deepEqual(g.result(),data.result)
    return measured(seat,config.sides,decision.round,decision.bids,turns,shots).responses
  }finally{g.dispose()}
}
export async function run(verify=false){
  const proof=get(test,'verified'),s=get(test,'summary'),panel=get(test,'rows')
  assert.deepEqual(proof,{key:digest(get(test,'plan')),hash:digest(s)})
  assert.equal(s.key,proof.key)
  assert.equal(s.hash,digest(panel))
  const source=get(train,'summary'),training=get(train,'rows'),frozen=get(train,'reaction')
  assert.equal(source.hash,digest(training))
  assert.equal(source.reaction,digest(frozen))
  assert.deepEqual(replay(training),frozen)
  const db=await design()
  assert.equal(get(test,'plan').maps,db.plan.maps)
  const model=frozen.model
  const plan={revision,development:proof,training:source.hash,model,
    test:'Only low-pressure policy, compare realized four-turn pressure on two ranked opponents. No selection or training.'}
  const key=digest(plan),dir=join(home,'outlook',key)
  const M=runtime(),undo=installKnownForts(M)
  const rows=[]
  try{
    for(const t of panel.filter(t=>t.method==='flank')){
      const {i,seat,players,terrain}=t
      const map=db.blocks.find(b=>b.i===i&&b.terrain===terrain)
      assert.ok(map&&map.players===players&&map.config.victory==='leaders')
      assert.ok(!training.some(r=>r.terrain===terrain))
      const {request,game}=packed(join(test,'games',i+'-'+seat+'.json.gz'))
      assert.equal(request,digest([proof.key,map,seat]))
      assert.equal(t.link,digest([request,game]))
      const decision=game.log.find(o=>o.assignment!=null)
      const row={i,seat,players,terrain,responses:[]}
      if(decision){
        const {assignment,bids,round}=decision
        assert.equal(assignment,strategy(bids,'flank').side)
        const predicted=forecast(model,bids).table.flank
        const results=inspect(M,map.config,seat,game.data,decision)
        row.round=round
        row.responses=roles.map(role=>({role,prediction:predicted[role],...results[role]}))
      }
      rows.push(row)
    }
  }finally{undo()}
  assert.equal(rows.length,84)
  const summary={key,hash:digest(rows),all:evaluate(rows),
    byPlayers:[3,4].map(players=>({players,...evaluate(rows.filter(t=>t.players===players))}))}
  write(dir,'plan',plan,verify)
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify(summary))
}
if(import.meta.main)await run(process.argv.includes('--verify'))
