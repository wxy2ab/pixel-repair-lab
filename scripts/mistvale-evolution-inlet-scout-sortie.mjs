// All SEARCH objectives. The availability gate is the first public turn on
// which one forecast qualifies. The archive preserves every seat, even when
// neither plan triggers. Only completed whole maps update the regressions.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,statfsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {setPriority,constants} from 'node:os'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as origin} from './mistvale-evolution-inlet-selfplay-loop.mjs'
import {initial,read,has} from './mistvale-evolution-inlet-ladder-source.mjs'
import {replay} from './mistvale-evolution-inlet-selfplay-replay.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {window,runTactic} from './mistvale-evolution-inlet-scout-burst.mjs'
import {fit,features,select,rank,summary} from './mistvale-evolution-inlet-scout-adaptive.mjs'

const revision=version([...sources('mistvale-evolution-inlet-scout-sortie.mjs')].sort())
export const root=join(home,'scout-sortie',revision)
const eq=assert.deepEqual
const pilot=[60,4,18,9,45,66,30,27,1,0]
export const series=[...pilot,...Array.from({length:360},(_,i)=>i).filter(j=>!pilot.includes(j))]
export function scan(M,mask,m,data){
  const windows=m.seats.map(()=>null)
  replay(M,mask,m,data,(seat,r,a,start)=>start&&!windows[seat]&&r>=3&&r<=36,(v,a,offset,seat)=>{
    const w=window(M,v)
    if(w)windows[seat]={w,offset}
    return windows.every(Boolean)
  })
  return windows
}
function play(M,mask,t,dir,job,data,mode,stop){
  const {seat,b,chosen,order,point}=job,{m,model}=t,key=digest(t),tests=[]
  const verify=mode==='verify'||mode==='replay'
  for(const k of order){
    if(stop())return
    const free=statfsSync(root)
    if(!verify)assert.ok(free.bavail*free.bsize>5*1024**3)
    const driver=runTactic(k===chosen?(c,w)=>select(model,c,w):()=>k)
    const q=runOne(M,mask,m,seat,k,dir,key,driver,verify,mode==='replay')
    const {data:after,observations,orders}=q.one,y=terminal(after,seat)
    const {offset,w}=point
    eq([after.combat,after.terrain,q.receipt.repairs],[data.combat,m.terrain,0])
    eq(digest(observations),digest([{offset,value:{w,k}}]))
    eq(after.trace.slice(0,offset),data.trace.slice(0,offset))
    for(const e of orders[seat]){
      eq([e.round,e.k],[w.round,k])
      eq(after.trace[e.offset],[seat,w.round,e.action])
    }
    if(!verify&&improves(b,y))eq(digest(game(M,mask,m,seat,driver)),digest(q.one))
    const shots=orders[seat].filter(e=>e.why==='strike')
    tests.push({k,v:features(m.config,w,k),y,link:q.link,orders:orders[seat].length,shots})
    if(!verify)console.log('trial',m.i,seat,w.round,k,+b.win,+y.win,y.rounds,y.losses,shots.length)
  }
  return {i:m.i,n:m.players,seat,b,chosen,tests}
}
export async function run(mode,n=360){
  const verify=mode==='verify'||mode==='replay'
  assert.ok(['run','verify','replay','follow'].includes(mode)&&Number.isSafeInteger(n)&&n>0&&n<=360)
  const plan={revision,source:initial(),split:'search',order:series,forward:90,
    rule:'First public commander attack opportunity per seat, both victory rules and town limits. First ten maps inspected for contact timing. Fresh forward slice by original map id >=90. Separate live and search models. Baseline for seats without an opportunity.'}
  const release=verify?()=>{}:lock(root)
  let mask,undo
  try{
    save(root,'plan',plan,verify)
    console.log(root)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    let chain=digest(plan)
    const history=[],later=[],terrain=new Set(),stop=()=>!verify&&existsSync(join(root,'STOP'))
    for(const [k,j] of series.slice(0,n).entries()){
      while(!has(j)){
        if(stop())return
        if(mode!=='follow')throw Error('Awaiting source '+j)
        await wait(20000)
      }
      if(stop())return
      const tag='closed-'+k,closed=existsSync(join(root,tag+'.json'))
      if(verify)assert.ok(closed)
      const dir=join(root,'map-'+j),s=read(j,j?digest(get(origin,'closed-'+(j-1))):plan.source)
      const {m,ref}=s,data=ref.one.data
      assert.ok(!terrain.has(m.terrain));terrain.add(m.terrain)
      const model=fit(history.slice(-1024))
      const points=closed&&!verify?get(dir,'ticket').jobs.map(r=>r.point):scan(M,mask,m,data)
      const jobs=s.rows.map(({seat,b})=>{
        const point=points[seat]
        return {seat,b,point,chosen:select(model,m.config,point?.w),order:rank(model,m.config,point?.w,b.win)}
      })
      const t={chain,j,k,m,model,source:s.source,jobs}
      save(dir,'ticket',t,verify||closed)
      const rows=[]
      for(const job of jobs){
        if(stop())return
        const part='seat-'+job.seat
        const row=closed&&!verify?get(dir,part):play(M,mask,t,dir,job,data,mode,stop)
        if(!row)return
        save(dir,part,row,closed||verify);rows.push(row)
      }
      save(dir,'rows',rows,closed||verify)
      history.push(...rows)
      if(j>=plan.forward)later.push(...rows)
      const seal={chain,j,k,ticket:digest(t),rows:digest(rows),stats:summary(history),forward:summary(later)}
      save(root,tag,seal,closed||verify)
      chain=digest(seal)
      console.log('closed',j,JSON.stringify(seal.stats))
    }
    if(n===360)save(root,'summary',{chain,stats:summary(history),forward:summary(later),model:fit(history.slice(-1024))},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  await run(process.argv[2]?.slice(2),process.argv[3]?Number(process.argv[3]):undefined)
}
