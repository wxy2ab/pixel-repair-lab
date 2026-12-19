// Freeze two students, then evaluate a third student which trains on
// *earlier* maps and fully sealed single-intervention SEARCH data only.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,statfsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources,native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {action} from './mistvale-evolution-inlet-watchtower-policy.mjs'
import {verifyPrefix} from './mistvale-evolution-inlet-watchtower-trial.mjs'
import {read,has} from './mistvale-evolution-inlet-ladder-source.mjs'
import {root as origin} from './mistvale-evolution-inlet-selfplay-loop.mjs'
import {root as lab} from './mistvale-evolution-inlet-splice-lab.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {checkpoint} from './mistvale-evolution-inlet-splice-teach.mjs'
import {choose,fit,sample} from './mistvale-evolution-inlet-splice-learn.mjs'
import {player} from './mistvale-evolution-inlet-splice-student.mjs'

const revision=version([...sources('mistvale-evolution-inlet-splice-forward.mjs')].sort())
export const root=join(home,'splice-forward',revision)
const eq=assert.deepEqual
const begin=48,unseen=54,arms=['prior','fixed','rolling']
const parent=(_M,_ctx,base)=>base
function options(c,r){
  return {c,r,samples:r.trials.map(t=>sample(c,r,t,t.y))}
}
export function select(models,c,r){
  return Object.fromEntries(arms.map(k=>[k,choose(models[k],c,r.events)]))
}
export function record(t,tag,out){
  const current=t[tag]??={maps:0,seats:0,base:0,prior:0,fixed:0,rolling:0,different:0,saved:0,lost:0,created:0}
  current.maps++
  for(const r of out){
    current.seats++;current.base+=+r.b.win
    for(const name of arms)current[name]+=+r[name].y.win
    current.different+=+(r.prior.link!==r.fixed.link)
    current.saved+=+(!r.b.win&&r.rolling.y.win)
    current.lost+=+(r.b.win&&!r.rolling.y.win)
    current.created+=r.extra.length
  }
}
function warm(snap){
  const labels=get(snap.dir,'labels'),data=[],seen=new Set()
  eq(digest(labels),snap.receipt.labels)
  for(let j=0;j<begin;j++){
    const dir=join(origin,'map-'+j),t=get(dir,'ticket'),r=get(dir,'rows'),seal=get(origin,'closed-'+j)
    eq([seal.ticket,seal.rows],[digest(t),digest(r)])
    seen.add(t.m.terrain)
    for(const row of r){
      const x=labels[data.length]
      eq([x.i,x.seat],[row.i,row.seat])
      data.push({r:row,c:t.m.config,samples:x.samples})
    }
  }
  eq([fit(data),labels.length,seen.size],[snap.model,data.length,begin])
  return {data,seen}
}
// Bring in later completed rescues of older games, never a future block.
// Replay uses the source cursor saved *before* each map, even if more
// archive blocks have subsequently completed.
function feedback(data,first){
  const dir=join(lab,'block-'+first),t=get(dir,'ticket'),rows=get(dir,'rows')
  const seal=get(lab,'closed-'+(first+5))
  eq([t.first,seal.ticket,seal.rows],[first,digest(t),digest(rows)])
  let added=0
  for(const row of rows){
    const f=join(dir,row.i+'-'+row.seat),ticket=get(f,'ticket')
    eq([digest(ticket),ticket.chain],[row.key,seal.ticket])
    if(ticket.job.plan.length)continue
    const index=data.findIndex(x=>x.r.i===row.i&&x.r.seat===row.seat)
    if(index===-1)continue
    const item=data[index]
    eq(item.r.baseline,ticket.job.link)
    for(const z of row.attempts){
      if(!z.y)continue
      const {edit}=z.pick,aligned=item.samples.find(s=>s.offset===edit.offset&&s.k===edit.k)
      const sampleRow=sample(item.c,item.r,edit,z.y)
      if(aligned){eq(aligned,sampleRow);continue}
      const q=verified(f,row.key,ticket.m,row.seat,z.arm)
      eq([q.link,q.receipt.repairs,terminal(q.one.data,row.seat)],[z.link,0,z.y])
      item.samples.push(sampleRow);added++
    }
  }
  return {first,proof:digest(seal),added}
}
function decide(rt,s,r,ticket,dir,mode){
  const {m,ref}=s,{seat}=r,key=digest(ticket),choice=ticket.picks[seat]
  const out={i:m.i,seat,b:r.b,extra:[]},known=new Map()
  const id=p=>p.offset+'/'+p.k
  for(const t of r.trials)known.set(id(t),{y:t.y,link:t.link})
  for(const name of arms){
    const p=choice[name]
    if(!p){out[name]={y:r.b,link:r.baseline};continue}
    if(!known.has(id(p))){
      const driver=player(parent,ticket.models[name])
      const q=runOne(rt.M,rt.mask,m,seat,name,dir,key,driver,['verify','replay'].includes(mode),mode==='replay')
      const e=r.events.find(x=>x.offset===p.offset)
      const a=action(e,p.k)
      verifyPrefix(ref.one.data,q.one.data,seat,e,a)
      eq(q.one.orders[seat].map(t=>[t.why,t.offset,t.action]),[[p.k,p.offset,a]])
      eq(q.receipt.repairs,0)
      const result={y:terminal(q.one.data,seat),link:q.link}
      known.set(id(p),result)
      out.extra.push({...p,...result,name})
    }
    out[name]=known.get(id(p))
  }
  return out
}
export async function run(mode,n){
  const verify=['verify','replay'].includes(mode)
  const snap=await checkpoint(2,true),{data,seen}=warm(snap)
  const base=get(origin,'plan')
  eq(base.split,'search')
  assert.ok(['verify','replay','run','follow'].includes(mode)&&Number.isInteger(n)&&n>0&&n<=base.limit-begin)
  const plan={revision,split:base.split,begin,unseen,limit:base.limit-begin,checkpoint:snap.key,
    rule:'Frozen students with and without extra probes, plus online updates. Every SEARCH map and seat. From index 54 report separately. Masked V13.12 opponents.'}
  const unlock=verify?()=>{}:lock(root)
  let mask,undo
  try{
    save(root,'plan',plan,verify)
    console.log(root)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const stats={},forward={},stop=()=>!verify&&existsSync(join(root,'STOP'))
    let chain=digest(plan),prev=snap.receipt.source,cursor=0
    for(let k=0;k<n;k++){
      if(stop())return
      const j=begin+k,dir=join(root,'map-'+j),file='closed-'+j
      while(!has(j)){
        if(mode!=='follow')throw Error('Missing SEARCH map '+j)
        if(stop())return
        await wait(30000)
      }
      const closed=existsSync(join(root,file+'.json'))
      const prepared=existsSync(join(dir,'ticket.json'))
      assert.ok(!verify||closed)
      const old=prepared?get(dir,'ticket'):null
      const incoming=[]
      while(cursor+6<=j&&(old?cursor<old.cursor:existsSync(join(lab,'closed-'+(cursor+5)+'.json')))){
        incoming.push(feedback(data,cursor));cursor+=6
      }
      const models={prior:snap.prior,fixed:snap.model,rolling:fit(data)}
      const s=read(j,prev),{m}=s
      assert.ok(!seen.has(m.terrain));seen.add(m.terrain)
      const picks=s.rows.map(r=>select(models,m.config,r))
      const ticket={j,chain,prev,m,models,cursor,incoming,picks}
      save(dir,'ticket',ticket,prepared||verify)
      const rows=[]
      for(const r of s.rows){
        if(stop())return
        if(!verify){
          const fs=statfsSync(root)
          assert.ok(fs.bavail*fs.bsize>=5*1024**3)
        }
        const f='seat-'+r.seat
        const row=closed&&!verify?get(dir,f):decide({M,mask},s,r,ticket,dir,mode)
        eq([row.i,row.seat,row.b],[m.i,r.seat,r.b])
        save(dir,f,row,verify||closed)
        rows.push(row)
      }
      save(dir,'rows',rows,closed||verify)
      for(const row of rows){
        const r=s.rows[row.seat],a=options(m.config,r)
        for(const t of row.extra)a.samples.push(sample(a.c,r,t,t.y))
        data.push(a)
      }
      if(data.length>2048)data.splice(0,data.length-2048)
      for(const h of j>=unseen?[stats,forward]:[stats]){
        record(h,'all',rows);record(h,'players'+m.players,rows)
      }
      const seal={j,chain,ticket:digest(ticket),rows:digest(rows),source:s.source,stats,forward}
      save(root,file,seal,verify||closed)
      chain=digest(seal);prev=s.source
      console.log('closed',j,JSON.stringify(stats.all))
    }
    if(n===plan.limit)save(root,'summary',{chain,stats,forward},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const mode=process.argv[2]?.slice(2)
  await run(mode,Number(process.argv[3]??(mode==='follow'?get(origin,'plan').limit-begin:1)))
}
