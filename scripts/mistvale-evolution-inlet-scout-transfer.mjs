// Transfer a tactic discovered under repeated search to new whole maps.
// A search win adds a proposal. Only later on-policy tests drive promotion.
import assert from 'node:assert/strict'
import {join,basename} from 'node:path'
import {existsSync,statfsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {constants,setPriority} from 'node:os'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {root as book} from './mistvale-evolution-inlet-scout-book.mjs'
import {root as origin} from './mistvale-evolution-inlet-selfplay-loop.mjs'
import {read,initial} from './mistvale-evolution-inlet-ladder-source.mjs'
import {admit,make,board,schedule} from './mistvale-evolution-inlet-scout-pool.mjs'
const revision=version([...sources('mistvale-evolution-inlet-scout-transfer.mjs')].sort())
export const root=join(home,'scout-transfer',revision)
const eq=assert.deepEqual
function checkedRows(start,prev){
  const s=get(book,'closed-'+start),rows=get(book,'rows-'+start)
  eq([s.begin,s.chain,s.rows,s.end],[start,prev,digest(rows),start?start+1:72])
  return {rows,chain:digest(s)}
}
function rotation(M,mask,job,d,key,reference,name,mode,stop){
  const {m}=job,verify=mode==='verify'||mode==='replay'
  const driver=make(name),games=[]
  for(const seat of m.seats){
    if(stop())return
    const fs=statfsSync(root)
    if(!verify)assert.ok(fs.bavail*fs.bsize>=5*1024**3)
    const q=runOne(M,mask,m,seat,name,d,key,driver,verify,mode==='replay')
    const {data,orders}=q.one,y=terminal(data,seat)
    eq([data.terrain,data.combat,q.receipt.repairs],[m.terrain,reference.combat,0])
    const events=orders[seat]
    if(!events.length)eq(data,reference)
    else{
      const off=events[0].offset
      eq(data.trace.slice(0,off),reference.trace.slice(0,off))
      for(const e of events)eq(data.trace[e.offset],[seat,e.round,e.action])
    }
    if(!verify&&y.win&&!terminal(reference,seat).win)
      eq(digest(game(M,mask,m,seat,driver)),digest(q.one))
    games.push({seat,y,link:q.link,changed:data.hash!==reference.hash})
    if(!verify)console.log('rotation',m.i,seat,name,+y.win,y.rounds,y.losses)
  }
  return games
}
export async function run(mode,n=360){
  const verify=mode==='verify'||mode==='replay'
  assert.ok(['run','follow','verify','replay'].includes(mode)&&Number.isSafeInteger(n)&&n>72&&n<=360)
  const source=get(book,'plan')
  eq([source.revision,source.split],[basename(book),'search'])
  const plan={revision,split:'search',parent:digest(source),pilot:72,limit:360,forward:90,
    rule:'Open leader maps with 3 or 4 players. No live credit from hard cases. One challenger and any promoted tactic play all seats vs V13.12. The most recent model and test choice use only closed previous maps. Report 90+ separately.'}
  const release=verify?()=>{}:lock(root)
  let mask,undo
  try{
    save(root,'plan',plan,verify)
    console.log(root)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    const awaitPage=async j=>{
      while(!existsSync(join(book,'closed-'+j+'.json'))){
        if(stop())return false
        if(mode!=='follow')throw Error('Missing discovery page '+j)
        await wait(25000)
      }
      return !stop()
    }
    if(!await awaitPage(0))return
    const first=checkedRows(0,plan.parent),history=[],forward=[]
    let prev=first.chain,pool=admit([],first.rows),chain=digest(plan)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    for(let j=72;j<n;j++){
      if(!await awaitPage(j))return
      const tag='closed-'+j,closed=existsSync(join(root,tag+'.json')),d=join(root,'map-'+j)
      const {m}=get(join(origin,'map-'+j),'ticket')
      const eligible=m.players>=3&&m.config.victory==='leaders'&&!m.config.townLimits?.actions
      const decision=eligible?schedule(pool,history,m.players):null
      const job={j,m,decision,chain,prev,pool}
      save(d,'ticket',job,closed||verify)
      const key=digest(job)
      // The new page cannot propose itself or influence the current gate.
      const page=checkedRows(j,prev)
      let rows=[]
      if(eligible){
        const s=read(j,j?digest(get(origin,'closed-'+(j-1))):initial())
        eq(m,s.m)
        eq(page.rows.map(t=>[t.i,t.seat,t.terrain,t.base]),s.rows.map(r=>[m.i,r.seat,m.terrain,r.b]))
        const incumbent=page.rows.map(t=>t.live)
        for(const name of [decision.live,decision.test].filter(t=>t&&t!=='incumbent')){
          const games=closed&&!verify?get(d,name):rotation(M,mask,job,d,key,s.ref.one.data,name,mode,stop)
          if(!games)return
          eq(games.map(t=>t.seat),m.seats)
          save(d,name,games,verify||closed)
          const trial=games.map(t=>t.y)
          const entry={j,name,selected:name===decision.live,link:digest(games),
            wins:trial.filter(t=>t.win).length,reference:incumbent.filter(t=>t.win).length,...board(incumbent,trial)}
          rows.push(entry)
        }
        history.push(...rows)
        if(j>=plan.forward)forward.push(...rows)
      }
      prev=page.chain
      pool=admit(pool,page.rows)
      const seal={j,key,chain,source:prev,rows,pool,tests:history.length,forwardTests:forward.length}
      save(root,tag,seal,closed||verify)
      chain=digest(seal)
      if(rows.length)console.log('closed',j,JSON.stringify(rows))
    }
    if(n===plan.limit)save(root,'summary',{history,forward,pool,chain,
      policies:[3,4].map(n=>schedule(pool,history,n))},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  await run(process.argv[2]?.slice(2),process.argv[3]?Number(process.argv[3]):undefined)
}
