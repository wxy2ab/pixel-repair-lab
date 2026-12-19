// Historical all-seat comparison. Order previously uncovered seats first
// but finish both seats of all maps before computing model comparisons.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {opponent} from './mistvale-evolution-tideline-base.mjs'
import {rollout} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {replay,readIndex} from './mistvale-evolution-inlet-bastion-index.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
import {modes,shield} from './mistvale-evolution-inlet-corridor-close.mjs'
const revision=version([...sources('mistvale-evolution-inlet-corridor-pilot.mjs')])
export const root=join(home,'corridor-pilot',revision)
const exists=(d,k)=>existsSync(join(d,k+'.json'))
const eq=assert.deepEqual
export function report(rows,arms=modes){
  const stats={n:rows.length,base:0,solved:0,new:0,improved:0,extra:[]}
  const total=()=>({wins:0,changed:0,gained:0,lost:0,timeout:0,polished:0,extra:0})
  for(const a of arms)stats[a]=total()
  for(const t of rows){
    const b=t.base
    stats.base+=+b.win
    const wins=arms.filter(a=>t[a].y.win)
    if(wins.length&&!t.solved){
      stats.new++;stats.extra.push([t.i,t.seat,wins])
    }
    stats.solved+=+(t.solved||wins.length>0)
    stats.improved+=+(b.win&&arms.some(a=>improves(b,t[a].y)))
    for(const a of arms){
      const y=t[a].y,r=stats[a]
      r.wins+=+y.win;r.changed+=+(y.hash!==b.hash);r.gained+=+(!b.win&&y.win);r.lost+=+(b.win&&!y.win)
      r.timeout+=+y.timeout;r.polished+=+(b.win&&improves(b,y));r.extra+=+(!t.solved&&y.win)
    }
  }
  return stats
}
export function trial(M,mask,m,seat,a,d,key,driver,ref,verify){
  const result=rollout(M,mask,m,seat,a,d,key,driver,ref,null,verify)
  const {one}=verified(d,key,m,seat,a)
  const first=one.orders[seat][0]
  if(first){
    eq(ref.one.data.trace[first.offset],[seat,first.round,{kind:'end'}])
    eq(result.diff.offset,first.offset)
    eq(one.data.trace.slice(0,first.offset),ref.one.data.trace.slice(0,first.offset))
  }else eq(result.y.hash,ref.one.data.hash)
  return {...result,steps:one.orders[seat].map(t=>[t.round,t.step])}
}
export function run(limit,mode){
  assert.ok(Number.isInteger(limit)&&limit>0&&limit<=96&&['--run','--verify'].includes(mode))
  const verify=mode==='--verify',release=lock(root)
  let mask,undo
  try{
    const db=readIndex(6),M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const jobs=db.records.slice().sort((a,b)=>Number(!!a.frontier.length)-Number(!!b.frontier.length))
    const plan={revision,engine:environment(),opponent,split:'search',usage:'diagnostic',source:db.summary.key,
      modes,jobs:jobs.map(t=>[t.i,t.seat])}
    save(root,'plan',plan,verify)
    const rows=[]
    let chain=digest(plan)
    console.log(root)
    for(const [j,r] of jobs.slice(0,limit).entries()){
      const {i,seat,map}=r,name='seat-'+(j+1),d=join(root,name),done=exists(d,'done')
      if(!verify&&!done&&existsSync(join(root,'STOP')))return
      const ticket={j,i,seat,chain,link:r.attempts[0].link},key=digest(ticket)
      save(d,'plan',ticket,done||verify)
      const row={i,seat,solved:r.frontier.length>0,base:r.traces[0]}
      const ref={one:replay(r,r.attempts[0])}
      for(const a of modes)row[a]=trial(M,mask,map,seat,a,d,key,shield(a),ref,verify)
      rows.push(row)
      const page={key,row,totals:report(rows)}
      save(d,'done',page,done||verify)
      chain=digest(page)
      if(!done||j+1===limit)console.log(JSON.stringify({n:j+1,i,seat,hits:modes.filter(a=>row[a].y.win),new:page.totals.new}))
    }
    if(limit===96)save(root,'summary',{chain,stats:report(rows)},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)run(Number(process.argv[2]??96),process.argv[3]??'--run')
