// The openings that a seat thinks through in round 6, and how it picks one.
// Nothing here needs the engine: mistvale-rl-league-player-worker.mjs plays the
// openings, and the driver finds every pick once more from the stored playouts.
import assert from 'node:assert/strict'

// An opening is a name, or several joined by `+`. A route of the archive acts first in every turn and leaves the rest
// of the turn to the name on its right, at last to v13.12. `plan/x`: v13.12 with x as the first strategic plan of the
// seat, which it chooses in round 5 or as soon as the routes let it, if x is on offer there. `old/x`: the older
// controller x moves the seat until v13.12 takes over in round HANDOVER. So every opening ends in v13.12, which is
// what the value network has learned to expect. Two more kinds are only for rivals in round 8, who are to be strangers:
// `keep/x` goes back to the plan x at every choice of v13.12, `ever/x` is the older controller x to the end.
export const HANDOVER=12
export const plans=Object.freeze(['plan/reserve','plan/levy','plan/guard','plan/battery','plan/finish'])
export const older=Object.freeze(['old/v136','old/v13'])
// What the wider choice adds to the routes of the archive. Where the actions of a town are limited, the archive has two
// ways to recruit and two ways to build. They get along with each other.
export function wider(group){
  const pairs=['guild','line'].flatMap(a=>['caravan','foundry'].map(b=>a+'+'+b))
  return [...group.includes('/limited/')?pairs:[],...plans,...older]
}

// The best options first. The usual choice gets a bonus, since a playout is a rough judge. A tie goes to it as well,
// then to the order of the menu.
export function ranked(menu,mean,usual,bonus){
  const worth=o=>mean(o)+(o===usual?bonus:0)
  return menu.slice().sort((a,b)=>worth(b)-worth(a)||(b===usual)-(a===usual)||menu.indexOf(a)-menu.indexOf(b))
}
// The first `keep` of a ranking that have not led to the same games as one before them. `games` names the playouts of
// an option. More dice could not tell such twins apart.
export function distinct(order,games,keep){
  const seen=new Set()
  return order.filter(o=>!seen.has(games(o))&&seen.add(games(o))).slice(0,keep)
}

// How the seat chooses. `dice` counts the streams for every option and those that only the `keep` best ones get too.
//   1. The routes of the archive under the first streams, the best of them under all. The winner is one pick.
//   2. The `extra` options under the first streams, then the best of both lists under all. The best of everything that
//      was played under all streams is the other pick.
// `play(option,d)` thinks an option through under stream d and returns {chance,hash,...}.
export function choose({archived,extra,usual,dice:[first,second],keep,bonus},play){
  const options=[...archived,...extra],found=new Map(options.map(o=>[o,[]]))
  const early=Array.from({length:first},(_,d)=>d),all=Array.from({length:first+second},(_,d)=>d)
  assert.ok(archived.includes(usual)&&found.size===options.length,'Invalid menu')
  // One stream after the other, so that a slow spell of the machine meets every option alike.
  const think=(list,dice)=>{for(const d of dice)for(const o of list)found.get(o)[d]??=play(o,d)}
  const mean=dice=>o=>dice.reduce((a,d)=>a+found.get(o)[d].chance,0)/dice.length
  const games=o=>early.map(d=>found.get(o)[d].hash).join()
  const best=list=>distinct(ranked(list,mean(early),usual,bonus),games,keep)
  const top=list=>ranked(list,mean(all),usual,bonus)[0]
  const finalists={},picks={}
  think(archived,early)
  think(finalists.archived=best(archived),all)
  picks.archived=top(finalists.archived)
  think(extra,early)
  think(finalists.wide=best(options),all)
  picks.wide=top(options.filter(o=>found.get(o).length===all.length))
  return {options,finalists,picks}
}

// The thriftier way of round 7, for openings and for strategic plans. Each step [keep, dice] lets the `keep` best
// options stay in the race and plays them until they have had `dice` streams. The first step takes all options. The
// best one after the last step is the pick. A tie goes to the usual option, then to the order of the menu.
export function narrow({options,usual,steps,bonus},play){
  assert.ok(options.includes(usual)&&new Set(options).size===options.length,'Invalid menu')
  const found=new Map(options.map(o=>[o,[]]))
  let race=options,had=0
  const mean=o=>found.get(o).reduce((a,r)=>a+r.chance,0)/had
  const order=()=>ranked(options.filter(o=>race.includes(o)),mean,usual,bonus)
  for(const [keep,dice] of steps){
    if(had)race=distinct(order(),o=>found.get(o).map(r=>r.hash).join(),keep)
    if(race.length<2)break
    for(let d=had;d<dice;d++)for(const o of race)found.get(o)[d]=play(o,d)
    had=dice
  }
  return had?order()[0]:usual
}
// What a rival may do, one opening for every dice stream: a random draw from the menu that takes no opening twice.
// `words` are 32-bit numbers. The driver of round 8 draws once more from the same ones.
export function draw(menu,words){
  assert.ok(words.length<=menu.length,'More dice streams than openings')
  const left=[...menu]
  return words.map(w=>left.splice(Math.floor(w/2**32*left.length),1)[0])
}
