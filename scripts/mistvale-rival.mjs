// The rivals of the web game's 对手模式: the player of rounds 6 and 7
// (mistvale-rl-league-player-worker.mjs) for a browser.
//
// scripts/build-mistvale-rival.mjs packs this file and everything below it into
// games/mistvale/rival.js, which uses the engine that the page has loaded. The
// same script runs on the page, which holds the match, and in its workers,
// where the rivals think and play. So nothing here may touch a document, and
// everything that goes in or out of host() has to survive a message.
import {M} from './mistvale-v12x-runtime.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {remnant} from './mistvale-v136-forks.mjs'
import {reader} from './mistvale-rl-league-chances.mjs'
import {narrow,wider} from './mistvale-rl-league-choice.mjs'
import {session} from './mistvale-rl-league-player-worker.mjs'
import weights from '../training/mistvale/rival/shoal.json' with {type:'json'}
import network from '../training/mistvale/rival/value.json' with {type:'json'}

// A seat plays its openings 16 rounds ahead, with a small bonus for the one that it would take without thinking.
export const LOOK=16
export const BONUS=.05
// How the levels split eight dice streams, as steps of narrow(): [best openings that stay in the race, streams so far].
// In round 6 every opening had four of them and the best four all eight. For the longer menu round 7 found a second way
// that is as strong and needs a third less playouts.
export const STEPS=Object.freeze({archived:[[0,4],[4,8]],wide:[[0,2],[6,4],[3,8]]})

const table=config=>({config,seats:config.races.map((_,i)=>i)})

// What the rival in `seat` chooses from, and how. `most`: playouts that this takes, or fewer if two openings turn out to
// be one. `plain` is v13.12 without an opening.
export function plan(config,seat,level){
  if(level==='plain')return null
  const t=session({M,weights},table(config),seat)
  try{
    const options=[...t.menu,...level==='wide'?wider(t.group):[]],steps=STEPS[level],n=options.length
    const most=steps.reduce((sum,[keep,dice],i)=>sum+(i?Math.min(keep,n)*(dice-steps[i-1][1]):n*dice),0)
    return {options,usual:t.shoal,steps,bonus:BONUS,most}
  }finally{t.close()}
}

const WAIT=Symbol('wait')
// The race between the openings as far as the finished playouts allow. `done(option,d)` is the playout under stream d,
// or undefined. Returns {pick}, or {missing}: every playout that the current step still needs. The step asks for all of
// them before it looks at the first result, so the rule itself stays where it is, in narrow().
export function next(plan,done){
  const missing=[]
  try{return {pick:narrow(plan,(o,d)=>done(o,d)??(missing.push([o,d]),{get chance(){throw WAIT}}))}}
  catch(e){
    if(e!==WAIT)throw e
    return {missing}
  }
}
// The pick of a seat that has to stop thinking: the same race with one stream less, again and again, until the finished
// playouts are enough for it. Without any the seat takes its usual opening.
export function hasty(plan,done){
  const steps=plan.steps.map(step=>[...step])
  for(;;){
    const {pick}=next({...plan,steps},done)
    if(pick!==undefined)return pick
    if(--steps.at(-1)[1]<=(steps.at(-2)?.[1]??0))steps.pop()
  }
}

// The match itself, on the page. Every command goes through the hot-seat engine of the trials, whoever gives it. The
// page only sees the board of the player at the screen, whose army is side 0 there as in every other mode.
export function match({config,human,salt}){
  const t=session({M,weights},table(config),human),{g}=t,n=config.races.length
  t.roll(salt)
  const seen=(side,frame)=>side<0?side:(side+frame-human+n)%n
  return {
    get turn(){return g.side},
    get over(){return g.s.phase!=='playing'},
    result:()=>g.result(),
    point:()=>g.snapshot(),
    back:point=>g.restore(point),
    close:()=>t.close(),
    state(){
      const v=g.face(human),{outAt}=g.result()
      // The others may fight on or have won, but for this player the match is over.
      if(outAt[human]!==null&&v.reason!=='draw')Object.assign(v,{phase:'lost',reason:'fallen'})
      return v
    },
    // Carries out one command of the seat to move. Returns the events as this player would see them without fog, or
    // null if the rules forbid the command. In that case nothing has changed.
    act(a){
      if(g.s.phase!=='playing')return null
      const point=g.snapshot(),{outAt}=g.result()
      let events
      try{events=g.act(structuredClone(a))}
      catch(e){
        g.restore(point)
        if(!String(e?.message).startsWith('Illegal FFA command'))console.error(e)
        return null
      }
      const told=events.map(e=>{
        const frame=g.frame(e),v={...e}
        for(const k of ['side','home'])if(Number.isInteger(v[k]))v[k]=seen(v[k],frame)
        return v
      })
      // The engine is silent about an army that is beaten in its own turn. The page hears of every one, right after
      // the last blow.
      g.result().outAt.forEach((round,seat)=>{
        const side=seen(seat,0)
        if(round===null||outAt[seat]!==null||told.some(e=>e.kind==='rout'&&e.side===side))return
        told.splice(told.map(e=>e.kind).lastIndexOf('death')+1,0,{kind:'rout',side})
      })
      return told
    }
  }
}

// One turn of the seat to move, as in play() of mistvale-v138-ffa.mjs. With a `script` the recorded commands are
// carried out, whatever the player would do now, and a player that loses its thread is left alone until its next turn.
function turn(g,player,script=null){
  const {s}=g,k=g.side,commands=[],initial=g.view()
  let orphan=!initial.units.some(u=>!u.side&&u.type==='leader'),lost=false
  let driver=script&&!player?null:orphan?remnant():player(initial)
  if(orphan)g.remnantTurns[k]++
  for(let i=0;;i++){
    if(i>=512)throw Error('Unbounded turn of seat '+k)
    const v=i?g.view():initial
    let a
    if(script){
      if(!script.length)break
      if(driver&&!lost)try{driver.next(v)}catch{lost=true}
      a=script.shift()
    }else a=driver.next(v)
    g.act(a)
    commands.push(a)
    if(s.phase!=='playing'||k!==g.side||a.kind==='end')break
    if(!orphan&&!s.units.some(u=>!u.side&&u.type==='leader')){
      orphan=true
      g.remnantTurns[k]++
      if(driver)driver=remnant()
    }
  }
  return commands
}

// The rivals of one match, in a worker or, where a page cannot start one, on the page itself.
export function host({config,human,salt}){
  runtime(M)
  const undo=installKnownForts(M),mask=protectedView(M),rt={M,mask,weights},read=reader(network)
  const m=table(config),dreams=new Map(),players=new Map(),live=session(rt,m,human)
  const get=(map,k,make)=>{if(!map.has(k))map.set(k,make());return map.get(k)}
  // The controller of a rival for the whole match. It remembers its plans, so it exists only once.
  const player=(seat,arm)=>get(players,seat,()=>{
    const t=session(rt,m,seat)
    t.fresh()
    return {t,play:t.opening(arm)}
  }).play
  return {
    // One playout in the head of the rival in `seat`, who knows what a seat may know before round 1.
    think({seat,option,stream}){
      const {how,chance,at,hash}=get(dreams,seat,()=>session(rt,m,seat)).think(option,stream,{look:LOOK,read})
      return {how,chance,at,hash:hash.slice(0,16)}
    },
    // The commands of the rival who is to move at `point`, a snapshot of the match.
    turn({seat,arm,point}){
      const {g}=live
      g.restore({...point,s:{...point.s,ffaId:g.s.ffaId}})
      if(g.side!==seat)throw Error('It is not the turn of seat '+seat)
      return turn(g,player(seat,arm))
    },
    // Goes through a stored match, so that every rival knows again what it had in mind.
    resume({trace,arms}){
      const {g}=live,script=trace.slice()
      players.clear()
      g.restore(live.start)
      live.roll(salt)
      while(script.length&&g.s.phase==='playing'){
        const k=g.side
        turn(g,k===human||arms[k]===undefined?null:player(k,arms[k]),script)
      }
      return {round:g.s.round,left:script.length}
    },
    close(){
      for(const t of [live,...dreams.values(),...[...players.values()].map(p=>p.t)])t.close()
      mask.close()
      undo()
    }
  }
}

// The worker side of the protocol: {id,op,...} in, {id,ok,value|error} out. `open` starts a match.
export function serve(port){
  let rivals=null
  port.onmessage=({data:{id,op,...q}})=>{
    try{
      if(op==='open'){
        rivals?.close()
        rivals=host(q)
        port.postMessage({id,ok:true,value:null})
      }else port.postMessage({id,ok:true,value:rivals[op](q)})
    }catch(e){port.postMessage({id,ok:false,error:String(e?.stack??e)})}
  }
}
