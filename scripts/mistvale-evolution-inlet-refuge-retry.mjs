// Extend six complete public strategies with six alternative supply and
// deployment plans. All arms run on all eligible seats (including wins).
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {statfsSync,existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {setPriority,constants} from 'node:os'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,save,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as source} from './mistvale-evolution-inlet-selfplay-loop.mjs'
import {initial,read} from './mistvale-evolution-inlet-ladder-source.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {root as earlier} from './mistvale-evolution-inlet-refuge-all.mjs'
import {styles,offense,vector} from './mistvale-evolution-inlet-refuge-all-live.mjs'
import {player as push} from './mistvale-evolution-inlet-refuge-counter.mjs'
import {player as guard} from './mistvale-evolution-inlet-refuge-policy.mjs'
import {player as rush,options} from './mistvale-evolution-inlet-refuge-vanguard.mjs'
import {select,queue,learn,extra,summary} from './mistvale-evolution-inlet-refuge-retry-learn.mjs'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-refuge-retry.mjs')].sort())
export const root=join(home,'refuge-retry',revision)
const early=[54,18,27]
export function series(limit){
  const order=Array.from({length:limit},(_,j)=>j)
  return [...early,...order.filter(j=>!early.includes(j))]
}
function controller(model){
  return (M,ctx,base,record)=>{
    let play=base
    return v=>{
      if(v.round===4){
        const k=select(model,vector(M,v))
        if(extra.includes(k))play=rush(extra.indexOf(k))(M,ctx,base,record)
        else if(styles.includes(k))play=(offense.includes(k)?push:guard)(k)(M,ctx,base,record)
      }
      return play(v)
    }
  }
}
function play(M,mask,dir,ticket,r,before,ref,mode,stop){
  const {m}=ticket,key=digest(ticket),{seat,live}=r,arms={...before.arms}
  const verify=mode==='verify'||mode==='replay'
  for(const name of r.order.filter(k=>extra.includes(k))){
    if(stop())return null
    const fs=statfsSync(root)
    if(!verify)assert.ok(fs.bavail*fs.bsize>=5*1024**3)
    const id=extra.indexOf(name),driver=rush(id)
    const q=runOne(M,mask,m,seat,name,dir,key,driver,verify,mode==='replay')
    const {data}=q.one,events=q.one.orders[seat],y=terminal(data,seat)
    eq([data.combat,data.terrain,q.receipt.repairs],[ref.combat,m.terrain,0])
    if(!events.length)eq(data,ref)
    else{
      const off=events[0].offset
      eq(data.trace.slice(0,off),ref.trace.slice(0,off))
      for(const e of events){
        assert.ok(e.round>=options[id].start&&e.round<=options[id].start+1&&e.index===id)
        eq(data.trace[e.offset],[seat,e.round,e.action])
      }
    }
    if(!verify&&improves(r.b,y))eq(digest(game(M,mask,m,seat,driver)),digest(q.one))
    arms[name]={link:q.link,y,count:events.length,shots:events.filter(e=>e.why==='strike')}
    if(!verify)console.log('arm',m.i,seat,name,+r.b.win,+y.win,y.rounds,y.losses)
  }
  if(live!=='base'||mode==='replay'){
    const one=game(M,mask,m,seat,controller(ticket.model))
    eq(terminal(one.data,seat),live==='base'?r.b:arms[live].y)
  }
  return {i:m.i,n:m.players,...r,arms}
}
export async function run(mode,n=360){
  const verify=mode==='verify'||mode==='replay',parent=get(earlier,'plan')
  eq([parent.source,parent.split,parent.limit],[initial(),'search',360])
  assert.ok(['run','verify','follow','replay'].includes(mode)&&Number.isSafeInteger(n)&&n>0&&n<=parent.limit)
  const plan={revision,split:'search',source:digest(parent),order:series(parent.limit),unseen:72,options,
    rule:'Run six more plans on every seat of each open leader map. First three pilot maps are prespecified. After index 71 report separately. Update ranking and play only on whole maps.'}
  const unlock=verify?()=>{}:lock(root)
  let undo,mask
  try{
    save(root,'plan',plan,verify)
    console.log(root)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const history=[],later=[],seen=new Set(),stop=()=>!verify&&existsSync(join(root,'STOP'))
    let chain=digest(plan)
    for(const [k,j] of plan.order.slice(0,n).entries()){
      if(stop())return
      const part='closed-'+j
      while(!existsSync(join(earlier,part+'.json'))){
        if(mode!=='follow')throw Error('Missing complete upstream map '+j)
        if(stop())return
        await wait(30000)
      }
      const upstream=get(earlier,part),from=get(source,part),header=get(join(source,'map-'+j),'ticket')
      eq([upstream.j,upstream.source,upstream.chain,from.ticket],
        [j,digest(from),j?digest(get(earlier,'closed-'+(j-1))):plan.source,digest(header)])
      const {m}=header,dir=join(root,'map-'+j),file='closed-'+k
      assert.ok(!seen.has(m.terrain)&&m.config.seed>0&&m.config.seed<0x80000000)
      seen.add(m.terrain)
      const closed=existsSync(join(root,file+'.json')),rows=[]
      if(verify)assert.ok(closed)
      let key=null
      if(m.config.victory==='leaders'&&!m.config.townLimits?.actions){
        const s=read(j,j?digest(get(source,'closed-'+(j-1))):initial())
        const d=join(earlier,'map-'+j),prior=get(d,'rows'),t=get(d,'ticket')
        eq([digest(prior),digest(t),t.m],[upstream.rows,upstream.link,m])
        eq(prior.map(x=>[x.seat,x.b,x.v]),s.rows.map(x=>[x.seat,x.b,t.jobs[x.seat].v]))
        const model=learn(history.slice(-768))
        const jobs=prior.map(({seat,b,v})=>({seat,b,v,live:select(model,v),order:queue(model,v,b)}))
        const ticket={k,j,m,model,chain,jobs,upstream:digest(upstream)}
        save(dir,'ticket',ticket,verify||closed)
        key=digest(ticket)
        for(const job of jobs){
          if(stop())return
          const item='seat-'+job.seat
          const row=closed&&!verify?get(dir,item):play(M,mask,dir,ticket,job,prior[job.seat],s.ref.one.data,mode,stop)
          if(!row)return
          save(dir,item,row,verify||closed);rows.push(row)
        }
        save(dir,'rows',rows,verify||closed)
        history.push(...rows)
        if(j>=plan.unseen)later.push(...rows)
      }
      const seal={k,j,chain,key,source:digest(upstream),rows:digest(rows),stats:summary(history),later:summary(later)}
      save(root,file,seal,verify||closed)
      chain=digest(seal)
      if(rows.length)console.log('closed',k,j,JSON.stringify(seal.stats.search))
    }
    if(n===parent.limit)save(root,'summary',{chain,stats:summary(history),later:summary(later),model:learn(history)},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  await run(process.argv[2]?.slice(2),process.argv[3]?Number(process.argv[3]):undefined)
}
