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
import {readLedger} from './mistvale-evolution-inlet-corridor-ledger.mjs'
import {trial,report} from './mistvale-evolution-inlet-corridor-pilot.mjs'
import {plans,march} from './mistvale-evolution-inlet-corridor-march.mjs'

const revision=version([...sources('mistvale-evolution-inlet-corridor-deploy.mjs')])
export const root=join(home,'corridor-deploy',revision)
const modes=Object.keys(plans)
export function run(limit,mode){
  assert.ok(Number.isInteger(limit)&&limit>0&&limit<=96&&['--run','--verify'].includes(mode))
  const verify=mode==='--verify',release=lock(root)
  let mask,undo
  try{
    const db=readLedger(),M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const todo=new Set(db.summary.unresolved.map(t=>t.join('/')))
    const rank=t=>Number(!todo.has(t.i+'/'+t.seat))
    const jobs=db.records.slice().sort((a,b)=>rank(a)-rank(b))
    const plan={revision,engine:environment(),opponent,split:'search',usage:'diagnostic',source:db.key,
      modes,jobs:jobs.map(t=>[t.i,t.seat])}
    save(root,'plan',plan,verify)
    const rows=[]
    let chain=digest(plan)
    console.log(root)
    for(const [j,r] of jobs.slice(0,limit).entries()){
      const {i,seat,map}=r,d=join(root,'seat-'+(j+1)),done=existsSync(join(d,'done.json'))
      if(!verify&&!done&&existsSync(join(root,'STOP')))return
      const base=r.traces[0],ticket={j,i,seat,chain,hash:base.hash},key=digest(ticket)
      save(d,'plan',ticket,done||verify)
      const row={i,seat,solved:!!rank(r),base}
      const ref={one:db.trace(i,seat,base.hash)}
      for(const a of modes)row[a]=trial(M,mask,map,seat,a,d,key,march(a),ref,verify)
      rows.push(row)
      const page={key,row,totals:report(rows,modes)}
      save(d,'done',page,done||verify)
      chain=digest(page)
      if(!done||j+1===limit)console.log(JSON.stringify({n:j+1,i,seat,hits:modes.filter(a=>row[a].y.win),new:page.totals.new}))
    }
    if(limit===96)save(root,'summary',{chain,stats:report(rows,modes)},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)run(Number(process.argv[2]??96),process.argv[3]??'--run')
