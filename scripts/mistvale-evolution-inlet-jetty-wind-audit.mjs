// Historical SEARCH only. Exact attacks are read from replayed events.
// The warning before a hostile turn is separately measured in the defender's
// visible state and cannot include the enemy bag or a hidden attacker.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as series} from './mistvale-evolution-inlet-shoal-series.mjs'
import {root as search} from './mistvale-evolution-inlet-harbor-pair-deadline-run.mjs'
import {explain} from './mistvale-evolution-inlet-harbor-pair-gap.mjs'
const eq=assert.deepEqual
const gap=join(home,'harbor-pair-gap','384a556630835628143b34b2499b704ed6553f039c105fd881a5e67641d10e89')
const archive=join(home,'variety','07bb9bea9c3973cd3d12dfb277e82bef8cc7b6458ba53d017a187b72ca11c1dc')
const revision=version([...sources('mistvale-evolution-inlet-jetty-wind-audit.mjs')])
function subjects(){
  const rows=get(gap,'rows'),q=get(gap,'summary'),chosen=[]
  let chain=digest(get(search,'seed')),j=0
  eq([digest(rows),rows.length],[q.rows,648])
  eq(get(search,'plan').split,'search')
  for(let page=1;page<=6;page++){
    const names=get(search,'closed-'+page),tape=packed(join(series,'block-'+page,'tapes.json.gz'))
    const x=get(join(search,'block-'+page),'rows')
    eq([names.source,names.phase,names.chain,names.hash],[digest(tape),'historical',chain,digest(x)])
    chain=digest(names)
    for(const [k,t] of tape.rows.entries()){
      eq(explain(t,x[k].calls.old),rows[j])
      if(rows[j].reason==='empty'&&!rows[j].won&&rows[j].players===2){
        const d=join(archive,String(t.i)),p=get(d,'plan'),map=p.map
        eq([p.split,map.players,map.i,map.terrain],['search',2,t.i,t.terrain])
        const {one,link,receipt}=verified(d,digest(p),map,null,'base'),data=one.data
        eq([terminal(data,t.seat),data.repairs,receipt.hash],[t.results.base,[],data.hash])
        chosen.push({page,map,seat:t.seat,data,link})
      }
      j++
    }
  }
  eq([j,chain,chosen.length,new Set(chosen.map(r=>r.map.i)).size],[648,q.chain,24,23])
  return chosen
}
const live=u=>u.hp>0&&!u.guard&&!u.transport&&!u.z
function reach(M,u){
  let n=M.stats(u).reach
  for(const k of M.abilities(u)){
    const f=M.skills[k]
    if(f.kind==='attack'&&M.skillPoints(u)>=f.spCost)n=Math.max(n,f.reach)
  }
  return n
}
function readyShot(M,s,victim){
  const lord=s.units.find(u=>u.id===victim)
  if(!lord||s.fog&&!M.explored(s,lord))return
  for(const u of s.units){
    if(u.side||u.acted||!live(u))continue
    if(M.preview(s,u.id,victim))return {id:u.id,type:u.type,kind:'attack'}
    for(const k of M.abilities(u))if(M.skills[k].kind==='attack'&&M.skillPreview(s,u.id,k,victim))
      return {id:u.id,type:u.type,kind:'skill',skill:k}
  }
}
function warning(M,v,lord){
  const chief=v.units.find(u=>u.id===lord)
  const near=v.units.filter(u=>!u.side&&live(u)&&u.id!==lord&&M.distance(u,chief)<=1)
  const visible=v.units.filter(u=>u.side&&live(u)&&(!v.fog||M.explored(v,u))).map(u=>{
    const gap=M.distance(u,chief),mp=M.stats(u).mp,r=reach(M,u)
    return {id:u.id,type:u.type,gap,mp,reach:r,minimum:Math.max(0,Math.ceil((gap-r)/Math.max(1,mp))-1)}
  })
  return {round:v.round,hp:chief.hp,gear:chief.gear??null,ward:chief.order==='ward',
    adjacent:near.length,walls:near.filter(u=>['armor','line'].includes(M.formation(u))).length,
    healers:near.filter(u=>M.stats(u).heal>0).length,visible}
}
function replay(M,item){
  const {page,map,seat,link,data}=item,g=open(map.config)
  try{
    eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles)],[data.combat,map.terrain])
    const lord=g.s.units.find(u=>u.side===seat&&u.type==='leader').id
    const turns=[],winds=[],strikes=[]
    let death=null,firstLegal=null,firstAny=null,firstOwnDamage=null,lastView=null,turn=null,orphan=false
    for(const [offset,[k,round,cmd]] of data.trace.entries()){
      eq([g.side,g.s.round],[k,round])
      // Native play accounts for orphaned turns outside game.act().
      if(!offset||data.trace[offset-1][0]!==k||data.trace[offset-1][1]!==round)orphan=false
      if(!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader')){
        orphan=true
        g.remnantTurns[k]++
      }
      const enemy=k!==seat
      const before=g.s.units.find(u=>u.id===lord)?.hp??0
      const hostile=enemy&&before>0
      if(before&&!enemy&&cmd.kind==='end')lastView=warning(M,g.view(),lord)
      if(hostile&&turn?.round!==round){
        turn={round,offset,old:before,view:lastView,winds:[],attacks:[]}
        turns.push(turn)
      }
      if(hostile&&!firstLegal){
        const hit=readyShot(M,g.s,lord)
        if(hit)firstLegal={round,offset,...hit,used:turn.winds.length}
      }
      const wind=hostile&&cmd.kind==='use'&&cmd.item==='tailwind'
      const stock=wind?g.s.bag.tailwind:0
      const refill=wind?g.s.units.filter(u=>!u.side&&live(u)&&!u.acted&&u.mp<M.stats(u).mp)
        .map(u=>({id:u.id,type:u.type,old:u.mp})):null
      const own=hostile&&(!firstAny||!firstOwnDamage)?new Set(g.s.units.filter(u=>u.side).map(u=>u.id)):null
      const actor=g.s.units.find(u=>u.id===cmd.id)?.type
      const events=g.act(cmd)
      assert.ok(events)
      const hp=g.s.units.find(u=>u.id===lord)?.hp??0
      if(wind){
        eq(g.s.bag.tailwind??0,stock-1)
        for(const u of refill)u.now=g.s.units.find(t=>t.id===u.id)?.mp
        const w={round,offset,stock,refill}
        winds.push(w);turn.winds.push(w)
      }
      if(hostile){
        const hits=events.filter(e=>e.id===cmd.id&&(e.kind==='strike'||e.kind==='skill'&&e.damage!==undefined))
        if(own){
          const incoming=hits.filter(e=>own.has(e.target))
          if(incoming.length)firstAny??={round,offset,actor,id:cmd.id,target:incoming[0].target}
          if(incoming.some(e=>e.damage>0))firstOwnDamage??={round,offset}
        }
        if(hits.some(e=>e.target===lord)){
          const hit={round,offset,kind:cmd.kind,id:cmd.id,type:actor,before,hp,used:turn.winds.length,
            refills:turn.winds.filter(w=>w.refill.some(u=>u.id===cmd.id&&u.now>u.old)).length}
          turn.attacks.push(hit);strikes.push(hit)
        }
      }
      if(before&&!hp){
        assert.ok(!death)
        death={round,offset,seat:k,command:cmd,before,attacker:actor??null}
      }
    }
    eq(g.result(),data.result)
    const last=death?.seat===1-seat?turn:null
    const burst=turns.filter(t=>t.winds.length>=2)
    return {i:map.i,seat,page,goal:map.config.victory,fog:map.config.fog,link,hash:data.hash,end:data.result.rounds,
      reason:data.result.reason,firstAny,firstOwnDamage,firstLegal,firstAttack:strikes[0]??null,
      firstDamage:strikes.find(s=>s.hp<s.before)??null,death,winds:winds.length,
      burst:burst.map(t=>[t.round,t.winds.length]),adjacent:winds.filter((w,j)=>w.offset===winds[j-1]?.offset+1).length,
      last:last&&{round:last.round,from:last.old,uses:last.winds.length,shots:last.attacks.length},
      turns:turns.filter(t=>t.winds.length||t.attacks.length||t===last||t.round===firstLegal?.round)}
  }finally{g.dispose()}
}
const count=(rows,f)=>rows.filter(f).length
const group=(rows,f)=>Object.fromEntries(Array.from(Map.groupBy(rows,f),([k,t])=>[k,t.length]))
function summary(rows){
  return {n:rows.length,dead:count(rows,t=>t.death),enemyKill:count(rows,t=>t.last),
    winds:group(rows,t=>t.winds),multi:count(rows,t=>t.burst.length),adjacent:count(rows,t=>t.adjacent),
    lethal:group(rows,t=>t.last?.uses??'other'),firstArmy:group(rows,t=>t.firstAny?.round??'none'),
    firstLegal:group(rows,t=>t.firstLegal?.round??'none'),firstAttack:group(rows,t=>t.firstAttack?.round??'none'),
    rapid:count(rows,t=>t.death?.round<=10),firstLethal:count(rows,t=>t.last&&t.firstAttack?.round===t.last.round)}
}
export function run(verify){
  const M=native(),undo=installKnownForts(M)
  try{
    const rows=subjects().map(t=>replay(M,t)),hash=digest(rows)
    const report={revision,split:'historical SEARCH only',hash,all:summary(rows),
      leaders:summary(rows.filter(t=>t.goal==='leaders')),eliminate:summary(rows.filter(t=>t.goal==='eliminate'))}
    const d=join(home,'jetty-wind-audit',digest(report))
    save(d,'rows',rows,verify);save(d,'summary',report,verify)
    console.log(d,JSON.stringify(report))
  }finally{undo()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  run(process.argv.includes('--verify'))
}
