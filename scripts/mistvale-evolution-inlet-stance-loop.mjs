// Consume only committed all-Shoal SEARCH games. Keep the action generator
// and its physical trials independent of the learner and its diagnostics.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,statfsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,save,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {runtime,game} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {root as upstream} from './mistvale-evolution-inlet-rung-loop.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {store,setup,control,observe,trial} from './mistvale-evolution-inlet-stance-play.mjs'
import {player} from './mistvale-evolution-inlet-stance-policy.mjs'
import {fit,advance,plan,labels} from './mistvale-evolution-inlet-stance-learn.mjs'
import {canonical} from './mistvale-evolution-inlet-stance-canonical.mjs'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-stance-loop.mjs')].sort())
export const root=join(home,'stance-loop',revision)
const descriptor=p=>({revision,split:p.split,input:digest(p),limit:p.limit,
  protocol:'Shoal. Compare same weapon and target after repositioning. Pair the first choice at horizons one and four. Search later choices separately. No defaults or DEV.'})
const same=(a,b)=>a&&b&&a.position===b.position&&a.index===b.index&&a.limit===b.limit

// If the longer policy never makes a second change, its one-change
// counterpart issues the exact same commands. Retain one physical record.
export function collect(options,b,play,wide){
  const trials=[]
  if(!options)return {live:null,y:b,trials}
  const {paired,live,later}=options
  const run=(c,kind)=>({...c,kind,...play(c)})
  const repeat=run(paired[0],'pair')
  trials.push(repeat)
  const single=repeat.edits.length===1?{...repeat,...paired[1],alias:true}:run(paired[1],'pair')
  trials.push(single)
  const missing=live&&!trials.some(t=>same(t,live))
  if(missing){
    assert.ok(same(live,later))
    trials.push(run(live,'live'))
  }else if(later&&(wide||!trials.some(t=>improves(b,t.y)))){
    trials.push(run(later,'search'))
  }
  const match=trials.find(t=>same(t,live))
  eq(!!match,!!live)
  return {live:match?.arm??null,y:match?.y??b,trials}
}
function runMap(rt,frame,weights,mode,stop,dir){
  const {m,events,ref}=frame,rows=[]
  for(const seat of m.seats){
    if(stop())return
    const b=terminal(ref.one.data,seat),options=canonical(plan(events[seat],b,weights))
    const r=collect(options,b,c=>trial(rt,frame,seat,c,mode),weights.wide)
    if(mode==='replay'){
      const actual=game(rt,m,seat,player,weights.model)
      const expected=r.live?verified(frame.dir,frame.key,m,seat,r.live):ref
      eq(digest(actual),digest(expected.one))
    }
    const row={i:m.i,seat,control:ref.link,b,offers:events[seat].length,...r}
    save(dir,'seat-'+seat,row,mode==='verify'||mode==='replay')
    rows.push(row)
    console.log('seat',m.i,seat,r.live,b.win,r.y.win,r.trials.length)
  }
  return rows
}
function begin(p){
  return {chain:digest(descriptor(p)),prev:p.source,history:[],diag:{bad:0,dry:0},seen:new Set()}
}
function prepare(j,s,ctx,dir,verify){
  const {m,ref,source}=ctx
  assert.ok(!s.seen.has(m.terrain)&&!s.seen.has(m.config.seed))
  s.seen.add(m.terrain);s.seen.add(m.config.seed)
  const weights=fit(s.history,s.diag)
  const ticket={j,chain:s.chain,m,source,control:ref.link,weights,history:digest(s.history)}
  save(dir,'ticket',ticket,verify)
  return ticket
}
function close(s,dir,ticket,rows,events,verify){
  const {j,m,chain,source}=ticket
  eq(rows.map(t=>[t.i,t.seat,t.control,t.offers]),
    m.seats.map(k=>[m.i,k,ticket.control,events[k].length]))
  const data=labels(rows)
  save(dir,'rows',rows,verify)
  save(dir,'labels',data,verify)
  s.diag=advance(s.diag,rows)
  s.history.push(...data)
  if(s.history.length>4096)s.history.splice(0,s.history.length-4096)
  const weights=fit(s.history,s.diag)
  save(dir,'model',weights,verify)
  const seal={j,chain,source,ticket:digest(ticket),events:digest(events),rows:digest(rows),
    labels:digest(data),model:digest(weights),diag:s.diag}
  save(root,'closed-'+j,seal,verify)
  s.prev=source;s.chain=digest(seal)
  return weights
}
function restore(j,s,ctx){
  const dir=join(root,'map-'+j)
  const events=get(join(store,'map-'+j),'events')
  const t=prepare(j,s,ctx,dir,true)
  const rows=get(dir,'rows')
  for(const r of rows){
    eq(r,get(dir,'seat-'+r.seat))
    eq(r.b,terminal(ctx.ref.one.data,r.seat))
    const planned=canonical(plan(events[r.seat],r.b,t.weights))
    const cached=collect(planned,r.b,c=>{
      const q=r.trials.find(z=>same(z,c))
      assert.ok(q&&!q.alias)
      const {arm,edits,link,y}=q
      return {arm,edits,link,y}
    },t.weights.wide)
    eq([cached.live,cached.y,cached.trials],[r.live,r.y,r.trials])
  }
  return close(s,dir,t,rows,events,true)
}
export function extract(n){
  const p=setup(),s=begin(p)
  assert.ok(Number.isSafeInteger(n)&&n>0&&n<=p.limit)
  save(store,'plan',p,true)
  save(root,'plan',descriptor(p),true)
  let result
  for(let j=0;j<n;j++)result=restore(j,s,control(j,s.prev))
  return result.model
}

export async function run(mode,n){
  assert.ok(['follow','run','verify','replay'].includes(mode))
  const verify=mode==='verify'||mode==='replay',p=setup(),s=begin(p)
  assert.ok(Number.isSafeInteger(n)&&n>0&&n<=p.limit)
  const unlock=verify?()=>{}:lock(store)
  let rt,release
  try{
    release=verify?()=>{}:lock(root)
    save(store,'plan',p,verify)
    save(root,'plan',descriptor(p),verify)
    console.log(root)
    const stop=()=>!verify&&[root,store].some(d=>existsSync(join(d,'STOP')))
    for(let j=0;j<n;j++){
      if(stop())return
      while(!existsSync(join(upstream,'closed-'+j+'.json'))){
        if(mode!=='follow')throw Error('Waiting for committed Rung SEARCH map '+j)
        if(stop())return
        await wait(30000)
      }
      const ctx=control(j,s.prev)
      const closed=existsSync(join(root,'closed-'+j+'.json'))
      if(verify)assert.ok(closed)
      if(closed&&!verify)restore(j,s,ctx)
      else{
        rt??=runtime()
        const disk=statfsSync(root)
        if(!verify)assert.ok(disk.bavail*disk.bsize>=5*1024**3,'Insufficient storage')
        const dir=join(root,'map-'+j)
        const frame=observe(rt,ctx,j,verify)
        const t=prepare(j,s,ctx,dir,verify)
        const rows=runMap(rt,frame,t.weights,mode,stop,dir)
        if(!rows)return
        close(s,dir,t,rows,frame.events,verify)
      }
      console.log('closed',j,JSON.stringify(s.diag.total))
    }
    if(n===p.limit)save(root,'summary',{chain:s.chain,diag:s.diag},verify)
  }finally{rt?.close();release?.();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const mode=process.argv[2]?.slice(2)
  await run(mode,Number(process.argv[3]??(mode==='follow'?setup().limit:1)))
}
