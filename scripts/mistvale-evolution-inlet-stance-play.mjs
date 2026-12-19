import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment,compress} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {game,audit,divergence,runtime,release} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {root as upstream} from './mistvale-evolution-inlet-rung-loop.mjs'
import {replay} from './mistvale-evolution-inlet-selfplay-replay.mjs'
import {driver,offers} from './mistvale-evolution-inlet-stance-policy.mjs'

const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-stance-play.mjs')].sort())
export const store=join(home,'stance-play',revision)
const tag=t=>'p'+t.position+'-c'+t.index+'-x'+t.limit
export function setup(){
  const p=get(upstream,'plan')
  eq([p.split,p.release,p.engine],['search',release,environment()])
  return {revision,release,engine:p.engine,split:'search',source:digest(p),limit:p.limit}
}
export function control(j,prev){
  const dir=join(upstream,'map-'+j),u=get(dir,'ticket'),s=get(upstream,'closed-'+j)
  eq([u.j,s.j,u.chain,s.chain,s.ticket],[j,j,prev,prev,digest(u)])
  const {m}=u
  assert.ok(m.config.seed>0&&m.config.seed<0x80000000&&m.players===m.seats.length)
  eq(m.seats,m.config.races.map((_,k)=>k))
  const ref=verified(dir,digest(u),m,null,'control')
  const rows=get(dir,'rows')
  eq([digest(rows),s.baseline],[s.rows,ref.one.data.trace.length])
  eq(rows.map(r=>[r.seat,r.control,r.b]),m.seats.map(k=>[k,ref.link,terminal(ref.one.data,k)]))
  return {m,ref,source:digest(s)}
}
export function observe(rt,ctx,j,verify){
  const {m,ref,source}=ctx,dir=join(store,'map-'+j)
  const ticket={j,m,source,control:ref.link,revision}
  const existing=existsSync(join(dir,'events.json'))
  save(dir,'ticket',ticket,verify||existing)
  const events=m.seats.map(()=>[])
  eq(audit(rt,m,ref.one),ref.receipt)
  replay(rt.M,rt.mask,m,ref.one.data,(k,r,a)=>a.kind==='attack',(v,a,offset,k)=>{
    const event=offers(rt.M,v,a)
    if(event)events[k].push({...event,offset})
  })
  save(dir,'events',events,verify||existing)
  return {dir,key:digest(ticket),events,ref,m}
}
export function inspect(parent,one,seat,e,t){
  const edits=one.orders[seat].filter(z=>z.stage==='command/stance')
  const {trace}=one.data
  assert.ok(edits.length>=1&&edits.length<=t.limit)
  const f=edits[0]
  eq([divergence(parent,one.data,seat),f.offset,f.action,f.shot,f.position,f.index],
    [e.offset,e.offset,e.orders[t.index].action,e.shot,t.position,t.index])
  eq(parent.trace[e.offset],[seat,e.round,e.prior])
  const fires=new Map(one.orders[seat].filter(z=>z.stage==='command/stance-fire').map(t=>[t.offset,t]))
  for(const z of edits){
    eq(trace[z.offset],[seat,z.round,z.action])
    eq([z.action.id,z.prior.target,z.shot.id],[z.prior.id,z.shot.target,z.prior.id])
    if(fires.has(z.offset+1)){
      eq(trace[z.offset+1],[seat,z.round,z.shot])
      fires.delete(z.offset+1)
    }
  }
  eq(fires.size,0)
  return edits
}
// Cache key binds only the physical intervention on the signed Shoal
// control. Never pass a future branch or its outcome to the driver.
export function trial(rt,frame,seat,t,mode){
  const {dir,m,key,ref,events}=frame
  const {position,index,limit}=t,arm=tag(t),file=path(dir,m,seat,arm)
  const run=()=>game(rt,m,seat,(build)=>driver(build,null,{position,index,limit}),null)
  const fresh=!existsSync(file)
  if(fresh){
    assert.ok(['run','follow'].includes(mode))
    const one=run(),receipt=audit(rt,m,one,seat)
    inspect(ref.one.data,one,seat,events[seat][position],t)
    const request=digest([key,m.i,m.terrain,seat,arm])
    compress(file,{request,one,receipt,link:digest([request,one,receipt])})
  }
  const item=verified(dir,key,m,seat,arm)
  if(!fresh)eq(audit(rt,m,item.one,seat),item.receipt)
  if(mode==='replay')eq(digest(run()),digest(item.one))
  const edits=inspect(ref.one.data,item.one,seat,events[seat][position],t)
  const y=terminal(item.one.data,seat)
  if(fresh)console.log(m.i,seat,arm,edits.length,y.hash,y.win,y.rounds,y.losses)
  return {arm,edits,link:item.link,y}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const p=setup(),unlock=lock(store)
  let rt
  try{
    save(store,'plan',p)
    rt=runtime()
    const frame=observe(rt,control(0,p.source),0,false)
    for(const k of frame.m.seats){
      if(!frame.events[k].length)continue
      const t={position:0,index:0,limit:4}
      const first=trial(rt,frame,k,t,'run')
      if(first.edits.length>1)trial(rt,frame,k,{...t,limit:1},'run')
    }
  }finally{rt?.close();unlock()}
}
