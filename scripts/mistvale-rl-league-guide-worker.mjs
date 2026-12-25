// Worker of round 9 (mistvale_rl_league_guide.py). One JSON request per line
// on stdin, one JSON reply per line on stdout.
//
// So far a seat had to play every opening ahead to know what it is worth. Here
// it asks a network first, which has learned that from thousands of other
// seats, and plays only the openings that look promising. That leaves time for
// a longer menu.
//
// Requests:
//   probe  one seat of a map plays some openings ahead, each once or twice:
//          what the network learns from.
//   guide  one seat chooses its opening in several ways. They share their
//          playouts, so that a playout that two ways ask for is played once.
//   think, games  as in round 8, whose worker they come from.
// `map` is the record of a map, `value` the network that judges a board, and
// `worth` the one that judges the openings before anything is played.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {draw,guided,longer,narrow,wider} from './mistvale-rl-league-choice.mjs'
import {reader} from './mistvale-rl-league-worth.mjs'
import {games,think} from './mistvale-rl-league-cast-worker.mjs'
import {about,network,serve,session,sheet} from './mistvale-rl-league-player-worker.mjs'

const known=new Map()
// The network of the openings in a file, checked against the sum that the driver has noted.
function judge({path,sha256}){
  if(!known.has(sha256)){
    const data=readFileSync(path)
    assert.equal(createHash('sha256').update(data).digest('hex'),sha256,'Another network than expected: '+path)
    known.set(sha256,reader(JSON.parse(data)))
  }
  return known.get(sha256)
}

// Every seat plays v13.12 and its usual opening. `words`: one random number for each further opening of the longer menu.
export function probe(rt,{j,seat,map,value,look,words,streams}){
  const t=session(rt,map,seat),read=network(value)
  try{
    const usual=t.shoal,menu=longer(t.menu,t.group),first=[...new Set(['base',usual])]
    const options=[...first,...draw(menu.filter(o=>!first.includes(o)),words.slice(first.length))],plays=sheet()
    for(const [d,stream] of streams.entries())for(const o of options)plays.add(o,d,t.think(o,stream,{look,read}))
    return {...about(t,map,j,seat),menu,options,usual,streams,plays:plays.plays(options)}
  }finally{t.close()}
}

// `ways`: name -> {steps} for the choice that the network guides, or {steps, bonus} for the one of the web game, which
// only knows the shorter menu.
export function guide(rt,{j,seat,map,value,worth,look,streams,ratio,ways}){
  const t=session(rt,map,seat),read=network(value)
  try{
    const usual=t.shoal,options=longer(t.menu,t.group),short=[...t.menu,...wider(t.group)],found=new Map(),plays=sheet()
    const prior=judge(worth)(map.config,seat,options,usual),picks={},used={}
    for(const [way,{steps,bonus}] of Object.entries(ways)){
      const asked=new Set(),play=(o,d)=>{
        const key=o+'|'+d
        asked.add(key)
        if(!found.has(key)){
          found.set(key,t.think(o,streams[d],{look,read}))
          plays.add(o,d,found.get(key))
        }
        return found.get(key)
      }
      picks[way]=bonus===undefined?guided({options,prior,steps,ratio},play).pick:
        narrow({options:short,usual,steps,bonus},play)
      used[way]=asked.size
    }
    return {...about(t,map,j,seat),options,short:short.length,usual,streams,prior,picks,used,plays:plays.plays(options)}
  }finally{t.close()}
}

if(import.meta.main)await serve({probe,guide,think,games},{guide:1})
