// Match each live decision to a complete previously played controller arm.
// Prediction files cannot depend on a label from the board being scored.
import assert from 'node:assert/strict'
import {join,basename} from 'node:path'
import {existsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,save,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as origin} from './mistvale-evolution-inlet-selfplay-loop.mjs'
import {initial} from './mistvale-evolution-inlet-ladder-source.mjs'
import {root as observed} from './mistvale-evolution-inlet-scout-feed.mjs'
import {root as trials,series} from './mistvale-evolution-inlet-refuge-retry.mjs'
import {controller,names} from './mistvale-evolution-inlet-scout-live.mjs'
import {prepare,planFor,result,summary} from './mistvale-evolution-inlet-scout-learn.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
const revision=version([...sources('mistvale-evolution-inlet-scout-fit.mjs')].sort())
export const root=join(home,'scout-fit',revision)
const eq=assert.deepEqual
const same=(x,y)=>eq(digest(x),digest(y))
const closed=(dir,k)=>existsSync(join(dir,'closed-'+k+'.json'))
export function recover(j,k,prev,views,m){
  const seal=get(trials,'closed-'+k),d=join(trials,'map-'+j)
  eq([seal.k,seal.j,seal.chain],[k,j,prev])
  const eligible=m.config.victory==='leaders'&&!m.config.townLimits?.actions
  const rows=eligible?get(d,'rows'):[]
  eq([digest(rows),rows.length],[seal.rows,views.length])
  if(eligible){
    const ticket=get(d,'ticket')
    eq([ticket.k,ticket.j,ticket.m,digest(ticket),rows.map(r=>r.seat)],[k,j,m,seal.key,m.seats])
    for(const [seat,r] of rows.entries()){
      eq([r.v,r.n,r.i],[views[seat].v,m.players,m.i])
      eq(Object.keys(r.arms).sort(),[...names].sort())
      eq(r.order.slice().sort(),[...names].sort())
      for(const t of [r.b,...names.map(key=>r.arms[key].y)]){
        eq(t.win,t.winner===seat)
        assert.ok(t.actions>0&&t.rounds>0&&t.losses>=0&&t.hash.length===64)
      }
    }
  }
  return {rows,stamp:digest(seal)}
}
export async function run(mode,n=360){
  const verify=mode==='verify'||mode==='replay'
  assert.ok(['run','follow','replay','verify'].includes(mode)&&Number.isSafeInteger(n)&&n>=1&&n<=360)
  const feed=get(observed,'plan'),label=get(trials,'plan')
  eq([feed.revision,feed.split,feed.source,label.revision,label.split,label.order],
    [basename(observed),'search',initial(),basename(trials),'search',series(360)])
  const plan={revision,split:'search',observed:digest(feed),trials:digest(label),limit:360,
    pilot:72,forward:84,rule:'Train on complete earlier maps. Predict before joining arm labels. Replay pilot in a separate audit and every new live game from the start. Report 72..83 separately. No DEV or TEST.'}
  const release=verify?()=>{}:lock(root)
  let mask,undo
  try{
    save(root,'plan',plan,verify)
    console.log(root)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    const waitFor=async(p,k)=>{
      while(!closed(p,k)){
        if(stop())return false
        if(mode!=='follow')throw Error('Waiting for '+p+' map '+k)
        await wait(18000)
      }
      return !stop()
    }
    const all=[],forward=[],pilot=[],overlap=[],terrains=new Set()
    let chain=digest(plan),prev=plan.trials
    for(const [k,j] of label.order.slice(0,n).entries()){
      const file='closed-'+k,dir=join(root,'map-'+j),done=closed(root,k)
      if(verify)assert.ok(done)
      if(!await waitFor(observed,j))return
      const frame=get(observed,'closed-'+j),src=get(origin,'closed-'+j),ticket=get(join(origin,'map-'+j),'ticket'),{m}=ticket
      eq([frame.j,frame.source,frame.terrain,frame.chain,src.ticket,src.j],
        [j,digest(src),m.terrain,j?digest(get(observed,'closed-'+(j-1))):plan.observed,digest(ticket),j])
      assert.ok(m.config.seed>0&&m.config.seed<0x80000000&&!terrains.has(m.terrain))
      terrains.add(m.terrain)
      const {views}=frame
      let key=null,records=[],traces=[]
      if(views.length){
        const model=prepare(all.slice(-768),m.players)
        const choices=views.map((view,seat)=>planFor(model,m.players,view,get(join(origin,'map-'+j),'rows')[seat].b.win))
        const t={j,k,m,chain,seen:all.length,input:digest(frame),model,choices}
        key=digest(t)
        save(dir,'ticket',t,verify||done)
        if(j>=plan.pilot){
          for(const seat of m.seats){
            if(stop())return
            const q=runOne(M,mask,m,seat,'scout',dir,key,controller(model.policy),verify||done,mode==='replay')
            const {data,observations}=q.one
            eq([data.terrain,q.receipt.repairs],[m.terrain,0])
            const picked=observations.at(-1)?.value.k
            eq(!picked||picked==='wait'?'base':picked,choices[seat].selected)
            for(const {value} of observations){
              const v=views[seat]
              same([value.v,value.s],[v.v,value.round===4?v.opening:v.late])
            }
            traces.push({link:q.link,y:terminal(data,seat)})
          }
        }
      }
      if(!await waitFor(trials,k))return
      const {rows,stamp}=recover(j,k,prev,views,m)
      if(views.length){
        const t=get(dir,'ticket')
        eq(key,digest(t))
        records=rows.map((r,i)=>({...r,...views[i],...t.choices[i]}))
        if(traces.length)for(const [i,x] of traces.entries())eq(x.y,result(records[i],records[i].selected))
        save(dir,'rows',records,verify||done)
        all.push(...records)
        ;(j<plan.pilot?pilot:j<plan.forward?overlap:forward).push(...records)
      }
      const seal={j,k,chain,key,stamp,traces,rows:digest(records),pilot:summary(pilot),
        overlap:summary(overlap),forward:summary(forward)}
      save(root,file,seal,verify||done)
      chain=digest(seal);prev=stamp
      if(records.length)console.log('scored',j,JSON.stringify(j<plan.pilot?seal.pilot:j<plan.forward?seal.overlap:seal.forward))
    }
    if(n===plan.limit)save(root,'summary',{n,chain,policy:[2,3,4].map(i=>prepare(all.slice(-768),i).policy)},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  await run(process.argv[2]?.slice(2),process.argv[3]?Number(process.argv[3]):undefined)
}
