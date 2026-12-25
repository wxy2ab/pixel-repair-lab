// Engine-free stand-in for the workers of rounds 5 to 9 (scripts/mistvale-rl-
// league-playout-worker.mjs, -player-worker.mjs, -replan-worker.mjs, -cast-
// worker.mjs and -guide-worker.mjs), used only by the tests of their drivers,
// test_mistvale_rl_league_playouts.py, _player.py, _replan.py, _cast.py and
// _guide.py. It speaks the same protocol and returns real records.
//
// Every option of a state has a fixed chance to win, drawn from the map, the
// seat and the round. MISTVALE_TOY sets the spread of these chances (`spread`:
// 0 makes all options equal) and what goes wrong (`fail`: the name of a state,
// a release or an opening that always fails, `out`: share of the middle states
// that never come up, `wrong`: the games and the boards that a preflight
// compares are other ones, `leaky`: guessed boards depend on what is hidden,
// `moody`: rivals make a difference even if they are v13.12 as expected).
// In a playout the `power` of the seat grows with the chance of its option, so
// a network that reads the board can tell a good option from a bad one. With
// `clear` 0 the power has nothing to do with the chance. `dull` names the way
// of the fast playouts for which that is so. `noise`: how much the power also
// depends on the dice. `style`: how much of the worth of an opening against
// v13.12 is worth nothing against rivals with openings of their own (round 8).
// `known`: how much of the worth of an opening follows from the race of the
// seat, so that a network can learn it (round 9, whose maps say `even`).
import {createInterface} from 'node:readline'
import {readFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {random} from '../scripts/mistvale-rl-menu.mjs'
import {boardFields,seatFields} from '../scripts/mistvale-rl-league-ledger.mjs'
import {reader} from '../scripts/mistvale-rl-league-chances.mjs'
import {choose,draw,guided,longer,narrow,wider} from '../scripts/mistvale-rl-league-choice.mjs'
import {reader as judge} from '../scripts/mistvale-rl-league-worth.mjs'

const {spread=.25,fail='',out=0,clear=1,noise=0,slow=0,wrong=false,leaky=false,dull='',style=0,moody=false,known=.5}=
  JSON.parse(process.env.MISTVALE_TOY??'{}')
const mix=(...keys)=>keys.reduce((h,k)=>Math.imul(h^k,16777619)>>>0,2166136261)
const text=(...names)=>mix(...[...names.join()].map(c=>c.charCodeAt(0)))
const markFields=['play','after','ms']
const playFields=['option','stage','salt','win','winner','rounds','reason','out','hash','ms']
const ROUTES=['base','early','late','raid','needle'],PLANS=['levy','guard','reserve','battery']
const shoalOf=(j,seat)=>ROUTES[mix(j,seat,5)%3]
// The chance of an option of a state. The usual choice has the chance of an average option.
const chance=(j,seat,round,i,usual)=>.35+spread*(i===usual?0:2*random(mix(j,seat,round,i))()-1)
const hash=(...keys)=>mix(...keys).toString(16).padStart(8,'0').repeat(8)
// The same in round 8, where the rivals have openings too. `own`: the seat's opening by name.
function against(j,seat,own,rivals){
  const options=[...ROUTES,...wider('eliminate/limited/2')],i=options.indexOf(own),usual=options.indexOf(shoalOf(j,seat))
  const plain=chance(j,seat,1,i,usual)
  if(rivals.every(o=>o==='base'))return plain
  const other=.35+spread*(i===usual?0:2*random(mix(j,seat,1,i,77))()-1)
  return (1-style)*plain+style*other+.1*spread*(2*random(mix(j,seat,i,text(...rivals)))()-1)
}
// And in round 9, where the matches are even. Every opening has the same spread, v13.12 and the usual one included.
const share=(j,seat,map,o)=>.35+spread*(known*(2*random(mix(map.config.races[seat],text(o),21))()-1)+
  (1-known)*(2*random(mix(j,seat,text(o),22))()-1))

function record(j,seat,players,round,power){
  const board=Object.fromEntries(boardFields.map(k=>[k,0]))
  Object.assign(board,{round,left:40-round,limit:40,players,living:players,seat,size:3,richness:1})
  return [...boardFields.map(k=>board[k]),...Array.from({length:players},(_,k)=>{
    const row=Object.fromEntries(seatFields.map(f=>[f,1]))
    Object.assign(row,{alive:1,power:k===seat?power:100,race:(j+k)%6,turn:(k-seat+players)%players})
    return seatFields.map(f=>row[f])
  }).flat()]
}
function outcome(j,seat,at,p,salt,tag){
  const players=2+j%3,r=random(mix(j,seat,at,tag,salt)),win=r()<p,rounds=at+10+Math.floor(r()*4)
  const winner=win?seat:r()<.05?null:(seat+1+Math.floor(r()*(players-1)))%players
  return {win:+win,winner,rounds,reason:winner===null?'timeout':'expedition',out:win||winner===null?null:rounds,
    hash:hash(j,seat,at,tag,salt),ms:2}
}
// With the dice of the map the game of v13.12 is the same whichever seat is looked at.
const control=j=>outcome(j,0,1,.4,0,0)
const nap=()=>{if(slow)Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,slow)}
const pack=rows=>gzipSync(Buffer.from(Float32Array.from(rows.flat()).buffer)).toString('base64')
const FOG=['off','partial','all'],KIND=['eliminate/limited/','leaders/open/']
const about=(j,seat)=>({j,seat,players:2+j%3,group:KIND[j%2]+(2+j%3),mode:'war',fog:FOG[j%7%3]})
const width=j=>markFields.length+boardFields.length+(2+j%3)*seatFields.length
// The playouts of round 6 with their boards. `clearly`: the boards tell the good options from the bad ones. `odds`:
// the chance of an option.
// `tag`: options with the same one are lucky together.
function sheet(j,seat,at,options,usual,marks,look,clearly=clear,odds=i=>chance(j,seat,at,i,options.indexOf(usual)),
  tag=i=>i+1){
  const list=[],rows=[]
  return {plays:list,data:()=>pack(rows),play(i,d,salt,read){
    const p=odds(i,d),r=outcome(j,seat,at,p,salt,tag(i))
    const sign=clearly*(p-.35)+(1-clearly)*.5*(random(mix(j,seat,at,i,8))()-.5)+
      noise*(random(mix(j,seat,at,i,salt,9))()-.5)
    const board=h=>record(j,seat,2+j%3,at+h,100*Math.exp(6*sign)),over=look===null||at+look>=r.rounds
    for(const h of marks)if(at+h<r.rounds)rows.push([list.length,h,h/10,...board(h)])
    const x={chance:over?+(r.winner===seat):read?Math.round(read(board(look))[seat]*1e6)/1e6:null,hash:r.hash}
    list.push([i,d,over?r.out?'out':'end':'look',x.chance,over?r.rounds:at+look,r.hash.slice(0,16),r.ms])
    return x
  }}
}
const network=file=>reader(JSON.parse(readFileSync(file.path)))
// The playouts of a seat in an even match, by the name of the opening.
function even(j,seat,map,options,look,read,streams){
  const plays=sheet(j,seat,1,options,options.indexOf(shoalOf(j,seat)),[],look,clear,i=>share(j,seat,map,options[i]))
  return {plays,play:(o,d)=>plays.play(options.indexOf(o),d,streams[d],read)}
}

const operations={
  // The game worker of the league, for the reference games of the preflight.
  play:({j})=>({j,...control(j),hash:wrong?hash(j):control(j).hash}),
  game({j,seat=0,arm='base',salt=0}){
    const named=arm==='shoal'?shoalOf(j,seat):arm,i=ROUTES.indexOf(named),usual=ROUTES.indexOf(shoalOf(j,seat))
    const r=named==='base'&&!salt?control(j):outcome(j,seat,1,chance(j,seat,1,i,usual),salt,i+1)
    return {j,seat,arm,salt,shoal:shoalOf(j,seat),...r,...wrong?{hash:hash(j)}:{}}
  },
  // The three requests of round 6 and its checks. The options have the chances that `measure` gives them.
  trial({j,seat,value,look,first,second,keep,bonus,score,marks}){
    if(['trial',j,seat].join('-')===fail)throw Error('This seat always fails')
    nap()
    const usual=shoalOf(j,seat),extra=wider('eliminate/limited/2'),options=[...ROUTES,...extra],read=network(value)
    const streams=[...first,...second],thought=sheet(j,seat,1,options,usual,[look],look)
    const found=choose({archived:ROUTES,extra,usual,dice:[first.length,second.length],keep,bonus},
      (o,d)=>thought.play(options.indexOf(o),d,streams[d],read))
    const played=sheet(j,seat,1,options,usual,marks,null)
    for(const [d,salt] of score.entries())for(const o of new Set(['base',usual,...Object.values(found.picks)]))
      played.play(options.indexOf(o),d,salt)
    return {...about(j,seat),...found,archived:ROUTES.length,usual,look,streams,score,thinking:7,
      thought:thought.plays,played:played.plays,width:width(j),data:{thought:thought.data(),played:played.data()}}
  },
  fast({j,seat,streams,marks}){
    nap()
    const usual=shoalOf(j,seat),look=Math.max(...marks)
    const sheets=['mixed','all'].map(k=>[k,sheet(j,seat,1,ROUTES,usual,marks,look,k===dull?0:clear)])
    for(const [,x] of sheets)for(const [d,salt] of streams.entries())for(const i of ROUTES.keys())x.play(i,d,salt)
    return {...about(j,seat),options:ROUTES,usual,streams,width:width(j),
      ways:Object.fromEntries(sheets.map(([k,x])=>[k,x.plays])),
      data:Object.fromEntries(sheets.map(([k,x])=>[k,x.data()]))}
  },
  middle({j,seat,round,worlds=[],dice=[],known=[],marks}){
    nap()
    const usual=PLANS[mix(j,seat,round,3)%4],look=Math.max(...marks)
    const [guessed,real]=[0,+wrong].map(late=>sheet(j,seat,round+late,PLANS,usual,marks,look))
    for(const [d,salt] of dice.entries())for(const i of PLANS.keys())guessed.play(i,d,salt)
    for(const [d,salt] of known.entries())for(const i of PLANS.keys())real.play(i,d,salt)
    return {...about(j,seat),target:round,round,options:PLANS,usual,worlds,dice,near:dice.map(()=>round),
      waits:dice.map(()=>5),plays:guessed.plays,known,real:real.plays,width:width(j),
      data:{guessed:guessed.data(),...known.length?{real:real.data()}:{}}}
  },
  // Both players of round 7. A fourth of the seats never chooses between plans, the others come to one, two or three
  // different decisions. A change of plan adds to the chance of the opening what the new plan is better than the usual.
  compare({j,seat,value,look,first,second,keep,bonus,lean,plans:{steps,edge,until},dice,score}){
    if(['trial',j,seat].join('-')===fail)throw Error('This seat always fails')
    nap()
    const usual=shoalOf(j,seat),extra=wider('eliminate/limited/2'),options=[...ROUTES,...extra],read=network(value)
    const streams=[...first,...second],thought=sheet(j,seat,1,options,usual,[look],look),done=new Map()
    const think=(o,d)=>{
      if(!done.has(o+d))done.set(o+d,thought.play(options.indexOf(o),d,streams[d],read))
      return done.get(o+d)
    }
    const {finalists,picks}=choose({archived:ROUTES,extra,usual,dice:[first.length,second.length],keep,bonus},think)
    const own=done.size,opening=narrow({options,usual,steps:lean,bonus},think),kinds=mix(j,seat,11)%4
    const habit=PLANS[mix(j,seat,5,3)%4],ahead=sheet(j,seat,5,PLANS,habit,[until-5],until-5)
    const replans=Array.from({length:kinds},(_,k)=>{
      const from=ahead.plays.length
      const pick=narrow({options:PLANS,usual:habit,steps,bonus:edge},
        (o,b)=>ahead.play(PLANS.indexOf(o),b,dice[k][b],read))
      return {round:5,plans:PLANS,usual:habit,pick,near:dice[k].map(()=>5),waits:dice[k].map(()=>5),other:0,error:null,
        plays:ahead.plays.slice(from)}
    })
    const replan=score.map((_,d)=>kinds?d%kinds:null),later=k=>k===null||replans[k].pick===habit?null:
      opening+'>'+replans[k].pick
    const arms=[...new Set(['base',picks.wide,opening,...replan.map(later).filter(Boolean)])]
    const played=sheet(j,seat,1,arms,opening,[look],null,clear,i=>{
      const [o,plan]=arms[i].split('>'),worth=x=>chance(j,seat,5,PLANS.indexOf(x),PLANS.indexOf(habit))
      return chance(j,seat,1,options.indexOf(o),options.indexOf(usual))+(plan?worth(plan)-worth(habit):0)
    },i=>text(arms[i]))
    for(const [d,salt] of score.entries())for(const o of new Set(['base',picks.wide,opening,later(replan[d])]))
      if(o)played.play(arms.indexOf(o),d,salt)
    return {...about(j,seat),options,archived:ROUTES.length,usual,look,streams,score,finalists,picks,own,opening,
      thought:thought.plays,replans,replan,arms,played:played.plays,clock:[5,6,7],width:width(j),
      data:{thought:thought.data(),plans:ahead.data(),played:played.data()}}
  },
  // What the request `trial` has recorded.
  repeat({j,seat,arm,salts,streams,look,value}){
    const options=[...ROUTES,...wider('eliminate/limited/2')],usual=shoalOf(j,seat)
    const play=(dice,marks,look,read)=>{
      const x=sheet(j,seat,1,options,usual,marks,look)
      for(const [d,salt] of dice.entries())x.play(options.indexOf(arm),d,salt,read)
      return x.plays.map(([,,how,chance,at,h,ms])=>({hash:wrong?'other':h,how,chance,at,ms}))
    }
    return {j,seat,arm,games:play(salts,[],null).map(g=>({...g,round:5,steady:!wrong})),
      playouts:play(streams,[look],look,network(value))}
  },
  blind:({j,seat,round=5})=>({...about(j,seat),round,equal:!leaky,apart:true}),
  // One way of thinking of round 8. `moody`: the rivals make a difference even if they are v13.12 as expected.
  think({j,seat,target,value,look,steps,bonus,streams,words=null,from}){
    if([j,seat,target].join('-')===fail)throw Error('This seat always fails')
    nap()
    const usual=shoalOf(j,seat),options=[...ROUTES,...wider('eliminate/limited/2')],read=network(value)
    const lines=words&&words.map((w,k)=>k===seat?streams.map(()=>null):draw(from??options,w))
    const casts=lines&&streams.map((_,d)=>lines.map(line=>line[d]))
    const rivals=d=>casts?casts[d].filter((_,k)=>k!==seat):['base']
    const plays=sheet(j,seat,1,options,usual,[],look,clear,
      (i,d)=>against(j,seat,options[i],rivals(d))+(moody&&casts?.1:0))
    // Other rivals lead to other games under the same dice.
    const salt=d=>rivals(d).every(o=>o==='base')?streams[d]:mix(streams[d],text(...rivals(d)))
    const pick=narrow({options,usual,steps,bonus},(o,d)=>plays.play(options.indexOf(o),d,salt(d),read))
    const turned=h=>[...h].reverse().join('')
    return {...about(j,seat),target,options,usual,streams,casts,pick,
      plays:wrong?plays.plays.map(([i,d,how,p,at,h,ms])=>[i,d,how,p,at,turned(h),ms]):plays.plays}
  },
  // The two requests of round 9. The files of the network are the real ones, and so is its reader.
  probe({j,seat,map,value,look,words,streams}){
    if(['probe',j,seat].join('-')===fail)throw Error('This seat always fails')
    nap()
    const usual=shoalOf(j,seat),menu=longer(ROUTES,about(j,seat).group),first=[...new Set(['base',usual])]
    const options=[...first,...draw(menu.filter(o=>!first.includes(o)),words.slice(first.length))]
    const {plays,play}=even(j,seat,map,options,look,network(value),streams)
    for(const d of streams.keys())for(const o of options)play(o,d)
    return {...about(j,seat),menu,options,usual,streams,
      plays:wrong?plays.plays.map(([i,d,how,p,...x])=>[i,d,how,1-p,...x]):plays.plays}
  },
  guide({j,seat,map,value,worth,look,streams,ratio,ways}){
    if(['guide',j,seat].join('-')===fail)throw Error('This seat always fails')
    nap()
    const usual=shoalOf(j,seat),short=[...ROUTES,...wider(about(j,seat).group)],options=longer(ROUTES,about(j,seat).group)
    const prior=judge(JSON.parse(readFileSync(worth.path)))(map.config,seat,options,usual)
    const {plays,play}=even(j,seat,map,options,look,network(value),streams),found=new Map(),picks={},used={}
    for(const [way,{steps,bonus}] of Object.entries(ways)){
      const asked=new Set(),think=(o,d)=>{
        asked.add(o+d)
        if(!found.has(o+d))found.set(o+d,play(o,d))
        return found.get(o+d)
      }
      picks[way]=bonus===undefined?guided({options,prior,steps,ratio},think).pick:
        narrow({options:short,usual,steps,bonus},think)
      used[way]=asked.size
    }
    return {...about(j,seat),options,short:short.length,usual,streams,prior,picks,used,plays:plays.plays}
  },
  // Against v13.12 a seat wins by its chance, as above. At all other tables the stronger one wins more often.
  games({j,target,salt,tables,map}){
    if([j,'dice',target].join('-')===fail||tables.some(t=>t.includes(fail)))throw Error('This deal always fails')
    nap()
    const rows=tables.map(([seat,...cast])=>{
      const odds=cast.map((o,k)=>map?.config.even?share(j,k,map,o):
        against(j,k,ROUTES.includes(o)||wider('/limited/').includes(o)?o:'base',cast.filter((_,i)=>i!==k)))
      if(seat>=0&&cast.every((o,k)=>k===seat||o==='base')){
        const r=outcome(j,seat,1,odds[seat],salt,text(cast[seat]))
        return [r.out?'out':'end',r.winner,r.rounds,wrong?'other':r.hash.slice(0,16),r.ms]
      }
      const power=odds.map(p=>Math.exp(6*(p-.35))),r=random(mix(j,salt,text(cast)))
      let left=r()*power.reduce((a,x)=>a+x,0)
      const winner=power.findIndex(x=>(left-=x)<0),out=seat>=0&&winner!==seat
      return [out?'out':'end',out?null:winner,20,hash(j,salt,text(cast)).slice(0,16),2]
    })
    return {j,seat:0,target,salt,tables,rows}
  },
  read:({value,rows})=>({chances:rows.map(network(value))}),
  measure({kind,j,seat,round=1,first=[],second=[],also=[],marks=[]}){
    const players=2+j%3,common={kind,target:round,...about(j,seat)}
    if([kind,j,seat,round].join('-')===fail)throw Error('This state always fails')
    nap()
    if(kind==='middle'&&random(mix(j,seat,round,99))()<out)return {...common,skipped:'out',rounds:round-1}
    const options=kind==='opening'?ROUTES:PLANS
    const usual=kind==='opening'?shoalOf(j,seat):PLANS[mix(j,seat,round,3)%4]
    const at=round,salts=[...first,...second],plays=[],rows=[[-1,0,0,...record(j,seat,players,at,100)]]
    const one=(o,stage,d)=>{
      const i=options.indexOf(o),p=chance(j,seat,round,i,options.indexOf(usual)),salt=salts[d]
      const r=salt||o!==usual?outcome(j,seat,at,p,salt,i+1):control(j)
      const look=clear*(p-.35)+(1-clear)*.5*(random(mix(j,seat,round,i,8))()-.5)
      for(const h of marks)if(at+h<r.rounds)
        rows.push([plays.length,h,h/10,...record(j,seat,players,at+h,100*Math.exp(6*look))])
      const win=+(r.winner===seat)
      plays.push([i,stage,d,win,r.winner,r.rounds,r.reason,r.out,r.hash.slice(0,16),r.ms])
      return win
    }
    const wins=options.map(()=>0)
    for(const d of first.keys())for(const [i,o] of options.entries())wins[i]+=one(o,1,d)
    const top=Math.max(...wins),pick=first.length?[usual,...options].find(o=>wins[options.indexOf(o)]===top):null
    const rivals=[...new Set([...(pick?[pick,usual]:[]),...also])]
    if(rivals.length>1||!pick)for(const d of second.keys())for(const o of rivals)one(o,2,first.length+d)
    return {...common,round:at,options,usual,pick,wins,salts,first:first.length,plays,prefix:1,records:rows.length,
      width:rows[0].length,data:pack(rows)}
  },
  release({j}){
    if('release-'+j===fail)throw Error('This map always fails')
    const players=2+j%3,own=control(j)
    const seats=Array.from({length:players},(_,seat)=>{
      const arm=shoalOf(j,seat),same=arm==='base',r=same?own:outcome(j,seat,1,.9,1,7)
      return {seat,arm,win:+(r.winner===seat),base:+(own.winner===seat),same,rounds:r.rounds,reason:r.reason}
    })
    return {j,players,group:'toy',seats,control:{winner:own.winner,rounds:own.rounds,reason:own.reason,hash:own.hash}}
  }
}
const send=x=>process.stdout.write(JSON.stringify(x)+'\n')
send({ready:true,playouts:1,player:1,replan:1,cast:1,guide:1,shoal:'toy',boardFields,seatFields,markFields,playFields,
  pid:process.pid,node:process.version})
for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})){
  if(!line.trim())continue
  const req=JSON.parse(line)
  if(req.op==='close')break
  try{send({id:req.id,ok:true,stats:{...operations[req.op](req),total:3,rss:40}})}
  catch(e){send({id:req.id,ok:false,error:String(e?.stack??e)})}
}
