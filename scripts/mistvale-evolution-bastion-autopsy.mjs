// Retrospective only. Replay the untouched archived games rather than the
// best partial search branches. No controller or search runs here.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {load,previous} from './mistvale-evolution-bastion-garrison.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'

const revision=version([import.meta.url,'mistvale-free-for-all.mjs','mistvale-v138-ffa.mjs',
  ...['bastion-garrison','duty-hard','runtime','known-forts'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const count=(a,f)=>a.filter(f).length
function sketch(u){
  return u?{id:u.id,type:u.type,x:u.x,y:u.y,z:u.z??0,hp:u.hp}:null
}
export function replay(M,job){
  const {id,base,proof:{row:{seat,config}}}=job
  const {trace}=base,players=config.races.length
  assert.equal(config.victory,'eliminate')
  assert.equal(traceHash(trace),base.hash)
  const g=open(config),s=g.s,seen=new Set(),items=new Map()
  const owner=u=>u&&u.side>=0&&!u.guard?(u.side+g.side)%players:null
  const units=()=>s.units.filter(u=>u.hp>0&&owner(u)===seat)
  const leader=units().find(u=>u.type==='leader')
  const chief=leader.id
  const events=[],strikes=[],turns=[]
  let orphan=false,first=null,lastEnd=null,death=null,elimination=null,turn=0
  let targetAttacks=0,foeAttacks=0,ownAttacks=0,afterAttacks=0
  try{
    assert.equal(s.rng>>>0,base.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),base.terrain)
    for(const [offset,[k,round,a]] of trace.entries()){
      assert.equal(g.side,k)
      assert.equal(s.round,round)
      assert.equal(s.phase,'playing')
      if(!seen.has(k)){
        const v=g.view()
        v.config.seed=0
        M.wildUnits(v)
        seen.add(k)
      }
      if(!orphan&&!s.units.some(t=>!t.side&&t.type==='leader')){
        orphan=true
        g.remnantTurns[k]++
        if(k===seat)turns.push({round,offset,n:units().length})
      }
      if(a.kind==='use'){
        if(!items.has(a.id))items.set(a.id,[])
        items.get(a.id).push(a.item)
      }
      const before=units(),u=before.find(t=>t.id===chief),hp=u?.hp
      const attack=a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack'
      const attacker=attack?s.units.find(t=>t.id===a.id):null
      const victim=attack?s.units.find(t=>t.id===a.target):null
      const side=owner(victim)
      const outgoing=k===seat&&attack&&side!==null&&side!==seat
      const incoming=k!==seat&&attack&&side===seat
      if(k===seat&&u&&a.kind==='end'){
        lastEnd={offset,round,lord:sketch(u),free:!u.acted&&u.mp>0,mp:u.mp,n:before.length}
      }
      // Snapshot physical seats and unit objects before act() can rotate
      // the active player, remove casualties or replace the hero vault.
      const detail=()=>({offset,turn,round,k,order:a,actor:sketch(attacker),target:sketch(victim),
        items:items.get(a.id)?.slice()??[]})
      const record=(incoming||outgoing||u||before.length===1)?detail():null
      if(incoming||outgoing){
        first??=record
        if(incoming)foeAttacks++
        if(outgoing){ownAttacks++;if(death)afterAttacks++}
        if(incoming&&a.target===chief){targetAttacks++;strikes.push(record)}
      }
      const adjacent=u?before.filter(t=>t.id!==chief&&M.distance(t,u)===1):[]
      const cover=adjacent.filter(t=>['line','armor'].includes(M.formation(t))).length
      const enemies=attacker&&k!==seat?s.units.filter(t=>owner(t)===k&&t.hp>0).length:null
      const lord=sketch(u)
      g.act(a)
      const after=units(),alive=after.find(t=>t.id===chief)
      if(u&&(!alive||alive.hp<hp)){
        const cause=!attack?'world':a.id===chief?'counter':a.target===chief?'direct':'collateral'
        events.push({offset,round,k,turn,cause,damage:hp-(alive?.hp??0)})
        if(!alive){
          assert.ok(!death)
          const team=after.map(sketch)
          death={...record,cause,lord,lastEnd,enemies,adjacent:adjacent.length,cover,
            priorOutgoing:ownAttacks-Number(outgoing),priorIncoming:foeAttacks-Number(incoming),
            targeted:targetAttacks,firstOrder:first?.offset===offset,firstTurn:first?.turn===turn,
            firstEnemyTurn:first?.turn===turn&&first.k!==seat,
            remaining:team.length,hp:team.reduce((sum,t)=>sum+t.hp,0),team}
        }
      }
      if(before.length&&!after.length){
        assert.ok(!elimination)
        elimination={...(record??{offset,turn,round,k,order:a}),remainingBefore:before.length}
      }
      if(a.kind==='end'||g.side!==k){items.clear();orphan=false;turn++}
    }
    assert.notEqual(s.phase,'playing')
    assert.deepEqual(g.result(),base.result)
    const result=g.result()
    assert.equal(turns.length,result.remnantTurns[seat])
    assert.ok(death&&elimination&&result.outAt[seat]!==null)
    return {id,seat,players,mode:config.mode,rival:job.proof.row.rival,hash:base.hash,
      first,death,elimination,events,strikes,turns,afterAttacks,ownAttacks,foeAttacks,
      outAt:result.outAt[seat],winner:result.winner,rounds:result.rounds}
  }finally{g.dispose()}
}

const dist=(rows,f)=>Object.fromEntries(Object.entries(Object.groupBy(rows,f)).map(([k,a])=>[k,a.length]))
const median=xs=>{
  const a=xs.toSorted((x,y)=>x-y)
  return (a[Math.floor(a.length/2)]+a[Math.floor((a.length-1)/2)])/2
}
export function summarize(rows){
  const n=f=>count(rows,f)
  return {count:rows.length,death:dist(rows,t=>t.death.round),median:median(rows.map(t=>t.death.round)),
    cause:dist(rows,t=>t.death.cause),lethalCommand:dist(rows,t=>t.death.order.kind),
    firstEnemy:n(t=>t.first&&t.first.k!==t.seat),firstTargetsLord:n(t=>t.first?.order.target===t.death.lord.id),
    firstOrderKills:n(t=>t.death.firstOrder),firstEnemyTurnKills:n(t=>t.death.firstEnemyTurn),
    noPriorOwnAttack:n(t=>!t.death.priorOutgoing),bothAttacked:n(t=>t.death.priorIncoming&&t.death.priorOutgoing),
    medianPriorOwn:median(rows.map(t=>t.death.priorOutgoing)),
    medianPriorEnemy:median(rows.map(t=>t.death.priorIncoming)),
    deathDelay:dist(rows,t=>t.first?t.death.round-t.first.round:'none'),
    medianDelay:median(rows.filter(t=>t.first).map(t=>t.death.round-t.first.round)),
    left:dist(rows,t=>t.death.remaining),medianLeft:median(rows.map(t=>t.death.remaining)),
    medianAfterHP:median(rows.map(t=>t.death.hp)),
    freeBeforeLoss:n(t=>t.death.lastEnd?.free),adjacentShield:n(t=>t.death.cover>0),
    killerWon:n(t=>t.death.k===t.winner),eliminatedByWinner:n(t=>t.elimination.k===t.winner),
    lethalItems:dist(rows.flatMap(t=>t.death.items),x=>x),
    remnants:dist(rows,t=>t.turns.length),enteredRemnant:n(t=>t.turns.length>0),
    foughtAfterLoss:n(t=>t.afterAttacks>0),medianRemnant:median(rows.map(t=>t.turns.length)),
    survivorsAtNextTurn:dist(rows,t=>t.turns[0]?.n??0),outAt:dist(rows,t=>t.outAt)}
}
export function report(verify=false){
  const prior=load(previous),db=hard(),excluded=['1-92','2-76']
  assert.deepEqual(db.rows.map(t=>t.id),prior.ids)
  const remaining=prior.remaining.filter(t=>!excluded.includes(t))
  assert.equal(remaining.length,38)
  const jobs=db.rows.filter(t=>remaining.includes(t.id)&&t.proof.row.config.victory==='eliminate')
  assert.equal(jobs.length,28)
  const plan={revision,previous,hard:db.key,excluded,tasks:jobs.map(t=>[t.id,digest(t.proof),t.base.hash])}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/bastion-autopsy',key)
  const M=runtime(),restore=installKnownForts(M)
  try{
    const rows=jobs.map(t=>replay(M,t)),summary={key,hash:digest(rows),...summarize(rows)}
    for(const [k,v] of Object.entries({plan,rows,summary}))write(dir,k,v,verify)
    return {dir,summary}
  }finally{restore()}
}
if(import.meta.main)console.log(JSON.stringify(report(process.argv.includes('--verify'))))
