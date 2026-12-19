// A replay-search training stream. Restrict the queue to the original
// five-way failures. The actual win-rate evaluation is strictly separate.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {opponent} from './mistvale-evolution-tideline-base.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest,home,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {input,menu} from './mistvale-evolution-inlet-lance-breakwater-policy.mjs'
import {panel} from './mistvale-evolution-inlet-lance-breakwater-source.mjs'
import {rank,create,schedule,queue,reward} from './mistvale-evolution-inlet-lance-breakwater-search.mjs'
import {trial} from './mistvale-evolution-inlet-lance-breakwater-game.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-breakwater-sweep.mjs')].sort())
export const root=join(home,'lance-breakwater-sweep',revision)
export function stream(){
  const {records,stamp}=panel()
  const rows=queue(records.filter(t=>t.kind==='unsolved'))
  const jobs=schedule(rows.length)
  const state=create(input(rows[0].view,rows[0].arm).length)
  const plan={revision,split:'search',upstream:stamp,engine:environment(),opponent,rows:digest(rows),
    jobs:digest(jobs),limit:jobs.length,arms:menu,initial:digest(state),
    protocol:'One seat at a time, all five opening plans lost. Two distinct families per initial block, then revisit remaining tactics. After a rescue allow one further attempt to improve that win.'}
  return {plan,state,rows,jobs}
}
export function run(mode,n){
  assert.ok(['--run','--verify','--replay'].includes(mode))
  const verify=mode!=='--run',unlock=verify?()=>{}:lock(root)
  let rt
  try{
    const {plan,state,rows,jobs}=stream()
    n??=jobs.length
    assert.ok(Number.isInteger(n)&&n>=1&&n<=jobs.length)
    save(root,'plan',plan,verify)
    const history=rows.map(t=>({tried:[],best:t.b,win:null,polished:false}))
    const total={visited:0,played:0,changed:0,rescued:0,polished:0,actions:0}
    let chain=digest(plan),hash=digest(state)
    console.log(root)
    for(let step=0;step<n;step++){
      if(!verify&&existsSync(join(root,'STOP')))return
      const {k,p}=jobs[step],r=rows[k],s=history[k],tag='closed-'+step
      const closed=existsSync(join(root,tag+'.json')),check=closed||verify
      let record=null
      if(!s.polished){
        eq(s.tried.length,p)
        const order=rank(state,r,s.tried,s.best.win),arm=order.arm
        const ticket={step,k,p,i:r.i,seat:r.seat,arm,order,chain,row:digest(r),prior:hash,best:s.best}
        const key=digest(ticket),folder=join(root,'trials')
        save(folder,'commit-'+step,ticket,check)
        const t=trial(rt??=runtime(),r,arm,folder,key,check,mode==='--replay')
        save(folder,'outcome-'+step,t,check)
        const hit=reward(state,r,order,s.best,t.y)
        if(s.best.win)s.polished=true
        if(hit){
          if(s.best.win)total.polished++
          else total.rescued++
          s.best=t.y;s.win={step,arm,link:t.link}
        }
        if(!p)total.visited++
        total.played++;total.changed+=+(t.off!==null);total.actions+=t.y.actions
        s.tried.push(arm);hash=digest(state)
        record={key,arm,y:digest(t),off:t.off,hit,win:t.y.win,best:s.win,explore:order.explore}
        if(!closed)console.log('trial',step,r.i,r.seat,arm,t.off,t.y.rounds,+t.y.win,total.rescued)
      }
      const seal={step,k,p,chain,record,state:hash,total}
      save(root,tag,seal,check)
      chain=digest(seal)
      if((step+1)%12===0||step+1===jobs.length){
        save(root,'model-'+step,{chain,state,wins:history.map(t=>t.win)},check)
      }
    }
    if(n===jobs.length)save(root,'summary',{chain,total,hash},verify)
    console.log(JSON.stringify({n,chain,total,hash}))
  }finally{rt?.close();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  run(process.argv[2],process.argv[3]?+process.argv[3]:undefined)
}
