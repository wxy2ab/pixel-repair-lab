// Frozen SEARCH comparison. The only training difference between the two
// students is how they generalize the same 51-map demonstration archive.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,statfsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources,native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {action} from './mistvale-evolution-inlet-watchtower-policy.mjs'
import {verifyPrefix} from './mistvale-evolution-inlet-watchtower-trial.mjs'
import {root as archive} from './mistvale-evolution-inlet-selfplay-loop.mjs'
import {read} from './mistvale-evolution-inlet-ladder-source.mjs'
import {root as input} from './mistvale-evolution-inlet-splice-forward.mjs'
import {root as source} from './mistvale-evolution-inlet-splice-timing.mjs'
import {player as linear} from './mistvale-evolution-inlet-splice-student.mjs'
import {choose} from './mistvale-evolution-inlet-splice-learn.mjs'
import {player as timed} from './mistvale-evolution-inlet-splice-timing-policy.mjs'
import {select} from './mistvale-evolution-inlet-splice-timing-learn.mjs'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-splice-timing-series.mjs')].sort())
export const root=join(home,'splice-timing-series',revision)
const trained='41c9ca5278cba93132d96e7b2615da59383c2067b03343768c193bb608533344'
const begin=72,limit=36
const tag=t=>t.offset+'/'+t.k
const build=(_M,_ctx,base)=>base
function frozen(){
  const dir=join(source,trained),receipt=get(dir,'receipt')
  const base=get(dir,'base'),model=get(dir,'model')
  eq([digest(receipt),receipt.split,digest(base),digest(model)],[trained,'search',receipt.base,receipt.model])
  return {base,model}
}
function add(stats,rows){
  const k=rows.length
  for(const key of ['all','players'+k]){
    const a=stats[key]??={maps:0,seats:0,control:0,linear:0,timed:0,different:0,gain:0,loss:0,extra:0}
    a.maps++
    for(const {b,old,next,extra} of rows){
      a.seats++;a.control+=+b.win;a.linear+=+old.y.win;a.timed+=+next.y.win
      a.different+=+(old.link!==next.link);a.gain+=+(!old.y.win&&next.y.win)
      a.loss+=+(old.y.win&&!next.y.win);a.extra+=extra
    }
  }
}
function resolve(rt,s,parent,f,ticket,dir,models,mode){
  const {m}=s,seat=parent.seat,prior=get(join(input,'map-'+ticket.j),'rows')
  eq(digest(prior),f.rows)
  const results=new Map()
  for(const t of parent.trials)results.set(tag(t),{y:t.y,link:t.link})
  for(const t of prior[seat].extra){
    const q=verified(join(input,'map-'+ticket.j),f.ticket,m,seat,t.name)
    eq([q.link,q.receipt.repairs,terminal(q.one.data,seat)],[t.link,0,t.y])
    const e=parent.events.find(x=>x.offset===t.offset)
    verifyPrefix(s.ref.one.data,q.one.data,seat,e,action(e,t.k))
    results.set(tag(t),{y:t.y,link:t.link})
  }
  const row={seat,b:parent.b,extra:0}
  for(const [key,driver] of [['old',linear(build,models.base)],['next',timed(build,models.model)]]){
    const p=ticket.orders[seat][key]
    if(!p){row[key]={y:parent.b,link:parent.baseline};continue}
    if(!results.has(tag(p))){
      const q=runOne(rt.M,rt.mask,m,seat,key,dir,digest(ticket),driver,mode==='verify',false)
      const e=parent.events.find(x=>x.offset===p.offset)
      verifyPrefix(s.ref.one.data,q.one.data,seat,e,action(e,p.k))
      eq(q.receipt.repairs,0)
      results.set(tag(p),{y:terminal(q.one.data,seat),link:q.link})
      row.extra++
    }
    row[key]=results.get(tag(p))
  }
  return row
}
export async function run(mode,n){
  const models=frozen(),verify=mode==='verify'
  assert.ok(['run','verify','follow'].includes(mode)&&Number.isInteger(n)&&n>0&&n<=limit)
  const plan={revision,split:'search',trained,begin,limit,
    rule:'All seats on 36 consecutive new SEARCH maps against V13.12. Compare the first public intervention of each frozen student. No refits during the comparison.'}
  eq([get(input,'plan').split,get(archive,'plan').split],['search','search'])
  const unlock=verify?()=>{}:lock(root)
  let rt,undo
  try{
    save(root,'plan',plan,verify)
    console.log(root)
    const stop=()=>!verify&&existsSync(join(root,'STOP')),stats={}
    const seen=new Set(Array.from({length:51},(_,j)=>get(join(archive,'map-'+j),'ticket').m.terrain))
    eq(seen.size,51)
    let chain=digest(plan)
    for(let j=begin;j<begin+n;j++){
      if(stop())return
      while(!existsSync(join(input,'closed-'+j+'.json'))){
        if(mode!=='follow')throw Error('Missing forward map '+j)
        if(stop())return
        await wait(60000)
      }
      if(!rt){
        const M=native()
        undo=installKnownForts(M);rt={M,mask:protectedView(M)}
      }
      const s=read(j,digest(get(archive,'closed-'+(j-1)))),{m}=s
      assert.ok(!seen.has(m.terrain));seen.add(m.terrain)
      const f=get(input,'closed-'+j)
      eq([f.j,f.source],[j,s.source])
      const dir=join(root,'map-'+j),file='closed-'+j,closed=existsSync(join(root,file+'.json'))
      const orders=s.rows.map(r=>({old:choose(models.base,m.config,r.events),next:select(models.model,m.config,r.events)}))
      const ticket={j,chain,m,source:digest(f),orders}
      save(dir,'ticket',ticket,closed||verify)
      const rows=[]
      for(const r of s.rows){
        if(stop())return
        const fs=statfsSync(root)
        if(!verify)assert.ok(fs.bsize*fs.bavail>5*1024**3)
        rows.push(resolve(rt,s,r,f,ticket,dir,models,mode))
      }
      save(dir,'rows',rows,closed||verify)
      add(stats,rows)
      const data={j,chain,ticket:digest(ticket),rows:digest(rows),stats}
      save(root,file,data,closed||verify)
      chain=digest(data)
      console.log('closed',j,JSON.stringify(stats.all))
    }
    if(n===limit)save(root,'summary',{chain,stats},verify)
  }finally{rt?.mask.close();undo?.();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  await run(process.argv[2]?.slice(2),Number(process.argv[3]??limit))
}
