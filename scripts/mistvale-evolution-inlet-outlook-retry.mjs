// Revisit only the missing labels in both completed panels. Offline
// controls may schedule a turn using the old game's public observations.
// Never use forced interventions as direct-play results.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {root as first} from './mistvale-evolution-inlet-outlook-flow.mjs'
import {root as second} from './mistvale-evolution-inlet-outlook-confirm.mjs'
import {response} from './mistvale-evolution-inlet-outlook-rush.mjs'
import {advice} from './mistvale-evolution-inlet-outlook-signal.mjs'

const revision=version([...sources('mistvale-evolution-inlet-outlook-retry.mjs')])
export const root=join(home,'outlook-retry',revision)
const eq=assert.deepEqual
const seals=['9665b58ad0bae9eb2a203245da139867059a153b8e8122441ee32f73c73ead28',
  '8d5f2a737edc6a2425c15a99b95c7f56e52ab58a73ed02c0f418149e8b01a4ff']
export function queue(){
  const jobs=[]
  for(const [panel,src] of [first,second].entries()){
    const spec=get(src,'plan')
    eq([spec.split,spec.engine,spec.opponent],['search',environment(),opponent])
    let chain=digest(spec)
    for(let b=1;b<=6;b++){
      const d=join(src,'block-'+b),ticket=get(d,'plan'),heads=get(d,'heads'),key=digest(ticket)
      eq([ticket.chain,ticket.b,ticket.heads],[chain,b,digest(heads)])
      for(const map of ticket.scheduled){
        const dir=join(d,''+map.i),row=get(dir,'rows')
        const page=get(src,'map-'+(8*b-7+map.slot))
        eq([page.chain,page.key,page.i,page.rows],[chain,key,map.i,digest(row)])
        chain=digest(page)
        for(const t of row.examples){
          const {i,seat,base,trip,results}=t
          if(base.win||Object.values(results).some(r=>r.y.win))continue
          const points=row.points.points.filter(q=>q.seat===seat&&q.round>=4)
          const prior=[base,...Object.values(results).map(r=>r.y)].map(y=>y.hash)
          eq([i,t.terrain,points.length>=2],[map.i,map.terrain,true])
          jobs.push({panel,i,map,seat,base,trip,points,prior,hazard:heads.hazard,dir,key})
        }
      }
      const close=get(src,'closed-'+b)
      eq([close.key,close.chain],[key,chain])
      chain=digest(close)
    }
    eq([chain,get(src,'summary').chain],[seals[panel],seals[panel]])
  }
  eq([jobs.length,jobs.filter(t=>!t.trip).length,new Set(jobs.map(t=>t.i+'/'+t.seat)).size],[70,40,70])
  const a=jobs.filter(t=>!t.trip),b=jobs.filter(t=>t.trip)
  return a.flatMap((t,j)=>b[j]?[t,b[j]]:[t])
}
export function windows(job){
  const turns=job.points.filter(q=>q.offset!==job.trip?.offset)
  const rank=turns.map(({x,offset,round})=>{
    const risk=advice(job.hazard,x).scores.balanced
    const reach=(x.enemyLeader+x.us1+x.us3*.4+Math.min(3,x.wind)*.4)/(1+Math.max(0,x.usStep))
    return {x,round,offset,risk,reach}
  })
  const attack=rank.slice().sort((a,b)=>b.reach-a.reach||b.round-a.round)[0]
  const cover=rank.filter(t=>t!==attack).sort((a,b)=>b.risk-a.risk||a.round-b.round)[0]??attack
  return {attack,cover}
}
export function schedule(job,credit){
  const {attack,cover}=windows(job)
  const pk=job.trip?'alert':'quiet'
  const candidates=[['together',attack],['sortie',cover],['sprint',attack],['escort',cover]]
  const score=([arm])=>{
    const c=credit[pk+'/'+arm]??{n:0,wins:0,changed:0}
    return (c.wins+.15*c.changed+1)/(c.n+3)+.6/Math.sqrt(c.n+1)
  }
  return candidates.sort((a,b)=>score(b)-score(a)).map(([arm,point])=>({id:pk+'/'+arm,arm,point}))
}
function act(model,{arm,point}){
  const forced={...model,cuts:{...model.cuts,[model.method]:-1}}
  return (M,ctx,base,record)=>{
    const once=response(forced,arm)(M,ctx,base,record)
    return v=>v.round===point.round?once(v):base(v)
  }
}
export function run(limit,mode){
  const verify=mode==='--verify'
  assert.ok(['--verify','--run'].includes(mode)&&Number.isSafeInteger(limit)&&limit>=1&&limit<=70)
  const jobs=queue(),release=verify?()=>{}:lock(root)
  let undo,mask
  try{
    const spec={revision,split:'search',usage:'offline-only',opponent,engine:environment(),seals,
      jobs:jobs.map(({panel,i,seat,prior})=>({panel,i,seat,prior}))}
    save(root,'plan',spec,verify)
    console.log(root)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    let chain=digest(spec)
    const credit={},totals={seats:0,attempts:0,added:0,wins:0,rescued:0,quiet:0,alert:0}
    for(let j=0;j<limit;j++){
      const job=jobs[j],{map,i,seat,base,trip}=job
      const name='seat-'+(j+1),folder=join(root,name),closed=existsSync(join(folder,'done.json'))
      if(!verify&&!closed&&existsSync(join(root,'STOP')))return
      const origin=verified(job.dir,job.key,map,null,'base')
      eq(terminal(origin.one.data,seat),base)
      const menu=schedule(job,credit)
      const ticket={chain,i,seat,origin:origin.link,menu,credit:digest(credit)},key=digest(ticket)
      save(folder,'plan',ticket,verify||closed)
      const attempts=[],seen=new Set(job.prior)
      for(const q of menu){
        const {arm,point}=q
        const play=(check,again)=>runOne(M,mask,map,seat,arm,folder,key,act(job.hazard,q),check,again)
        const {one,link,receipt}=play(verify||closed,verify),{data,observations,orders}=one
        eq([data.combat,receipt.repairs],[origin.one.data.combat,0])
        verifyTrace(data)
        const signals=observations.filter(o=>o.value.stage==='warning')
        eq(signals.map(t=>[t.offset,t.value.x]),[[point.offset,point.x]])
        for(const t of orders[seat])eq(data.trace[t.offset],[seat,t.round,t.action])
        const diff=difference(data.trace,origin.one.data.trace),y=terminal(data,seat)
        if(diff){
          eq([diff.now[0],diff.now[1]],[seat,point.round])
          assert.ok(diff.offset>=point.offset)
        }
        const weight=Number(!seen.has(y.hash))
        if(y.win&&!verify&&!closed)eq(play(true,true).link,link)
        seen.add(y.hash)
        attempts.push({arm,link,y,weight,diff})
        totals.attempts++;totals.added+=weight;totals.wins+=weight*Number(y.win)
        const c=credit[q.id]??={n:0,wins:0,changed:0}
        c.n++;c.changed+=weight;c.wins+=weight*Number(y.win)
      }
      const rescued=attempts.some(t=>t.y.win)
      totals.seats++
      if(rescued){totals.rescued++;totals[trip?'alert':'quiet']++}
      const page={chain,key,i,seat,attempts,rescued,credit,totals}
      save(folder,'done',page,verify||closed)
      chain=digest(page)
      if(!closed||j+1===limit)console.log(JSON.stringify({i,seat,rescued,totals}))
    }
    if(limit===jobs.length)save(root,'summary',{chain,credit,totals},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)run(Number(process.argv[2]),process.argv[3])
