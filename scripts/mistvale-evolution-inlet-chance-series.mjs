// Paired controls for retention, independent battle draws and the
// close-out decision. Fixed before scoring consecutive SEARCH maps.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,statfsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {setPriority,constants} from 'node:os'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources,native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {digest,get,home,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as archive} from './mistvale-evolution-inlet-selfplay-loop.mjs'
import {read} from './mistvale-evolution-inlet-ladder-source.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {action} from './mistvale-evolution-inlet-watchtower-policy.mjs'
import {verifyPrefix} from './mistvale-evolution-inlet-watchtower-trial.mjs'
import {root as forward} from './mistvale-evolution-inlet-splice-forward.mjs'
import {root as pairs,schedule} from './mistvale-evolution-inlet-chance-run.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {load} from './mistvale-evolution-inlet-chance-retain.mjs'
import {fit,assess} from './mistvale-evolution-inlet-chance-learn.mjs'
import {canonical} from './mistvale-evolution-inlet-stance-canonical.mjs'
import {select,student} from './mistvale-evolution-inlet-chance-guard.mjs'

const revision=version([...sources('mistvale-evolution-inlet-chance-series.mjs')].sort())
export const root=join(home,'chance-series',revision)
const eq=assert.deepEqual
const begin=66,unseen=72,end=108
const names=['timing','retained','protected','original','paired','rolling','guarded']
const key=p=>p.offset+'/'+p.k
function frozen(){
  const {dir,model,receipt,key:training}=load(),timing=get(dir,'timing')
  eq([training,receipt.files.timing],['203af5c6f9160454218eef1a8e1431afe20362d6066b0a7d9aed1c71f6ad8c8e',digest(timing)])
  const plan=schedule()
  eq(get(pairs,'plan'),plan)
  const rows=[],raw=[]
  let chain=digest(plan)
  for(let i=0;i<14;i++){
    const item=get(pairs,'closed-'+i),ticket=get(join(pairs,'case-'+i),'ticket')
    eq([item.i,item.key,item.chain,ticket.chain],[i,digest(ticket),chain,chain])
    const {row}=item,{j,seat,offset,k}=ticket.job
    eq([{j,seat,offset,k},ticket.job.i,ticket.job.seat],[plan.jobs[i],row.i,row.seat])
    assert.ok(j<60)
    eq(assess(row.i,row.seat,row.v,item.pairs,plan.draws),row)
    rows.push(row)
    // Give the other arm the same decision rows, same weighting and
    // regression. Its only label is the discovery outcome.
    const {b,y}=item.pairs[0],delta=row.original
    raw.push({i:row.i,seat:row.seat,v:row.v,draws:1,won:+(delta>0),lost:+(delta<0),delta,
      quality:b.win&&y.win?+improves(b,y)-(+improves(y,b)):0})
    eq(item.model,canonical(fit(rows)))
    chain=digest(item)
  }
  return {training,chain,models:{timing,retained:model,original:canonical(fit(raw).live),paired:canonical(fit(rows).live)}}
}
function details(models,name){
  const protect=['protected','guarded'].includes(name)
  const model=models[name==='protected'?'retained':name==='guarded'?'rolling':name]
  return {model,protect}
}
export function tally(stats,rows){
  for(const k of ['all','players'+rows.length]){
    const a=stats[k]??={maps:0,seats:0,base:0,created:0}
    a.maps++
    for(const r of rows){
      a.seats++;a.base+=+r.b.win;a.created+=r.extra.length
      for(const name of names){
        const z=a[name]??={wins:0,saved:0,lost:0,moved:0}
        const y=r[name].y
        z.wins+=+y.win;z.moved+=+(y.hash!==r.b.hash)
        z.saved+=+(!r.b.win&&y.win);z.lost+=+(r.b.win&&!y.win)
      }
    }
  }
}
function arm(M,mask,s,dir,ticket,r,models,old,f,mode){
  const {m}=s,{seat}=r,book=new Map(),ref=s.ref.one.data
  const out={seat,b:r.b,extra:[]}
  for(const t of r.trials)book.set(key(t),{link:t.link,y:t.y})
  function check(q,p){
    const e=r.events.find(e=>e.offset===p.offset),a=action(e,p.k)
    verifyPrefix(ref,q.one.data,seat,e,a)
    eq(q.one.orders[seat].map(t=>[t.why,t.offset,t.action]),[[p.k,p.offset,a]])
    eq(q.receipt.repairs,0)
    return {link:q.link,y:terminal(q.one.data,seat)}
  }
  for(const t of old.extra){
    const q=verified(join(forward,'map-'+ticket.j),f.ticket,m,seat,t.name)
    const value=check(q,t)
    eq(value,{link:t.link,y:t.y});book.set(key(t),value)
  }
  for(const name of names){
    const p=ticket.picks[seat][name],{model,protect}=details(models,name)
    if(!p)out[name]={link:r.baseline,y:r.b}
    else{
      if(!book.has(key(p))){
        const q=runOne(M,mask,m,seat,name,dir,digest(ticket),student(model,protect),mode==='verify'||mode==='replay',false)
        book.set(key(p),check(q,p))
        out.extra.push({name,...p})
      }
      out[name]=book.get(key(p))
    }
    if(name==='rolling')eq(out[name],old.rolling)
    const veto=protect&&!p&&!!ticket.picks[seat][name==='guarded'?'rolling':'retained']
    if(veto||mode==='replay'){
      const q=game(M,mask,m,seat,student(model,protect))
      eq(terminal(q.data,seat),out[name].y)
      if(veto)eq([q.data,q.orders[seat]],[ref,[]])
    }
  }
  return out
}
export async function run(mode,n=end-begin){
  const freeze=frozen(),verify=mode==='verify'||mode==='replay'
  eq([get(archive,'plan').split,get(forward,'plan').split],['search','search'])
  assert.ok(['run','follow','replay','verify'].includes(mode)&&Number.isInteger(n)&&n>0&&n<=end-begin)
  const plan={revision,split:'search',begin,unseen,end,freeze,
    rule:'66-71 retrospective. 72-107 new SEARCH. Same maps and seats, frozen comparisons and a separate online guard comparison. Reference for each pair is V13.12.'}
  const unlock=verify?()=>{}:lock(root)
  let mask,undo
  try{
    save(root,'plan',plan,verify)
    console.log(root)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const seen=new Set(Array.from({length:begin},(_,j)=>get(join(archive,'map-'+j),'ticket').m.terrain))
    eq(seen.size,begin)
    const stop=()=>!verify&&existsSync(join(root,'STOP')),history={},later={}
    let chain=digest(plan),prev=digest(get(archive,'closed-'+(begin-1))),up=digest(get(forward,'closed-'+(begin-1)))
    for(let j=begin;j<begin+n;j++){
      if(stop())return
      while(!existsSync(join(forward,'closed-'+j+'.json'))){
        if(mode!=='follow')throw Error('Forward comparison not ready')
        if(stop())return
        await wait(30000)
      }
      const s=read(j,prev),{m}=s
      assert.ok(!seen.has(m.terrain));seen.add(m.terrain)
      const parent=join(forward,'map-'+j),f=get(forward,'closed-'+j)
      const old=get(parent,'rows'),t=get(parent,'ticket')
      eq([f.chain,f.ticket,f.rows,f.source,t.m],[up,digest(t),digest(old),s.source,m])
      const models={...freeze.models,rolling:t.models.rolling}
      const picks=s.rows.map(r=>Object.fromEntries(names.map(name=>{
        const {model,protect}=details(models,name)
        return [name,select(model,m.config,r.events,protect)]
      })))
      const ticket={j,chain,m,upstream:digest(f),picks}
      const dir=join(root,'map-'+j),file='closed-'+j,closed=existsSync(join(root,file+'.json'))
      if(verify)assert.ok(closed)
      save(dir,'ticket',ticket,verify||closed)
      const rows=[]
      for(const r of s.rows){
        if(stop())return
        const fs=statfsSync(root)
        if(!verify)assert.ok(fs.bavail*fs.bsize>5*1024**3)
        rows.push(arm(M,mask,s,dir,ticket,r,models,old[r.seat],f,mode))
      }
      save(dir,'rows',rows,verify||closed)
      tally(history,rows)
      if(j>=unseen)tally(later,rows)
      const seal={j,chain,ticket:digest(ticket),rows:digest(rows),history,later}
      save(root,file,seal,verify||closed)
      chain=digest(seal);prev=s.source;up=digest(f)
      console.log('closed',j,JSON.stringify((j>=unseen?later:history).all))
    }
    if(begin+n===end)save(root,'summary',{chain,history,later},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  await run(process.argv[2]?.slice(2),process.argv[3]?Number(process.argv[3]):undefined)
}
