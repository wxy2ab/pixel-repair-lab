// Additional offline search for the seats for which every fixed execution
// was unsuccessful. Its results never alter either matched benchmark.
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {native,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {get,path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {model} from './mistvale-evolution-cairn-fit.mjs'
import {home,game} from './mistvale-evolution-estuary-series.mjs'
import {execute} from './mistvale-evolution-delta-mutate.mjs'
import {shelter,responses} from './mistvale-evolution-cairn-shelter.mjs'
import {rebuild,repairs} from './mistvale-evolution-cairn-rebuild.mjs'
import {monitor} from './mistvale-evolution-estuary-force.mjs'
import {mobilize} from './mistvale-evolution-estuary-scout.mjs'
import {styles} from './mistvale-evolution-estuary-contact.mjs'
import {improves} from './mistvale-evolution-estuary-learn.mjs'

const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-estuary-rescue.mjs')])
const tag='estuary-rescue/'+revision,origin='a0fa5659c00e492a5a69a7b05d684792b1f3751583b3b06bf0e27d586acd3d1a'
export function setup(){
  const from=join(home,'bootstrap',origin),old=get(from,'plan'),s=get(from,'summary'),folds=get(from,'folds')
  const risk=model(63)
  assert.deepEqual([digest(old),s.key,old.engine,old.split,s.hash,old.risk],
    [origin,origin,environment(),'search',digest(folds),risk.key])
  const by=new Map()
  for(const [key,hash] of old.inputs){
    const d=join(home,'series',key),p=get(d,'plan')
    assert.deepEqual([digest(p),p.split,get(d,'summary').hash],[key,'search',hash])
    for(const m of p.maps){
      if(!p.options.anchor)continue
      assert.ok(m.config.seed<0x80000000&&!by.has(m.i))
      by.set(m.i,m)
    }
  }
  const before=folds.flatMap(t=>t.rows)
  const tasks=before.filter(t=>!Object.values(t.results).some(r=>r.win)).map(t=>{
    const map=by.get(t.i)
    assert.ok(map.seats.includes(t.seat)&&map.index===t.index)
    return {map,seat:t.seat,base:t.results.base,seen:[...new Set(Object.values(t.results).map(r=>r.hash))]}
  })
  assert.equal(tasks.length,196)
  const plan={revision,origin,hash:s.hash,risk:risk.key,engine:old.engine,split:'search',tasks}
  const key=digest(plan),dir=join(home,'rescue',key)
  return {plan,key,dir,before,risk:risk.m}
}
// Alternate the same two tempo choices while varying purchases and the
// guard transition. Only the offline proposer sees the preceding results.
export function suggestion(base,paid){
  const r=paid.at(-1),j=paid.length
  const urgent=base.rounds<=9||base.timeout
  const early=urgent?j%2===0:j%2===1
  const cycle=Math.floor(j/2)
  const contact=Math.min(10,Math.max(4,(r?.out??base.rounds)-1))
  const hurry=r?.attacks===0||r?.duplicate
  const save=r?.attacks>0&&!r.result.win
  const first=early?['horn','aim','shield','plate']:['plate','medic','horn','aim']
  const next=early?['aim','horn','aim','medic']:['medic','horn','shield','plate']
  const build={arm:early?['pair','spear','pair','spear'][cycle%4]:['bulwark','ward','funded','veil'][cycle%4],
    start:Math.min(4,(early?2:3)+(cycle%2)),first:first[cycle%4],next:next[cycle%4],delay:2+cycle%2}
  return {tempo:early?'rush':'cover',build,at:early?contact:4+cycle%3,
    guard:early?save?'brace':'gather':cycle%2?'brace':'keep',
    march:cycle%2===0?null:{runner:hurry?'bow':'fast',until:early?6:5,reveal:5},
    keep:early?8:26,minimum:early?.45:.62,rebuild:save?'split':'return'}
}
function strategy(M,ctx,base,record,risk,q){
  const aim=monitor(M,ctx,base,record,{...styles.contact.strike,minimum:q.minimum,keep:q.keep})
  const assault=execute(M,ctx,aim,record,q.build)
  const move=q.march?mobilize(M,ctx,assault,record,q.march):assault
  const cover=shelter(M,ctx,move,risk,responses[q.guard],record)
  return rebuild(M,ctx,v=>v.round>=q.at?cover(v):move(v),record,repairs[q.rebuild])
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=observer(M),{dir,key,plan,risk}=setup()
  batch(url,tag,null,({idx,max,verify,rerun})=>{
    const {map,seat,base,seen}=plan.tasks[idx],{index,i,players}=map
    const known=new Set(seen),paid=[]
    let first=0,best
    for(let n=1;n<=max&&(!first||n<=Math.max(4,first+1));n++){
      const q=suggestion(base,paid),arm='try'+n+'-'+digest(q).slice(0,12),file=path(dir,map,seat,arm)
      const start=()=>game(M,mask,map,seat,(P,ctx,base,record)=>strategy(P,ctx,base,record,risk,q))
      const fresh=!existsSync(file)
      if(fresh){
        assert.ok(!verify)
        const one=start(),receipt=check(M,map,one,seat),request=digest([key,i,map.terrain,seat,arm])
        compress(file,{request,one,receipt,link:digest([request,one,receipt])})
      }
      const {one,receipt,link}=verified(dir,key,map,seat,arm)
      if(!fresh)assert.deepEqual(check(M,map,one,seat),receipt)
      const d=one.data,result=terminal(d,seat)
      assert.equal(d.repairs.length,0)
      if(result.win||rerun)assert.equal(digest(one),digest(start()))
      const attacks=d.trace.filter(([k,,a])=>k===seat&&a.kind==='attack').length
      const item={arm,n,q,attacks,out:d.result.outAt[seat]??result.rounds,result,link,duplicate:known.has(result.hash)}
      known.add(result.hash);paid.push(item)
      if(result.win){
        first||=n
        if(!best||improves(best.result,result))best=item
      }
    }
    return {i,index,seat,players,idx,first,best:best?.n??0,paid}
  })
}
export async function search(max=4,verify=false,rerun=false){
  assert.ok(Number.isInteger(max)&&max>=4&&max<=8)
  const {plan,key,dir,before}=setup(),out=join(dir,'budget-'+max)
  const closed=verify||rerun||existsSync(join(out,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    const jobs=plan.tasks.map((t,idx)=>({idx,max,verify:closed,rerun}))
    console.log(JSON.stringify({key,max,n:jobs.length}))
    const rows=await batch(url,tag,jobs,null,Number(process.env.ESTUARY_THREADS||6))
    const attempts=rows.flatMap(t=>t.paid),pending=rows.filter(t=>!t.best).map(({i,index,seat,players})=>({index,i,seat,players}))
    const left=new Set(pending.map(t=>t.i)),csv=[['batch','map','seat','n','tempo','arm','first','next','guard','at','out','attacks','won','rounds','losses','duplicate','best','file']]
    for(const t of rows)for(const a of t.paid){
      const {build:b}=a.q
      csv.push([t.index,t.i,t.seat,a.n,a.q.tempo,b.arm,b.first,b.next,a.q.guard,a.q.at,a.out,a.attacks,
        +a.result.win,a.result.rounds,a.result.losses,+a.duplicate,+(t.best===a.n),[t.i,t.seat,a.arm].join('-')+'.json.gz'])
    }
    const status={key,max,hash:digest(rows),attempts:attempts.length,unique:attempts.filter(t=>!t.duplicate).length,
      wins:attempts.filter(t=>t.result.win).length,restored:rows.length-pending.length,pending:pending.length,
      solved:before.length-pending.length,complete:new Set(before.map(t=>t.i)).size-left.size,
      first:Array.from({length:max},(_,i)=>rows.filter(t=>t.first===i+1).length)}
    write(out,'rows',rows,closed);write(out,'pending',pending,closed)
    status.csv=table(out,'attempts',csv,closed)
    write(out,'summary',status,closed);console.log(JSON.stringify(status))
  }finally{release()}
}
if(import.meta.main&&isMainThread)await search(+process.argv[2],process.argv.includes('--verify'),process.argv.includes('--rerun'))
