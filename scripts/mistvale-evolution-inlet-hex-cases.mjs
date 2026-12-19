// Inspect the executed purchase, not just the name of a preferred arm.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {grid,home,get,stage,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {root as panel} from './mistvale-evolution-inlet-hex-choice.mjs'
import {root} from './mistvale-evolution-inlet-hex-delay.mjs'

const eq=assert.deepEqual
export function run(verify=false){
  const test=get(root,'test'),orig=get(panel,'test'),rows=[]
  eq([digest(test),digest(orig)],[get(root,'summary').test.key,get(panel,'summary').test])
  const stages=new Map()
  for(const [k,t] of test.entries()){
    const {index,i,seat,players,rule,results}=orig[k]
    eq([i,seat,results],[t.i,t.seat,t.results])
    if(!stages.has(index)){
      const src=stage(index),dir=join(grid,String(index),src.stamp.grid)
      stages.set(index,{plan:get(dir,'plan'),rows:get(dir,'rows'),dir,grid:src.stamp.grid})
    }
    const c=stages.get(index),j=c.rows.findIndex(v=>v.i===i&&v.seat===seat)
    const base=artifact(c,j,'base'),arms={}
    for(const [a,y] of Object.entries(results)){
      const item=a==='base'?base:artifact(c,j,a),v=item.one.data
      eq([terminal(v,seat),v.combat,v.repairs],[y,base.one.data.combat,[]])
      const diff=difference(v.trace,base.one.data.trace)
      if(diff)eq(diff.now[0],seat)
      if(diff&&['guild','line'].includes(a))assert.ok(diff.now[1]>=5)
      const economic=v.trace.filter(([s,r,q])=>s===seat&&r<=5&&['economy','hireHero','recruit'].includes(q.kind))
      const {win,rounds,losses,timeout}=y
      arms[a]={win,rounds,losses,timeout,link:item.link,diff,economic}
    }
    const wins=Object.keys(arms).filter(a=>arms[a].win),{hex,delay}=t.routes
    const change=+arms[delay].win-(+arms[hex].win)
    rows.push({index,i,seat,players,rule,hex,delay,change,wins,arms})
  }
  const by=(a,b)=>rows.filter(t=>t.hex===a&&t.delay===b)
  const keys=Object.keys(rows[0].arms),groups=[]
  for(const a of keys)for(const b of keys){
    const v=by(a,b)
    if(!v.length)continue
    groups.push({a,b,n:v.length,gain:v.filter(t=>t.change>0).length,loss:v.filter(t=>t.change<0).length,
      hire:v.filter(t=>t.arms[b].economic.some(([s,r,q])=>r===5&&q.kind==='hireHero')).length})
  }
  const s={source:digest(test),rows:digest(rows),groups}
  const d=join(home,'hex-cases',digest(s))
  save(d,'rows',rows,verify)
  for(const t of rows)if(t.change)save(d,t.i+'-'+t.seat,t,verify)
  save(d,'summary',s,verify)
  console.log(d,JSON.stringify(groups.filter(t=>t.gain||t.loss)))
}
if(import.meta.main)run(process.argv.includes('--verify'))
