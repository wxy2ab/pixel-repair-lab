// Engine-free stand-in for scripts/mistvale-rl-league-playout-worker.mjs, used
// only by tests/test_mistvale_rl_league_playouts.py. It speaks the same
// protocol and returns real records.
//
// Every option of a state has a fixed chance to win, drawn from the map, the
// seat and the round. MISTVALE_TOY sets the spread of these chances (`spread`:
// 0 makes all options equal) and what goes wrong (`fail`: the name of a state
// or of a release that always fails, `out`: share of the middle states that
// never come up, `wrong`: the reference game of the preflight is another one).
// In a playout the `power` of the seat grows with the chance of its option, so
// a network that reads the board can tell a good option from a bad one. With
// `clear` 0 the power has nothing to do with the chance.
import {createInterface} from 'node:readline'
import {gzipSync} from 'node:zlib'
import {random} from '../scripts/mistvale-rl-menu.mjs'
import {boardFields,seatFields} from '../scripts/mistvale-rl-league-ledger.mjs'

const {spread=.25,fail='',out=0,clear=1,slow=0,wrong=false}=JSON.parse(process.env.MISTVALE_TOY??'{}')
const mix=(...keys)=>keys.reduce((h,k)=>Math.imul(h^k,16777619)>>>0,2166136261)
const markFields=['play','after','ms']
const playFields=['option','stage','salt','win','winner','rounds','reason','out','hash','ms']
const ROUTES=['base','early','late','raid','needle'],PLANS=['levy','guard','reserve','battery']
const shoalOf=(j,seat)=>ROUTES[mix(j,seat,5)%3]
// The chance of an option of a state. The usual choice has the chance of an average option.
const chance=(j,seat,round,i,usual)=>.35+spread*(i===usual?0:2*random(mix(j,seat,round,i))()-1)
const hash=(...keys)=>mix(...keys).toString(16).padStart(8,'0').repeat(8)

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

const operations={
  // The game worker of the league, for the reference games of the preflight.
  play:({j})=>({j,...control(j),hash:wrong?hash(j):control(j).hash}),
  game({j,seat=0,arm='base',salt=0}){
    const named=arm==='shoal'?shoalOf(j,seat):arm
    const r=named==='base'&&!salt?control(j):outcome(j,seat,1,.35,salt,ROUTES.indexOf(named))
    return {j,seat,arm,salt,shoal:shoalOf(j,seat),...r}
  },
  measure({kind,j,seat,round=1,first=[],second=[],also=[],marks=[]}){
    const players=2+j%3,about={kind,j,seat,target:round,players,group:'toy',mode:'war',fog:'all'}
    if([kind,j,seat,round].join('-')===fail)throw Error('This state always fails')
    if(slow)Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,slow)
    if(kind==='middle'&&random(mix(j,seat,round,99))()<out)return {...about,skipped:'out',rounds:round-1}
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
    return {...about,round:at,options,usual,pick,wins,salts,first:first.length,plays,prefix:1,records:rows.length,
      width:rows[0].length,data:gzipSync(Buffer.from(Float32Array.from(rows.flat()).buffer)).toString('base64')}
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
send({ready:true,playouts:1,shoal:'toy',boardFields,seatFields,markFields,playFields,pid:process.pid,
  node:process.version})
for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})){
  if(!line.trim())continue
  const req=JSON.parse(line)
  if(req.op==='close')break
  try{send({id:req.id,ok:true,stats:{...operations[req.op](req),total:3,rss:40}})}
  catch(e){send({id:req.id,ok:false,error:String(e?.stack??e)})}
}
