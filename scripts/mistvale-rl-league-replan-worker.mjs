// Worker of round 7 (mistvale_rl_league_replan.py). One JSON request per line
// on stdin, one JSON reply per line on stdout.
//
// Round 6 left two things to put together. A seat can think its opening
// through with fewer playouts, and it gains once more when it thinks its plan
// over in round 5. Here both are one player. It meets the present one, which
// is the strongest level of the web game, on new maps.
//
// Requests:
//   compare one seat of a map. Both players think their openings through, on the
//           same playouts as far as both need them. For the real games of the new
//           one the seat also thinks its plan over. Then v13.12 and the players
//           play the real game under dice that no playout has used.
//   repeat  games and playouts that round 6 has recorded, and whether a seat that
//           is given its usual plan plays the same game.
//   blind   whether an imagined board depends on anything that the seat cannot see.
import assert from 'node:assert/strict'
import {isDeepStrictEqual as same} from 'node:util'
import {mapAt} from './mistvale-rl-arena.mjs'
import {choose,narrow,wider} from './mistvale-rl-league-choice.mjs'
import {about,network,pack,serve,sheet,width} from './mistvale-rl-league-player-worker.mjs'
import {mind} from './mistvale-rl-league-replan.mjs'

// The seat thinks a decision over. `worlds`: for each imagined board the dice streams of its rehearsals. `dice`: those
// of the playouts on it. `until`: the round in which the network judges them. If a board cannot be imagined the seat
// keeps its usual plan, as it would have to in a match. `error` says so.
function over(t,at,{steps,edge,until},worlds,dice,read){
  const made=[],near=[],waits=[],plays=sheet(),look=until-at.round
  let pick=at.usual,other=0,error=null
  try{
    pick=narrow({options:at.plans,usual:at.usual,steps,bonus:edge},(plan,b)=>{
      if(!made[b]){
        const began=performance.now()
        made[b]=t.imagined(at,worlds[b])
        near[b]=made[b].near
        waits[b]=Math.round(performance.now()-began)
      }
      const r=t.ahead(at,plan,made[b],dice[b],{look,read,marks:[look]})
      other+=r.took!==null&&r.took!==plan
      plays.add(plan,b,r)
      return r
    })
  }catch(e){error=String(e?.stack??e).slice(0,1000)}
  return {boards:plays.rows,row:{round:at.round,plans:at.plans,usual:at.usual,pick,near,waits,other,error,
    plays:plays.plays(at.plans)}}
}

export function compare(rt,{j,seat,value,look,first,second,keep,bonus,lean,plans,worlds,dice,score},m=mapAt(j)){
  const began=performance.now(),t=mind(rt,m,seat),read=network(value),spent=()=>Math.round(performance.now()-began)
  try{
    const usual=t.shoal,archived=t.menu,extra=wider(t.group),options=[...archived,...extra],streams=[...first,...second]
    const thought=sheet(),done=new Map()
    const think=(o,d)=>{
      const k=o+' '+d
      if(!done.has(k)){
        const r=t.think(o,streams[d],{look,read,marks:[look]})
        thought.add(o,d,r)
        done.set(k,r)
      }
      return done.get(k)
    }
    // The present player comes first: its playouts are the first `own` ones.
    const {finalists,picks}=choose({archived,extra,usual,dice:[first.length,second.length],keep,bonus},think)
    const own=done.size,deep=picks.wide,opening=narrow({options,usual,steps:lean,bonus},think),clock=[spent()]
    // Other dice often change nothing before round 5. The seat thinks once about games that have looked the same.
    const replans=[],boards=[],keys=[]
    const replan=score.map(salt=>{
      const at=t.decision(opening,salt,plans.latest)
      if(!at)return null
      if(!keys.includes(at.key)){
        const k=keys.push(at.key)-1,{row,boards:rows}=over(t,at,plans,worlds[k],dice[k],read)
        // The playouts of all decisions are counted through.
        const before=replans.reduce((a,r)=>a+r.plays.length,0)
        for(const [p,...x] of rows)boards.push([before+p,...x])
        replans.push(row)
      }
      return keys.indexOf(at.key)
    })
    clock.push(spent())
    const played=sheet(),marks=[look],changed=k=>k!==null&&replans[k].pick!==replans[k].usual
    const later=k=>opening+'>'+replans[k].pick
    for(const [d,salt] of score.entries()){
      for(const o of new Set(['base',deep,opening]))played.add(o,d,t.real(o,salt,{marks}))
      const k=replan[d]
      if(changed(k))played.add(later(k),d,t.real(opening,salt,{marks},replans[k].pick))
    }
    const arms=[...new Set(['base',deep,opening,...replan.filter(changed).map(later)])]
    return {...about(t,m,j,seat),options,archived:archived.length,usual,look,streams,score,finalists,picks,own,opening,
      thought:thought.plays(options),replans,replan,arms,played:played.plays(arms),clock:[...clock,spent()],
      width:width(m),data:{thought:pack(thought.rows),plans:pack(boards),played:pack(played.rows)}}
  }finally{t.close()}
}

export function repeat(rt,{j,seat,arm,salts,streams,look,value},m=mapAt(j)){
  const t=mind(rt,m,seat),read=network(value)
  const brief=({hash,how,chance,at,ms})=>({hash:hash.slice(0,16),how,chance,at,ms:Math.round(ms)})
  try{
    const games=salts.map(salt=>{
      const r=t.real(arm,salt),at=t.decision(arm,salt)
      return {...brief(r),round:at?.round??null,steady:!at||t.real(arm,salt,{},at.usual).hash===r.hash}
    })
    return {j,seat,arm,games,playouts:streams.map(s=>brief(t.think(arm,s,{look,read})))}
  }finally{t.close()}
}

// The game and an imagined board look the same to the seat but hide other things. Two boards that are imagined with
// the help of the same rehearsal must be equal, whichever of the two they started from.
export function blind(rt,{j,seat,arm,salt,streams:[one,two]},m=mapAt(j)){
  const t=mind(rt,m,seat)
  try{
    const at=t.decision(arm,salt)
    if(!at)return {j,seat,skipped:true}
    const {point}=t.imagined(at,[one]),[a,b]=[at.point,point].map(p=>t.imagined({...at,point:p},[two]).point)
    return {...about(t,m,j,seat),round:at.round,equal:same(a,b),apart:!same(at.point.s.units,point.s.units)}
  }finally{t.close()}
}

if(import.meta.main)await serve({compare,repeat,blind},{replan:1})
