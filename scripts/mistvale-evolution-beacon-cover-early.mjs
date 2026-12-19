// Search-only ablation. Offline selection supplies a round, never the
// target, path, chosen order, forecast, command offset or enemy response.
// Re-run the staged driver from the start and ask for one extra command
// immediately after its own first offensive action in that round.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {original} from './mistvale-evolution-compass-games.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {reserve,accepts} from './mistvale-evolution-pressure-hold.mjs'
import {opportunities} from './mistvale-evolution-beacon-reply.mjs'
import {shortlist} from './mistvale-evolution-beacon-prune.mjs'
import {inspect,history,rays} from './mistvale-evolution-beacon-cover-policy.mjs'
import {home,run as scan} from './mistvale-evolution-beacon-cover-scan.mjs'
const source='0677e7b72a32c2d7a610b7bd1a5968426f07586aa779356a5ac2f130324496e3'
const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-v138-ffa.mjs',...['beacon-cover-timing','beacon-cover-scan',
  'beacon-cover-policy','council-games','maneuver-stage','pressure-hold','rendezvous-play']
  .map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='beacon-early/'+revision
export function probe(M,live,list){
  const pairs=opportunities(M,live,live.seat),used=history(M,list)
  const focus=shortlist(pairs,5,1).filter(t=>used.fired.has(t.target))
  if(!focus.length)return
  const {offer}=inspect(M,live,focus,list)
  if(!offer||!['screen','block'].includes(offer.type))return
  const u=live.units.find(t=>t.id===offer.action.id)
  const guard={...u,x:offer.action.x,y:offer.action.y}
  if(rays(M,M.v4Visible(live),pairs,used).some(r=>r.prior.length===1&&r.prior[0]===u.id&&
    !M.canScreen(r.origin,r.target,guard)))return
  assert.ok(!u.acted&&u.mp>=offer.cost&&!used.spent.has(u.id)&&offer.shot)
  return offer
}
const strikes=(M,a)=>a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack'
export function extend(M,ctx,driver,live,mode,log,pick=probe){
  const list=[]
  let order,seen=false
  return {next(v=live){
    if(!seen&&list.length&&strikes(M,list.at(-1))){
      seen=true
      const offer=pick(M,v,list)
      if(offer){
        order={round:v.round,id:offer.action.id}
        log.push({round:v.round,offer})
        ctx.notify({round:v.round,stage:'early-cover',action:offer.action})
        return offer.action
      }
    }
    const held=order&&mode==='hold'
    const a=driver.next(held?reserve(v,order):v)
    if(held&&!accepts(M,v,a,order.id))throw Error('Incompatible held command '+JSON.stringify(a))
    list.push(a)
    return a
  }}
}
export function controller(M,ctx,model,round,mode,log){
  const start=staged(M,ctx,model,'both',[])
  return v=>{
    const driver=start(v)
    return v.round===round?extend(M,ctx,driver,v,mode,log):driver
  }
}
export async function setup(){
  const base=await scan({verify:true})
  const dir0=join(home,'timing',source)
  const rows=read(join(dir0,'rows.json')),summary=read(join(dir0,'summary.json'))
  assert.equal(digest(summary),source)
  assert.equal(digest(rows),summary.hash)
  assert.equal(summary.scan,base.summary.key)
  const targets=rows.filter(t=>['screen','block'].includes(t.early?.reason))
  assert.equal(targets.length,summary.earlyReady)
  const modes=['free','hold']
  const plan={revision,source,scan:base.summary.hash,targets,modes}
  const key=digest(plan),dir=join(home,'early',key)
  const all=modes.flatMap(mode=>targets.map(t=>{
    const j=base.rows.findIndex(r=>r.id===t.id)
    const {id,index,i,seat,players}=base.rows[j]
    return {id,j,mode,round:t.round,lookup:{index,i,seat,players},file:join(dir,mode,id+'.json.gz'),
      key:digest([key,mode,id])}
  }))
  return {key,dir,plan,base,all}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),get=input(),model=frozen().model.x,repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  await batch(url,workerData,null,t=>{
    const {proof,env}=get(t.lookup),log=[]
    let data=null,error=null
    try{
      data=match(M,proof,ctx=>controller(M,parent(ctx,env.config.policy),model,t.round,t.mode,log))
    }catch(e){
      if(!/^(Illegal FFA command|Incompatible held command)/.test(e.message)||!log.length)throw e
      error=e.message
    }
    const link=digest([t.key,data,log,error])
    if(repeat)assert.equal(packed(t.file).link,link)
    else{
      assert.ok(!existsSync(t.file))
      compress(t.file,{link,data,log,error})
    }
    return link
  })
}
export function validate(get,db,t){
  const {id,j,key,file,lookup,mode,round}=t,task=db.base.db.tasks[j].task
  const src=get(lookup),base=original(task,src)
  const {link,data,log,error}=packed(file)
  assert.equal(link,digest([key,data,log,error]))
  const ref=db.plan.targets.find(r=>r.id===id).early,{offer,offset}=ref
  assert.deepEqual(log,[{round,offer}])
  const before=task.r.results.staged
  const header={id,j,key,mode,round,...lookup,link,offer,offset,before,error}
  if(error){assert.equal(data,null);return {...header,after:null}}
  assert.equal(data.hash,traceHash(data.trace))
  assert.deepEqual(data.trace.slice(0,offset),base.trace.slice(0,offset))
  assert.deepEqual(data.trace[offset],[lookup.seat,round,offer.action])
  assert.deepEqual(data.events.filter(t=>t.stage==='early-cover'),
    [{offset,round,stage:'early-cover',action:offer.action}])
  assert.ok(['attack','skill'].includes(base.trace[offset-1][2].kind))
  assert.equal(base.trace[offset-1][2].id,offer.target)
  const rest=data.trace.slice(offset+1).filter(([s,r,a])=>s===lookup.seat&&r===round&&a.id===offer.action.id)
  const left=rest.some(([,,a])=>a.kind==='move')
  if(mode==='hold')assert.ok(!left)
  const after=check({proof:src.proof,base},data)
  return {...header,after,left,same:after.hash===before.hash,rest:rest.map(t=>t[2])}
}
export function totals(rows){
  const ok=rows.filter(r=>r.after),n=f=>ok.filter(f).length
  return {n:rows.length,valid:ok.length,identical:n(t=>t.same),left:n(t=>t.left),
    old:n(t=>t.before.win),wins:n(t=>t.after.win),
    gained:n(t=>!t.before.win&&t.after.win),lost:n(t=>t.before.win&&!t.after.win)}
}
export async function run({threads=2,verify=false,repeat=false}={}){
  assert.ok([1,2].includes(threads))
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=await setup(),{dir,key,plan,all}=db
  const locked=verify||repeat||existsSync(join(dir,'summary.json'))
  write(dir,'plan',plan,locked)
  const pending=all.filter(t=>!existsSync(t.file))
  if(locked)assert.equal(pending.length,0)
  if(pending.length){
    console.log(JSON.stringify({dir,pending:pending.length}))
    await batch(url,tag+'/play',pending,null,threads)
  }
  const get=input(),rows=all.map(t=>validate(get,db,t))
  const summary={key,hash:digest(rows),modes:Object.fromEntries(plan.modes.map(k=>[k,totals(rows.filter(t=>t.mode===k))])),
    distinct:new Set(rows.filter(t=>t.after).map(t=>t.after.hash)).size}
  write(dir,'rows',rows,locked)
  write(dir,'summary',summary,locked)
  console.log(JSON.stringify(summary))
  const changed=all.filter((_,i)=>rows[i].after&&rows[i].before.win!==rows[i].after.win)
  const proof=join(dir,'repeated.json')
  if(repeat||!existsSync(proof)&&!locked){
    const links=changed.length?await batch(url,tag+'/repeat',changed,null,threads):[]
    write(dir,'repeated',{summary:digest(summary),links},existsSync(proof))
  }
  assert.deepEqual(read(proof),{summary:digest(summary),links:changed.map(t=>packed(t.file).link)})
  return {db,rows,summary}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??2)})
}
