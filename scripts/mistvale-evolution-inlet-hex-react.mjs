// Use every rotated seat in the held-out SEARCH folds. No filtering
// by victory, loss or future attack. A no-op is counted as a baseline.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {grid,home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {opponent} from './mistvale-evolution-tideline-base.mjs'
import {trial} from './mistvale-evolution-inlet-corridor-pilot.mjs'
import {replayEnds} from './mistvale-evolution-inlet-corridor-round.mjs'
import {root as input,readLate} from './mistvale-evolution-inlet-hex-late.mjs'
import {root as fitted,readRisk,status} from './mistvale-evolution-inlet-hex-risk.mjs'
import {judge,preview,live,defenses} from './mistvale-evolution-inlet-hex-guard.mjs'
const revision=version([...sources('mistvale-evolution-inlet-hex-react.mjs')])
export const root=join(home,'hex-react',revision)
const eq=assert.deepEqual
const exists=(d,k)=>existsSync(join(d,k+'.json'))
export function report(rows){
  const s={n:rows.length,base:0,timeout:0}
  for(const a of defenses)s[a]={wins:0,gained:0,lost:0,timeouts:0,changed:0}
  for(const t of rows){
    const b=t.base
    s.base+=+b.win;s.timeout+=+b.timeout
    for(const a of defenses){
      const y=t[a].y,k=s[a]
      k.wins+=+y.win;k.gained+=+(y.win&&!b.win);k.lost+=+(!y.win&&b.win)
      k.timeouts+=+y.timeout;k.changed+=+(y.hash!==b.hash)
    }
  }
  return s
}
function fetch(t,j){
  const index=205+Math.floor(j/12),meta=get(input,'batch-'+index)
  const dir=join(grid,String(index),meta.grid.grid),plan=get(dir,'plan')
  const map=plan.maps.find(m=>m.i===t.i),slot=plan.tasks.findIndex(u=>u.i===t.i)
  const ref=artifact({dir,plan,grid:meta.grid.grid},slot,'base')
  eq([digest(plan),map.terrain,ref.link],[meta.grid.grid,t.terrain,meta.receipts[j%12].link])
  return {map,ref}
}
function battle(M,mask,t,j,h,d,key,verify){
  const {map,ref}=fetch(t,j)
  const alerts=new Set(t.points.filter(p=>judge(h,p.x).alert).map(p=>p.seat))
  const checks=!alerts.size?[]:replayEnds(M,mask,map,ref.one.data,(P,v)=>preview(P,v,h),15,22)
  if(alerts.size)eq(checks.map(p=>[p.seat,p.round,p.offset]),t.points.map(p=>[p.seat,p.round,p.offset]))
  const rows=map.seats.map(seat=>{
    const base=terminal(ref.one.data,seat),row={i:map.i,seat,n:map.players,base}
    for(const a of defenses){
      const spot=checks.find(p=>p.seat===seat&&p.x[a])
      if(!spot){row[a]={reused:true,link:ref.link,y:base};continue}
      assert.ok(alerts.has(seat))
      const y=trial(M,mask,map,seat,a,join(d,'seat-'+seat),key,live(h,a),ref,verify)
      eq([y.diff.offset,y.diff.now],[spot.offset,[seat,spot.round,spot.x[a]]])
      row[a]=y
    }
    return row
  })
  return {key,link:ref.link,rows}
}
export async function run(limit,mode){
  assert.ok(Number.isInteger(limit)&&limit>=1&&limit<=72&&['--follow','--run','--verify'].includes(mode))
  const verify=mode==='--verify',release=verify?()=>{}:lock(root)
  let M,mask,undo
  try{
    const p={revision,engine:environment(),opponent,split:'search',usage:'held-out-commands',window:[15,22],
      source:digest(get(input,'plan')),risk:digest(get(fitted,'protocol')),from:205,to:210,allSeats:216,
      primary:'formation',secondary:'ward',defenses}
    save(root,'protocol',p,verify)
    console.log(root)
    while(!status().done){
      assert.ok(mode==='--follow'&&status().running,'Late model not ready')
      if(existsSync(join(root,'STOP')))return
      await wait(15000)
    }
    const source=readLate(),heads=[2,3,4].map(n=>readRisk(n))
    eq(source.test.length,72)
    const plan={protocol:digest(p),late:source.source,heads,jobs:source.test.map(t=>[t.i,t.terrain,t.players])}
    save(root,'plan',plan,verify)
    let chain=digest(plan)
    const all=[]
    for(const [j,t] of source.test.slice(0,limit).entries()){
      const d=join(root,'map-'+(j+1)),done=exists(d,'done')
      if(verify&&!done)throw Error('Unsealed map')
      if(!verify&&existsSync(join(root,'STOP')))return
      const ticket={j,chain,i:t.i,terrain:t.terrain},key=digest(ticket)
      save(d,'plan',ticket,verify||done)
      if((!done||verify)&&!M){M=native();undo=installKnownForts(M);mask=protectedView(M)}
      const page=done&&!verify?get(d,'done'):battle(M,mask,t,j,heads[t.players-2],d,key,verify)
      eq([page.key,page.rows.map(r=>[r.i,r.seat])],[key,Array.from({length:t.players},(_,s)=>[t.i,s])])
      save(d,'done',page,verify||done)
      all.push(...page.rows);chain=digest(page)
      if(!done||j+1===limit)console.log(JSON.stringify({n:j+1,chain}))
    }
    if(limit===72){
      eq(all.length,216)
      const end={chain,all:report(all),groups:[2,3,4].map(n=>report(all.filter(r=>r.n===n)))}
      save(root,'summary',end,verify)
      console.log(JSON.stringify(end))
    }
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)await run(Number(process.argv[2]??72),process.argv[3]??'--run')
