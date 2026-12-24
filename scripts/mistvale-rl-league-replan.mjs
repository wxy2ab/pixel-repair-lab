// The middle of the player of round 7: a seat that thinks its strategic plan
// over (training/mistvale/evolution/INLET-RL-LEAGUE-ROUND7.md).
//
// v13.12 chooses between strategic plans for the first time in round 5. The
// seat stops there. It guesses what it cannot see, as in round 6
// (mistvale-rl-league-guess.mjs), plays every plan ahead on such boards and
// takes the best one. After that v13.12 goes on by itself.
//
// An opening keeps its thoughts in closures, which nobody can copy. So every
// playout goes through the game once more, from the first round to the
// decision. There the hidden part of the board, the thoughts of the rivals and
// the dice are replaced by what the seat has made up. Of the game itself its
// controller has only been shown what the seat can see.
import assert from 'node:assert/strict'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {guess} from './mistvale-rl-league-guess.mjs'
import {session} from './mistvale-rl-league-player-worker.mjs'

const HERE=Symbol('here')

// The session of round 6 for one seat of a match, and what the change of plan needs on top of it.
export function mind(rt,m,seat){
  const {M}=rt,held=m.seats.map(()=>null)       // the memory with which each rival has moved last
  // What is to happen in the game that is being played:
  //   turn(round)         the seat is about to move, and has not looked at the board yet
  //   look(view)          the seat looks at the board
  //   choose(plans,usual) v13.12 chooses between plans for the seat. Returns one of the names.
  //   minds               memories with which the rivals go on
  let hooks={},began=0
  const hooked=(v,model)=>M.v1313Turn(v,{...model,decide(what,options,i){
    i=model.decide?.(what,options,i)??i
    if(what!=='strategy'||!hooks.choose)return i
    const names=options.map(o=>o.name),at=names.indexOf(hooks.choose(names,names[i]))
    assert.ok(at>=0,'No such plan')
    return at
  }})
  // The engine as the session sees it. Without learned weights v1313Turn is v13.12, as in the session itself.
  const engine=Object.assign(Object.create(M),{v1313Turn:hooked,v1312Turn(v,model){
    if(v.seat===seat)return hooks.choose?hooked(v,{memory:model.memory,weights:empty()}):M.v1312Turn(v,model)
    return M.v1312Turn(v,{...model,memory:held[v.seat]=hooks.minds?.[v.seat]??model.memory})
  }})
  const t=session({...rt,M:engine},m,seat),{g}=t,view=g.view
  g.view=()=>{
    if(g.side!==seat)return view()
    if(g.s.round!==began){
      began=g.s.round
      hooks.turn?.(began)
    }
    const v=view()
    hooks.look?.(v)
    return v
  }
  // Plays a game with these hooks. One of them may end it by throwing HERE. Then there is no result.
  function under(given,play){
    hooks=given
    began=0
    held.fill(null)
    try{return play()}
    catch(e){if(e!==HERE)throw e;return null}
    finally{hooks={}}
  }

  // A game from the first round on with dice of its own, as the seat would play it, and v13.12 on the rivals. Returns
  // the last checkpoint, for each rival the last one in which it is still there, and how far all of them have come.
  function rehearse({arm,round,rivals},stream){
    const last=m.seats.map(()=>null)
    let now
    under({turn(r){
      now=g.snapshot()
      now.memories=structuredClone(held)
      for(const k of m.seats)if(now.outAt[k]===null)last[k]=now
      if(r===round)throw HERE
    }},()=>t.think(arm,stream,{}))
    return {last,now,near:Math.min(...rivals.map(k=>last[k].s.round))}
  }

  return {...t,
    // The game with an opening up to the turn in which the seat chooses between plans for the first time. Null when it
    // has not come to that by the end of round `latest`. Two decisions with the same `key` have looked the same to the
    // seat from the first round on.
    decision(arm,salt,latest=Infinity){
      let turn,found=null,key=''
      under({
        turn(round){
          if(round>latest)throw HERE
          turn={round,point:g.snapshot()}
        },
        look(v){key=digest([key,v])},
        choose(plans,usual){
          found={arm,salt,...turn,plans,usual,key}
          throw HERE
        }
      },()=>t.real(arm,salt,{}))
      if(!found)return null
      g.restore(found.point)
      return {...found,seen:digest(view()),rivals:m.seats.filter(k=>k!==seat&&found.point.outAt[k]===null)}
    },
    // The board of a decision as the seat may imagine it. A rehearsal that lost the seat or a rival too early is
    // replaced by the next one, if that got further. `near`: the round up to which all of them have been rehearsed.
    imagined(at,streams){
      let best=null
      for(const stream of streams){
        const next=rehearse(at,stream)
        if(!best||next.near>best.near)best=next
        if(best.near===at.round)break
      }
      const {last,now,near}=best,point=guess(M,{truth:at.point,last,now,start:t.start,seat})
      g.restore(point)
      assert.equal(digest(view()),at.seen,'The seat would see that this is not the game')
      return {point,near,minds:last.map((p,k)=>p?.memories[k]??{})}
    },
    // The game from a decision on with one of the plans, on an imagined board and under a dice stream. `took`: the plan
    // that the seat has really taken. It is another one if this board does not offer the plan, for example because the
    // opening has hired somebody else first. It is null when the seat was gone before.
    ahead(at,plan,world,stream,options){
      let took=null
      const r=under({
        turn(round){
          if(round!==at.round)return
          g.restore(world.point)
          hooks.minds=structuredClone(world.minds)
          t.imagine(stream)
        },
        choose:(plans,usual)=>took===null?took=plans.includes(plan)?plan:usual:usual
      },()=>t.real(at.arm,at.salt,{...options,from:at.round}))
      return {...r,took}
    },
    // The real game. With a plan the seat takes that one at its first choice.
    real(arm,salt,options={},plan=null){
      if(plan===null)return t.real(arm,salt,options)
      let free=true
      const r=under({choose(plans,usual){
        const mine=free?plan:usual
        free=false
        return mine
      }},()=>t.real(arm,salt,options))
      assert.ok(!free,'The seat had no choice')
      return r
    }}
}
