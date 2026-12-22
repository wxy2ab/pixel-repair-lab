// Playout worker of round 5 (mistvale_rl_league_playouts.py). One JSON request
// per line on stdin, one JSON reply per line on stdout, as the game worker of
// the league (mistvale-rl-league-worker.mjs).
//
// The question is what a player gains that picks its whole plan by playing the
// game out. One seat is under study, every other seat is v13.12. Two decisions:
//
//   opening  round 1. The options are the opening routes that the archive has
//            for this kind of map. `base` is v13.12 itself. After the choice
//            the controller of the route plays the seat to the end.
//   middle   the first time v13.12 picks a strategic plan in a given round or
//            later. The options are the plans that v13.12 weighs there. The
//            seat takes the plan once, and every later choice is again its own.
//
// Requests:
//   game     one complete game with a route on one seat.
//   measure  every option under the dice streams `first`. The option that won
//            most often is the pick. Then the pick and the usual choice under
//            the streams `second`, which played no part in the pick, so their
//            win rates compare the two without a bias. The usual choice is the
//            route of Shoal or the plan of v13.12.
//   release  the published Shoal player on each seat of a map in turn, with
//            the dice of the map, and v13.12 on every seat as the control.
//
// A playout knows what the player could not know: the hidden part of the board
// and that every rival is v13.12. Its gain is an upper bound for a player that
// has to guess both. New dice change the combat rolls and the supplies that
// appear later. What the engine derives from the map seed stays the same in
// every playout: the heroes on offer, the wild camps and the target of a few
// skills.
import assert from 'node:assert/strict'
import {createInterface} from 'node:readline'
import {gzipSync} from 'node:zlib'
import {runtime,release as shoal} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {actor,menu} from './mistvale-evolution-inlet-grid.mjs'
import {scene} from './mistvale-evolution-inlet-shoal-meter.mjs'
import {pick as shoalPick} from './mistvale-evolution-inlet-shoal-player.mjs'
import {launch} from './mistvale-evolution-inlet-shoal-web-policy.mjs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {mapAt} from './mistvale-rl-arena.mjs'
import {ledger,boardFields,seatFields} from './mistvale-rl-league-ledger.mjs'

// The columns of one row of `plays`. `option` and `salt` are indexes into the lists of the reply. `stage` is 1
// for the dice of the pick and 2 for the others. `out` is the round in which the seat left the game.
export const playFields=Object.freeze(['option','stage','salt','win','winner','rounds','reason','out','hash','ms'])
// The columns in front of the board record: index of the playout (-1 for the decision itself), rounds since the
// decision, milliseconds since the playout began.
export const markFields=Object.freeze(['play','after','ms'])
// The published dispatcher as it is, rather than one of the routes it chooses from.
export const RELEASE='shoal'
const STOP=Symbol('decision')
const salted=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff

// One open game with one seat under study. `m` is a map record of the bank: config, terrain, players and seats.
export function session(rt,m,seat,marks=[]){
  const {M,mask,weights}=rt,group=domain(m.config)
  assert.ok(m.seats.includes(seat),'Invalid seat')
  assert.ok(marks.every(h=>Number.isInteger(h)&&h>0),'Invalid marks')
  const g=open(m.config),view=g.view,rows=[]
  g.s.rng=g.s.rng>>>0
  assert.equal(digest(M.mapOf(view()).tiles),m.terrain,'Terrain differs from the registered map')
  g.view=()=>{const v=view();v.config.seed=0;return v}
  const start=g.snapshot()
  let memories
  const usual=k=>mask.wrap(v=>M.v1312Turn(v,{...M.v1312Model,memory:memories[k]}))
  // v13.12 with a hook at its choices. Without learned weights this controller is v13.12 (mistvale-v13-auto-policy).
  const hooked=decide=>mask.wrap(v=>M.v1313Turn(v,{memory:memories[seat],weights:empty(),
    decide:(kind,options,i)=>decide(kind,options,i,v)}))
  const table=mine=>m.seats.map(k=>k===seat?mine:usual(k))
  // Other dice for everything still to come. Salt 0 keeps the dice of the game.
  function roll(salt){
    assert.ok(salted(salt),'Invalid salt')
    if(!salt)return
    g.s.rng=(g.s.rng^salt)>>>0
    if(g.s.eco)g.s.eco.rng=(g.s.eco.rng^Math.imul(salt,0x9e3779b1))>>>0
  }
  const note=(index,after,ms)=>rows.push([index,after,ms,...ledger(M,g.s,m.config)])
  // From the current state to the end of the game. `before`: the commands that led here.
  function finish(players,before,from,index){
    const trace=before.slice(),began=performance.now()
    const r=play(g,players,(v,k)=>{
      const after=v.round-from
      if(k===seat&&marks.includes(after))note(index,after,performance.now()-began)
    },(v,k,a)=>trace.push([k,v.round,a]))
    return {win:+(r.winner===seat),winner:r.winner,rounds:r.rounds,reason:r.reason,out:r.outAt[seat],
      hash:traceHash(trace),ms:performance.now()-began}
  }
  // The seat plays one opening route, wired as in the archived route games.
  function route(arm){
    const base=v=>M.v1312Turn(v,{...M.v1312Model,memory:memories[seat]})
    if(arm==='base')return mask.wrap(base)
    const ctx={fallback:base,notify(){}},routes={player:weights.player,model:weights.selector}
    if(arm!==RELEASE)assert.ok(menu(group).includes(arm),'Unknown route '+arm)
    const turn=arm===RELEASE?launch(M,ctx,base,()=>{},weights,group):actor(group,arm,routes)(M,ctx,base,()=>{})
    return mask.wrap(checked(M,ctx,turn,()=>assert.fail('Invalid order')))
  }
  return {group,rows,note,
    get shoal(){return shoalPick(weights,scene(m.config,seat))},
    close:()=>g.dispose(),
    opening(arm,salt,index=0){
      g.restore(start)
      memories=m.seats.map(()=>({}))
      roll(salt)
      return finish(table(route(arm)),[],1,index)
    },
    // Back to the first view of the game, for the record of the opening decision.
    begin(){g.restore(start)},
    // v13.12 on every seat up to the first choice between plans that the seat makes in `round` or later.
    // Returns null when the seat never gets that far.
    descend(round){
      g.restore(start)
      memories=m.seats.map(()=>({}))
      const trace=[]
      let point=null,found=null
      const mine=hooked((kind,options,i,v)=>{
        if(kind!=='strategy'||v.round<round||options.length<2)return i
        found={round:v.round,usual:options[i].name,plans:options.map(o=>o.name),
          q:options.map(o=>o.q),x:Object.fromEntries(Object.entries(options[i].x)
            .filter(([k])=>!k.startsWith('choice_')&&k!=='parentValue'))}
        throw STOP
      })
      try{
        const r=play(g,table(v=>{
          if(v.round>=round)point={game:g.snapshot(),memories:structuredClone(memories),at:trace.length}
          return mine(v)
        }),undefined,(v,k,a)=>trace.push([k,v.round,a]))
        return {none:r.outAt[seat]!==null?'out':'over',rounds:r.rounds}
      }catch(e){if(e!==STOP)throw e}
      assert.ok(point&&trace.length===point.at,'The position of the decision has changed')
      const back=()=>{
        g.restore(point.game)
        memories=structuredClone(point.memories)
      }
      back()
      return {...found,play(plan,salt,index=0){
        back()
        roll(salt)
        let forced=plan
        const result=finish(table(hooked((kind,options,i)=>{
          if(kind!=='strategy'||forced===null)return i
          assert.deepEqual(options.map(o=>o.name),found.plans,'Other plans than at the decision')
          const at=found.plans.indexOf(forced)
          assert.ok(at>=0,'Unknown plan '+forced)
          forced=null
          return at
        })),trace,found.round,index)
        assert.equal(forced,null,'The plan was never chosen')
        return result
      }}
    }}
}

// The option with the most wins. A tie goes to the usual choice, then to the order of the options. A pick differs
// from the usual choice only when it won more often.
export function best(options,wins,usual){
  const top=Math.max(...wins)
  return [usual,...options].find(o=>wins[options.indexOf(o)]===top)
}

export function measure(rt,{kind,j,seat,round=1,first=[],second=[],also=[],marks=[]},m=mapAt(j)){
  assert.ok(['opening','middle'].includes(kind),'Invalid kind')
  assert.ok(Number.isInteger(round)&&round>=1&&[...first,...second].every(salted),'Invalid request')
  const began=performance.now(),t=session(rt,m,seat,marks)
  try{
    const about={kind,j,seat,target:round,players:m.players,group:t.group,mode:m.config.mode,fog:m.config.fog}
    let options,usual,at=1,run,more={}
    if(kind==='opening'){
      options=menu(t.group)
      usual=t.shoal
      run=t.opening
      t.begin()
    }else{
      const d=t.descend(round)
      if(d.none)return {...about,skipped:d.none,rounds:d.rounds}
      options=d.plans
      usual=d.usual
      at=d.round
      run=d.play
      more={q:d.q,x:d.x}
    }
    assert.ok(options.includes(usual),'The usual choice is not an option')
    t.note(-1,0,0)
    const prefix=performance.now()-began,salts=[...first,...second],plays=[]
    const one=(option,stage,d)=>{
      const r=run(option,salts[d],plays.length)
      plays.push([options.indexOf(option),stage,d,r.win,r.winner,r.rounds,r.reason,r.out,r.hash.slice(0,16),
        Math.round(r.ms)])
      return r.win
    }
    // One stream after the other, so that a slow spell of the machine meets every option alike.
    const wins=options.map(()=>0)
    for(const d of first.keys())for(const [i,o] of options.entries())wins[i]+=one(o,1,d)
    const pick=first.length?best(options,wins,usual):null
    const rivals=[...new Set([...(pick?[pick,usual]:[]),...also])]
    // When the pick is the usual choice there is nothing to compare.
    if(rivals.length>1||!pick)
      for(const d of second.keys())for(const o of rivals)one(o,2,first.length+d)
    const width=t.rows[0].length,data=new Float32Array(t.rows.length*width)
    for(const [i,row] of t.rows.entries())data.set(row,i*width)
    return {...about,round:at,options,usual,pick,wins,salts,first:first.length,plays,...more,
      prefix:Math.round(prefix),records:t.rows.length,width,
      data:gzipSync(Buffer.from(data.buffer,data.byteOffset,data.byteLength)).toString('base64')}
  }finally{t.close()}
}

export function release(rt,{j}){
  const m=mapAt(j),seats=[]
  let control=null
  for(const seat of m.seats){
    const t=session(rt,m,seat)
    try{
      control??=t.opening('base',0)
      // On a map where Shoal opens with `base` it is v13.12, and the game is the control.
      const own=t.shoal==='base'?null:t.opening(RELEASE,0)
      seats.push({seat,arm:t.shoal,win:+((own??control).winner===seat),base:+(control.winner===seat),
        same:!own||own.hash===control.hash,rounds:(own??control).rounds,reason:(own??control).reason})
    }finally{t.close()}
  }
  const {winner,rounds,reason,hash}=control
  return {j,players:m.players,group:domain(m.config),seats,control:{winner,rounds,reason,hash}}
}

export function game(rt,{j,seat=0,arm='base',salt=0}){
  const t=session(rt,mapAt(j),seat)
  try{return {j,seat,arm,salt,shoal:t.shoal,...t.opening(arm,salt)}}finally{t.close()}
}

const operations={game,measure,release}
if(import.meta.main){
  const rt=runtime()
  const send=x=>process.stdout.write(JSON.stringify(x)+'\n')
  // The engine may print. Keep stdout for replies only.
  console.log=console.error
  try{
    send({ready:true,playouts:1,shoal,boardFields,seatFields,markFields,playFields,pid:process.pid,
      node:process.version})
    for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})){
      if(!line.trim())continue
      const req=JSON.parse(line)
      if(req.op==='close')break
      try{
        assert.ok(Object.hasOwn(operations,req.op),'Unknown request')
        const began=performance.now(),stats=operations[req.op](rt,req)
        send({id:req.id,ok:true,stats:{...stats,total:Math.round(performance.now()-began),
          rss:Math.round(process.memoryUsage.rss()/1048576)}})
      }catch(e){send({id:req.id,ok:false,error:String(e?.stack??e)})}
    }
  }finally{rt.close()}
}
