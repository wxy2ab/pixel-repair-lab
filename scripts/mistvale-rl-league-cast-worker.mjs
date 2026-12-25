// Worker of round 8 (mistvale_rl_league_cast.py). One JSON request per line
// on stdin, one JSON reply per line on stdout.
//
// In all rounds before, every rival was v13.12, in the real games as well as
// in the head of the seat that thought its openings through. Here the rivals
// play other openings and other styles, and a seat can expect that.
//
// Requests:
//   think  one seat of a map plays its openings ahead and takes one. The rivals
//          in its playouts are v13.12, or they have other openings under every
//          dice stream, drawn from the menu.
//   games  real games on one map under the same dice. Every seat has an opening.
// `map` is the record of a map that the bank does not have.
import {mapAt} from './mistvale-rl-arena.mjs'
import {draw,narrow,wider} from './mistvale-rl-league-choice.mjs'
import {about,network,serve,session,sheet} from './mistvale-rl-league-player-worker.mjs'

// `words`: for every seat one random number per dice stream, or null if all rivals are v13.12. `from`: what the rivals
// draw from, by default the menu of the seat, since all seats of a map have the same one.
export function think(rt,{j,seat,target,map,value,look,steps,bonus,streams,words=null,from}){
  const m=map??mapAt(j),t=session(rt,m,seat),read=network(value)
  try{
    const usual=t.shoal,options=[...t.menu,...wider(t.group)],plays=sheet()
    // The rivals under each stream are the same for all openings, or the openings could not be compared.
    const lines=words&&m.seats.map(k=>k===seat?streams.map(()=>null):draw(from??options,words[k]))
    const casts=lines&&streams.map((_,d)=>lines.map(line=>line[d]))
    const pick=narrow({options,usual,steps,bonus},(o,d)=>{
      const r=t.think(o,streams[d],{look,read,cast:casts?.[d]})
      plays.add(o,d,r)
      return r
    })
    return {...about(t,m,j,seat),target,options,usual,streams,casts,pick,plays:plays.plays(options)}
  }finally{t.close()}
}

// `tables`: [seat, opening of seat 0, opening of seat 1, ...]. The game stops as soon as that seat is out of it, since
// nobody asks for more. With -1 it goes on to its end. A row is [how, winner, round, hash, ms].
export function games(rt,{j,target,map,salt,tables}){
  const m=map??mapAt(j),sessions=new Map()
  const at=seat=>{
    if(!sessions.has(seat))sessions.set(seat,session(rt,m,seat))
    return sessions.get(seat)
  }
  try{
    const rows=tables.map(([seat,...cast])=>{
      const k=Math.max(seat,0),r=at(k).real(cast[k],salt,{cast,whole:seat<0})
      return [r.how,r.winner,r.at,r.hash.slice(0,16),Math.round(r.ms)]
    })
    return {j,seat:0,target,salt,tables,rows}
  }finally{for(const t of sessions.values())t.close()}
}

if(import.meta.main)await serve({think,games},{cast:1})
