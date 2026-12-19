// Controlled SEARCH experiment on a fresh contiguous slice of Shoal controls.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {get,digest,home,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {release,runtime,game,audit,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {replay} from './mistvale-evolution-inlet-selfplay-replay.mjs'
import {source,control} from './mistvale-evolution-inlet-lance-control.mjs'
import {action} from './mistvale-evolution-inlet-watchtower-policy.mjs'
import {inspect,adapter} from './mistvale-rl-fog-choice.mjs'
import {createHash} from 'node:crypto'

const folder=join(home,'../rl/fog-e3f3e62bd2a5ed55a2/120')
const eq=assert.deepEqual
const hash=file=>createHash('sha256').update(readFileSync(join(folder,file))).digest('hex')
export function run(){
  const plan=get(folder,'plan'),test=get(folder,'test-180'),table=get(folder,'table')
  eq([plan.split,plan.train,test.n,plan.model],['search',120,180,hash('table.json')])
  const seen=new Set([...plan.terrain,...test.hold])
  eq(seen.size,180)
  const revision=version(['mistvale-rl-fog-arena.mjs','mistvale-rl-fog-choice.mjs','mistvale-rl-fog.mjs',
    'mistvale-evolution-inlet-watchtower-policy.mjs','mistvale-evolution-inlet-watchtower-driver.mjs',
    'mistvale-evolution-inlet-ladder-arena-game.mjs','mistvale-evolution-inlet-selfplay-replay.mjs'])
  const spec={revision,split:'search',engine:environment(),release,model:plan.model,first:180,end:192,
    rule:'First eligible strike per seat. Identical complete prefixes reuse their deposited native controls.'}
  const out=join(folder,'arena-'+digest(spec).slice(0,18))
  console.log(out)
  save(out,'plan',spec)
  const rt=runtime(),summary={maps:0,seats:0,changed:0,baseline:0,wins:0,saved:0,dropped:0,baseTimeout:0,timeout:0}
  try{
    for(let j=spec.first;j<spec.end;j++){
      const src=source(j),m=src.m,{data}=control(src)
      assert.ok(!seen.has(m.terrain))
      seen.add(m.terrain)
      const dir=join(out,String(j)),events=m.seats.map(()=>null)
      replay(rt.M,rt.mask,m,data,(k,r,a)=>!events[k]&&a.kind==='attack',(v,a,i,k)=>{
        const t=inspect(rt.M,v,a,table)
        if(t){
          const alternative=action(t,t.style)
          eq([t.prior,alternative.id],[a,a.id])
          events[k]={i,t,action:alternative}
        }
      })
      save(dir,'routes',{source:src.stamp,control:data.hash,events})
      const rows=[]
      for(const k of m.seats){
        const pick=events[k]
        let d=data
        if(pick){
          const key='seat-'+k
          const one=existsSync(join(dir,key+'.json'))?get(dir,key):game(rt,m,k,adapter,table)
          audit(rt,m,one,k)
          d=one.data
          eq(divergence(data,d,k),pick.i)
          eq(d.trace[pick.i][2],pick.action)
          eq(one.orders[k].filter(t=>t.stage==='command/watchtower').map(t=>t.event),[pick.t])
          save(dir,key,one)
        }
        const base=data.result.winner===k,win=d.result.winner===k
        summary.seats++;summary.changed+=+!!pick
        summary.baseline+=+base;summary.wins+=+win
        summary.saved+=+(!base&&win);summary.dropped+=+(base&&!win)
        summary.baseTimeout+=+(data.result.reason==='timeout');summary.timeout+=+(d.result.reason==='timeout')
        rows.push({seat:k,base,win,result:d.result,trace:d.hash})
      }
      summary.maps++
      save(dir,'rows',rows)
      console.log(j,JSON.stringify(summary))
    }
    save(out,'summary',summary)
  }finally{rt.close()}
}
if(import.meta.main)run()
