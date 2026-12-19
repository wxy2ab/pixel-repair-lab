// Outcome-conditioned SEARCH only. Freeze the previous unsolved set and
// alternate both flanks. The live policy has no access to old labels.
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
import {trial} from './mistvale-evolution-inlet-corridor-pilot.mjs'
import {refuge} from './mistvale-evolution-inlet-corridor-refuge.mjs'

export const source='ef842eb154e1fc20120b47e3021a1ad9f81e5779cbcc30877d253c1c86d58f6f'
const revision=version([...sources('mistvale-evolution-inlet-corridor-retry.mjs')])
export const root=join(home,'corridor-retry',revision)
const eq=assert.deepEqual
export function variant(rounds,seat,history){
  const i=history.length
  const when=Math.max(5,Math.min(10,rounds-seat-2))
  const start=i<4?when:Math.max(2,when-2)
  const scouts=i%4>=2
  const survival=sign=>Math.max(0,...history.filter(t=>t.q.sign===sign).map(t=>t.y.rounds))
  const sign=i%2?-history.at(-1).q.sign:survival(-1)>survival(1)?-1:1
  return {start,sign,scouts}
}
export function run(limit,mode){
  assert.ok(Number.isInteger(limit)&&limit>0&&limit<=8&&['--run','--verify'].includes(mode))
  const verify=mode==='--verify',release=verify?()=>{}:lock(root)
  let mask,undo
  try{
    const db=readLedger(),input=get(join(home,'corridor-status'),source)
    eq([digest(input),input.source,input.split,input.remaining.length],[source,db.key,'search',11])
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const plan={revision,split:'search',source,engine:environment(),opponent,jobs:input.remaining,usage:'rescue'}
    save(root,'plan',plan,verify)
    console.log(root)
    const jobs=plan.jobs.map(([i,seat])=>({i,seat,history:[]}))
    let chain=digest(plan)
    for(let pass=1;pass<=limit;pass++){
      for(const {i,seat,history} of jobs){
        if(history.some(t=>t.y.win))continue
        const r=db.seat(i,seat),b=r.traces[0]
        const q=variant(b.rounds,seat,history),arm=[q.scouts?'probe':'shelter',q.sign<0?'l':'r',q.start].join('-')
        assert.ok(!history.some(t=>t.arm===arm))
        const d=join(root,'pass-'+pass,i+'-'+seat),done=existsSync(join(d,'done.json'))
        if(!done&&!verify&&existsSync(join(root,'STOP')))return
        if(!done&&verify)throw Error('Unsealed retry')
        const ticket={i,seat,chain,pass,q,arm,parent:b.hash},key=digest(ticket)
        save(d,'plan',ticket,verify||done)
        const ref={one:db.trace(i,seat,b.hash)}
        const raw=done&&!verify?get(d,'done').row:trial(M,mask,r.map,seat,arm,d,key,refuge(q),ref,verify)
        const row={...raw,q,duplicate:[...r.traces,...history.map(t=>t.y)].some(t=>t.hash===raw.y.hash)}
        eq([row.arm,row.q],[arm,q])
        const page={key,row}
        save(d,'done',page,verify||done)
        history.push(row);chain=digest(page)
        if(!done)console.log(JSON.stringify({i,seat,pass,arm,win:row.y.win,rounds:row.y.rounds,duplicate:row.duplicate}))
      }
      const report={pass,chain,solved:jobs.filter(t=>t.history.some(k=>k.y.win)).map(t=>[t.i,t.seat]),
        tries:jobs.reduce((n,t)=>n+t.history.length,0),jobs}
      save(root,'round-'+pass,report,verify)
      chain=digest(report)
      console.log(JSON.stringify({pass,chain,solved:report.solved}))
    }
    if(limit===8)save(root,'summary',{chain,jobs},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)run(Number(process.argv[2]??8),process.argv[3]??'--run')
