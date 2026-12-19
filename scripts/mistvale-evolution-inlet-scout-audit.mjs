// Native pilot audit. Recompute the whole action sequence, do not feed the
// driver the reference state, seat outcomes, forecasts or teacher actions.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {existsSync} from 'node:fs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {root as trainer} from './mistvale-evolution-inlet-scout-fit.mjs'
import {controller} from './mistvale-evolution-inlet-scout-live.mjs'
import {result} from './mistvale-evolution-inlet-scout-learn.mjs'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-scout-audit.mjs')].sort())
export const root=join(home,'scout-audit',revision)
export function run(mode){
  const verify=mode==='verify'||mode==='replay'
  assert.ok(verify||mode==='run')
  const parent=get(trainer,'plan')
  eq([parent.split,parent.pilot],['search',72])
  const plan={revision,trainer:digest(parent),pilot:digest(get(trainer,'closed-71')),split:'search'}
  const unlock=verify?()=>{}:lock(root)
  let mask,undo
  try{
    save(root,'plan',plan,verify)
    console.log(root)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    let prev=plan.trainer,chain=digest(plan)
    const stats={maps:0,seats:0,won:0,base:0,saved:0,lost:0,actions:0,repairs:0}
    for(let k=0;k<72;k++){
      const tag='closed-'+k,from=get(trainer,tag),{j}=from,dir=join(root,'map-'+j)
      eq([from.chain,from.k],[prev,k])
      prev=digest(from)
      const traces=[]
      if(from.key){
        const prior=join(trainer,'map-'+j),t=get(prior,'ticket'),rows=get(prior,'rows')
        eq([digest(t),digest(rows),t.k,t.j],[from.key,from.rows,k,j])
        const {m}=t
        assert.ok(m.config.seed>0&&m.config.seed<0x80000000)
        stats.maps++
        for(const seat of m.seats){
          if(!verify&&existsSync(join(root,'STOP')))return
          const r=rows[seat],choice=t.choices[seat]
          const q=runOne(M,mask,m,seat,'audit',dir,digest([chain,from.key]),controller(t.model.policy),verify,mode==='replay')
          const {data,observations}=q.one,y=terminal(data,seat)
          const last=observations.at(-1)?.value.k
          eq([r.seat,y,data.terrain,q.receipt.repairs,choice.selected],
            [seat,result(r,r.selected),m.terrain,0,!last||last==='wait'?'base':last])
          for(const {value:v} of observations){
            eq(digest([v.v,v.s]),digest([r.v,v.round===4?r.opening:r.late]))
          }
          stats.seats++;stats.won+=+y.win;stats.base+=+r.b.win;stats.actions+=data.trace.length
          stats.saved+=+(!r.b.win&&y.win);stats.lost+=+(r.b.win&&!y.win)
          traces.push({seat,link:q.link,arm:r.selected,y})
          console.log('verified',m.i,seat,r.selected,+y.win,y.rounds,y.losses)
        }
      }
      const seal={k,j,prev,chain,traces,stats}
      save(root,tag,seal,verify)
      chain=digest(seal)
    }
    eq(prev,plan.pilot)
    save(root,'summary',{chain,stats},verify)
    console.log('done',stats)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  run(process.argv[2]?.slice(2))
}
