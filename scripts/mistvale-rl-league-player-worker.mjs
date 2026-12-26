// Worker of round 6 (mistvale_rl_league_player.py). One JSON request per line
// on stdin, one JSON reply per line on stdout.
//
// Round 5 showed that a seat gains a lot when it plays its openings through
// before it takes one. Its playouts used the seed of the match, were played to
// the end, and in the middle of a game they knew the hidden armies. Here a
// playout may only use what the seat could know, and it stops after `look`
// rounds, where the value network says how the seat stands.
//
// Requests:
//   trial  one seat of a map. The seat thinks its openings through and picks
//          one, once from the routes of the archive and once from the wider
//          choice below. Then v13.12, the route of Shoal and both picks play
//          the real game under dice that no playout has used.
//   fast   the openings of a state of round 5, thought through with an older
//          and much faster controller on the rivals, or on every seat.
//   middle the plans of a state of round 5 in the middle of a game, thought
//          through on boards on which everything out of sight is guessed.
//   blind  whether such a board depends on anything that the seat cannot see.
//   game   one complete real game with an opening on one seat.
//   read   the chances that the value network gives to recorded boards.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {createInterface} from 'node:readline'
import {isDeepStrictEqual as same} from 'node:util'
import {gzipSync} from 'node:zlib'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {actor,menu} from './mistvale-evolution-inlet-grid.mjs'
import {scene} from './mistvale-evolution-inlet-shoal-meter.mjs'
import {pick as shoalPick} from './mistvale-evolution-inlet-shoal-player.mjs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {mapAt} from './mistvale-rl-arena.mjs'
import {ledger,boardFields,seatFields} from './mistvale-rl-league-ledger.mjs'
import {reader} from './mistvale-rl-league-chances.mjs'
import {guess} from './mistvale-rl-league-guess.mjs'
import {HANDOVER,plans,older,elders,styles,wider,choose} from './mistvale-rl-league-choice.mjs'
import '../games/mistvale/even-match.js'
import '../games/mistvale/supply-rules.js'

// The controller of the fast playouts. A turn costs it about a fifth of what v13.12 needs.
export const FAST='v134'
// The columns of one playout. `dice` is an index into the list of the request. `how`: the game was over (`end`), the
// seat was out of it (`out`), or the playout reached its look (`look`). `chance`: 1 or 0 when the game or the seat is
// over, otherwise what the network says, or null without a network. `at` is the round in which the playout stopped.
export const playFields=Object.freeze(['option','dice','how','chance','at','hash','ms'])
// The columns in front of a board record: index of the playout, rounds since the decision, milliseconds since the
// playout began.
export const markFields=Object.freeze(['play','after','ms'])
const CUT=Symbol('cut')
const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff

// One match with one seat under study. `m` is a map record of the bank: config, terrain, players and seats.
export function session(rt,m,seat){
  const {M,mask,weights}=rt,group=domain(m.config),n=m.seats.length
  assert.ok(m.seats.includes(seat),'Invalid seat')
  const g=open(m.config),view=g.view
  // Since round 9 the matches say that the shared troops of Dusk are as strong as Dawn's. Older ones do not.
  if(m.config.even)M.evenMatch(g.s)
  // Since 26 December 2026 a refill costs a troop its attack, and drill and gear are only to be had near a site.
  const {supply}=m.config
  if(supply)M.supplyRules(g.s)
  g.s.rng=g.s.rng>>>0
  assert.equal(digest(M.mapOf(view()).tiles),m.terrain,'Terrain differs from the registered map')
  g.view=()=>{const v=view();v.config.seed=0;return supply?M.hideRefills(v):v}
  const start=g.snapshot(),side=()=>(seat-g.s.seat+n)%n
  let memories
  const fresh=()=>{memories=m.seats.map(()=>({}))}
  // A player in a seat.
  const player=start=>supply?M.supplyPlayer(mask.wrap(start)):mask.wrap(start)
  // A turn of one of the published controllers with a memory of its own.
  const turn=(name,memory)=>v=>M[name+'Turn'](v,{...M[name+'Model'],memory})
  const rival=(k,name='v1312')=>player(v=>turn(name,memories[k])(v))
  // `cast`: the openings of the rivals by seat. Without one a rival is the controller `name` from the first round on.
  const table=(mine,name,cast)=>m.seats.map(k=>k===seat?mine:cast?.[k]?opening(cast[k],name,k):rival(k,name))
  // v13.12 with a hook at its choices. Without learned weights this controller is v13.12 (mistvale-v13-auto-policy).
  const hooked=(decide,k=seat)=>v=>M.v1313Turn(v,{memory:memories[k],weights:empty(),decide})

  // Other dice for the rest of the real game, as in round 5. Salt 0 keeps the dice of the match.
  function roll(salt){
    assert.ok(word(salt),'Invalid salt')
    if(!salt)return
    g.s.rng=(g.s.rng^salt)>>>0
    if(g.s.eco)g.s.eco.rng=(g.s.eco.rng^Math.imul(salt,0x9e3779b1))>>>0
  }
  // The dice of a playout in the head of the seat. It must not know the seed of the match, from which the engine
  // draws the heroes on offer, the hits of some skills and the first supplies. As in strategyFork of the engine all
  // of it is drawn anew. Supplies that the seat has seen stay where they are.
  function imagine(stream,fog=g.s.seat===seat?g.s.fog:start.vaults[seat].fog){
    assert.ok(word(stream),'Invalid dice stream')
    const {s}=g
    s.seed=s.rng=stream
    s.eco.rng=(stream^0xa3476be5)>>>0
    if(s.round===1){
      const seen=p=>M.explored({...s,fog},p)
      s.eco.caches=[...s.eco.caches.filter(seen),...M.openingCaches(s).caches.filter(p=>!seen(p))]
    }
  }
  // From the current state until the game or the seat is over, or until the seat is to move `look` rounds after
  // `from`. `marks`: rounds after `from` at which the board is recorded. `before`: the commands that led here.
  // `whole`: go on to the end of the game when the seat is out.
  function run(players,{from=1,look=null,marks=[],read=null,before=[],whole=false}={}){
    const trace=before.slice(),boards=[],began=performance.now(),spent=()=>performance.now()-began
    let how='end',chance=null
    const record=()=>ledger(M,g.s,m.config)
    const stop=(x,y)=>{how=x;chance=y;throw CUT}
    try{
      play(g,players,(v,k)=>{
        const after=v.round-from
        if(!whole&&!g.s.units.some(u=>u.side===side()))stop('out',0)
        if(k!==seat)return
        if(marks.includes(after))boards.push([after,spent(),...record()])
        // Rounded as it is stored, so that a reviewer finds the same picks.
        if(after===look)stop('look',read?Math.round(read(record())[seat]*1e6)/1e6:null)
      },(v,k,a)=>trace.push([k,v.round,a]))
      chance=+(g.winner===seat)
    }catch(e){if(e!==CUT)throw e}
    return {how,chance,at:g.s.round,winner:g.winner,hash:traceHash(trace),ms:spent(),boards}
  }
  // The controller of a seat for one opening. `name` is the controller that every opening falls back on.
  function opening(arm,name='v1312',k=seat){
    const parts=arm.split('+'),[how,plan]=/^(plan|keep)\//.test(parts.at(-1))?parts.pop().split('/'):[]
    let base=v=>turn(name,memories[k])(v),free=true
    if(plan){
      assert.ok(name==='v1312'&&plans.includes('plan/'+plan),'Only v13.12 has such plans')
      base=hooked((what,options,i)=>{
        if(what!=='strategy'||!free)return i
        free=how==='keep'
        const at=options.findIndex(o=>o.name===plan)
        return at<0?i:at
      },k)
    }
    if(['','base'].includes(parts.join()))return player(v=>base(v))
    const [kind,x]=parts[0].split('/')
    if(kind==='old'||kind==='ever'){
      assert.ok(kind==='ever'?M[x+'Turn']:older.includes(arm)||elders.includes(arm),'Unknown opening '+arm)
      const own={},[style,k]=kind==='old'&&styles[x]||[],first=style?v=>M[style](v,k):turn(x,own)
      return player(v=>kind==='ever'||v.round<HANDOVER?first(v):base(v))
    }
    const ctx={fallback:base,notify(){}},routes={player:weights.player,model:weights.selector}
    const driver=parts.reduceRight((next,route)=>{
      assert.ok(route!=='base'&&menu(group).includes(route),'Unknown route '+arm)
      return actor(group,route,routes)(M,ctx,next,()=>{})
    },base)
    return player(checked(M,ctx,driver,()=>assert.fail('Invalid order')))
  }
  return {group,start,g,
    get shoal(){return shoalPick(weights,scene(m.config,seat))},
    get menu(){return menu(group)},
    close:()=>g.dispose(),
    // A real game from the first round on.
    real(arm,salt,{cast=null,...options}={}){
      g.restore(start)
      fresh()
      roll(salt)
      return run(table(opening(arm),'v1312',cast),options)
    },
    // The same in the head of the seat. `rivals` and `own` name the controllers that play the parts.
    think(arm,stream,{rivals='v1312',own='v1312',cast=null,...options}){
      g.restore(start)
      fresh()
      imagine(stream)
      return run(table(opening(arm,own),rivals,cast),options)
    },
    // A game of v13.12 up to the first choice between plans that the seat makes in `round` or later, as in round 5.
    // Returns null when the seat never gets that far.
    descend(round){
      g.restore(start)
      fresh()
      const trace=[]
      let truth=null,found=null,minds
      const mine=hooked((kind,options,i)=>{
        if(kind!=='strategy'||truth===null||options.length<2)return i
        found={round:truth.s.round,usual:options[i].name,plans:options.map(o=>o.name)}
        throw CUT
      })
      try{
        play(g,table(player(v=>{
          if(v.round>=round){
            truth=g.snapshot()
            minds=structuredClone(memories)
          }
          return mine(v)
        })),undefined,(v,k,a)=>trace.push([k,v.round,a]))
        return null
      }catch(e){if(e!==CUT)throw e}
      g.restore(truth)
      const at=found.round,seen=digest(view()),here=m.seats.filter(k=>truth.outAt[k]===null)
      // One game from the first round on, with every seat v13.12 and dice of its own. For each rival the latest
      // checkpoint in which it is still there. The seat itself may be out before the round is reached.
      function rehearse(stream){
        g.restore(start)
        fresh()
        imagine(stream)
        const last=m.seats.map(()=>null)
        let now=null
        try{
          play(g,table(player(v=>{
            now=g.snapshot()
            now.memories=structuredClone(memories)
            for(const k of m.seats)if(now.outAt[k]===null)last[k]=now
            if(v.round===at)throw CUT
            return turn('v1312',memories[seat])(v)
          })))
        }catch(e){if(e!==CUT)throw e}
        return {last,now,near:Math.min(...here.map(k=>last[k].s.round))}
      }
      return {...found,trace,truth,rehearse,
        // The board as the seat may imagine it. A rehearsal that lost the seat or a rival too early is replaced by
        // the next one, if that got further. `near` is the round up to which every army has been rehearsed.
        imagined(streams){
          let best=null
          for(const stream of streams){
            const next=rehearse(stream)
            if(!best||next.near>best.near)best=next
            if(best.near===at)break
          }
          const point=guess(M,{truth,last:best.last,now:best.now,start,seat})
          g.restore(point)
          assert.equal(digest(view()),seen,'The seat would see that this is not the game')
          return {point,near:best.near,minds:m.seats.map(k=>k===seat?minds[k]:best.last[k]?.memories[k]??{})}
        },
        // One plan from the decision on, on an imagined board, or on the board of the game if there is none.
        play(plan,world,dice,options={}){
          g.restore(world?.point??truth)
          memories=structuredClone(world?.minds??minds)
          dice()
          let forced=plan
          const result=run(table(player(hooked((kind,options,i)=>{
            if(kind!=='strategy'||forced===null)return i
            assert.deepEqual(options.map(o=>o.name),found.plans,'Other plans than at the decision')
            const at=found.plans.indexOf(forced)
            assert.ok(at>=0,'Unknown plan '+forced)
            forced=null
            return at
          }))),{...options,from:at,before:trace})
          assert.equal(forced,null,'The plan was never chosen')
          return result
        }}
    },
    roll,imagine}
}

const networks=new Map()
// The value network in a file, checked against the sum that the driver has noted.
export function network({path,sha256}){
  if(!networks.has(sha256)){
    const data=readFileSync(path)
    assert.equal(createHash('sha256').update(data).digest('hex'),sha256,'Another network than expected: '+path)
    networks.set(sha256,reader(JSON.parse(data)))
  }
  return networks.get(sha256)
}
export const pack=rows=>rows.length?gzipSync(Buffer.from(Float32Array.from(rows.flat()).buffer)).toString('base64'):''
export const width=m=>markFields.length+boardFields.length+seatFields.length*m.players
export const about=(t,m,j,seat)=>({j,seat,players:m.players,group:t.group,mode:m.config.mode,fog:m.config.fog})

// Collects playouts as rows of playFields, and their boards. The first column is an index into the given options.
export function sheet(){
  const list=[],rows=[]
  return {rows,plays:options=>list.map(([o,...x])=>[options.indexOf(o),...x]),add(option,dice,r){
    for(const row of r.boards)rows.push([list.length,...row])
    list.push([option,dice,r.how,r.chance,r.at,r.hash.slice(0,16),Math.round(r.ms)])
  }}
}

export function trial(rt,{j,seat,value,look,first,second,keep,bonus,score,marks=[]},m=mapAt(j)){
  const began=performance.now(),t=session(rt,m,seat),read=network(value)
  try{
    const usual=t.shoal,archived=t.menu,extra=wider(t.group),streams=[...first,...second],thought=sheet()
    const found=choose({archived,extra,usual,dice:[first.length,second.length],keep,bonus},(o,d)=>{
      const r=t.think(o,streams[d],{look,read,marks:[look]})
      thought.add(o,d,r)
      return r
    })
    const spent=performance.now()-began,{options,picks}=found,played=sheet()
    for(const [d,salt] of score.entries())for(const o of new Set(['base',usual,picks.archived,picks.wide]))
      played.add(o,d,t.real(o,salt,{marks}))
    return {...about(t,m,j,seat),...found,archived:archived.length,usual,look,streams,score,thinking:Math.round(spent),
      thought:thought.plays(options),played:played.plays(options),width:width(m),
      data:{thought:pack(thought.rows),played:pack(played.rows)}}
  }finally{t.close()}
}

// `mixed`: the older controller moves the rivals. `all`: it is also what the openings of the seat fall back on.
export function fast(rt,{j,seat,streams,marks,ways=['mixed','all']},m=mapAt(j)){
  const t=session(rt,m,seat)
  try{
    const options=t.menu,sheets=Object.fromEntries(ways.map(k=>[k,sheet()])),look=Math.max(...marks)
    for(const [d,stream] of streams.entries())for(const o of options)for(const way of ways)
      sheets[way].add(o,d,t.think(o,stream,{rivals:FAST,own:way==='all'?FAST:'v1312',look,marks}))
    return {...about(t,m,j,seat),options,usual:t.shoal,streams,width:width(m),
      ways:Object.fromEntries(ways.map(k=>[k,sheets[k].plays(options)])),
      data:Object.fromEntries(ways.map(k=>[k,pack(sheets[k].rows)]))}
  }finally{t.close()}
}

// `worlds`: for each imagined board the streams of its rehearsals. `dice`: the dice of the playouts on it.
// `known`: salts of round 5 for playouts on the board of the game, to compare them with the records of round 5.
export function middle(rt,{j,seat,round,worlds=[],dice=[],known=[],marks},m=mapAt(j)){
  assert.equal(worlds.length,dice.length,'One stream of dice for every board')
  const t=session(rt,m,seat)
  try{
    const d=t.descend(round)
    assert.ok(d,'The seat never gets that far')
    const look=Math.max(...marks),out={...about(t,m,j,seat),target:round,round:d.round,options:d.plans,usual:d.usual}
    const guessed=sheet(),real=sheet(),near=[],waits=[]
    for(const [i,streams] of worlds.entries()){
      const began=performance.now(),world=d.imagined(streams)
      near.push(world.near)
      waits.push(Math.round(performance.now()-began))
      for(const plan of d.plans)guessed.add(plan,i,d.play(plan,world,()=>t.imagine(dice[i]),{look,marks}))
    }
    for(const [i,salt] of known.entries())for(const plan of d.plans)
      real.add(plan,i,d.play(plan,null,()=>t.roll(salt),{look,marks}))
    return {...out,worlds,dice,near,waits,plays:guessed.plays(d.plans),known,real:real.plays(d.plans),width:width(m),
      data:{guessed:pack(guessed.rows),...known.length?{real:pack(real.rows)}:{}}}
  }finally{t.close()}
}

// The board of the game and an imagined one look the same to the seat but hide other things. Two guesses that are
// filled up from the same rehearsal must be equal, whichever of the two they started from.
export function blind(rt,{j,seat,round,streams:[fill,...streams]},m=mapAt(j)){
  const t=session(rt,m,seat)
  try{
    const d=t.descend(round)
    if(!d)return {j,seat,skipped:true}
    const other=d.imagined(streams).point,{last,now}=d.rehearse(fill)
    const [a,b]=[d.truth,other].map(truth=>guess(rt.M,{truth,last,now,start:t.start,seat}))
    return {...about(t,m,j,seat),round:d.round,equal:same(a,b),apart:!same(d.truth.s.units,other.s.units)}
  }finally{t.close()}
}

export function game(rt,{j,seat,arm,salt=0},m=mapAt(j)){
  const t=session(rt,m,seat)
  try{
    const {boards,...r}=t.real(arm,salt,{whole:true})
    return {j,seat,arm,salt,shoal:t.shoal,...r}
  }finally{t.close()}
}

const operations={trial,fast,middle,blind,game,read:(rt,{value,rows})=>({chances:rows.map(network(value))})}
// Answers one request after the other until the driver closes the line. `info` is part of the greeting.
export async function serve(operations,info){
  const rt=runtime()
  const send=x=>process.stdout.write(JSON.stringify(x)+'\n')
  // The engine may print. Keep stdout for replies only.
  console.log=console.error
  try{
    send({ready:true,...info,boardFields,seatFields,markFields,playFields,pid:process.pid,node:process.version})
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
if(import.meta.main)await serve(operations,{player:1,fast:FAST,handover:HANDOVER})
