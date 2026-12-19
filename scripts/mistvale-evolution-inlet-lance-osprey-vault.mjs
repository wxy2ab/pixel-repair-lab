// Keep every paid trial, including losses. Save the first changed order
// for strict improvements and link both trajectories back to their receipts.
// Result labels, trace links and offsets are offline metadata only.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,digest,save,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {source,control} from './mistvale-evolution-inlet-lance-control.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import * as ledger from './mistvale-evolution-inlet-lance-osprey-ledger.mjs'
import * as timing from './mistvale-evolution-inlet-lance-osprey-timing-run.mjs'
import * as direct from './mistvale-evolution-inlet-lance-osprey-trial.mjs'
import * as supply from './mistvale-evolution-inlet-lance-osprey-burst-trial.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-osprey-vault.mjs')].sort())
export const root=join(home,'lance-osprey-vault',revision)
export function collect(rows,log){
  const best=rows.map(t=>t.b),links=rows.map(()=>[]),seen=rows.map(t=>new Set([t.b.hash]))
  const examples=[]
  for(const {seat,k,complete,cost,good,better} of log.receipts){
    if(!complete)continue
    const {b,ys,offers}=rows[seat],y=ys[k],p=offers.find(t=>t.k===k)
    eq([cost,good,better],[y.actions,strict(b,y),strict(best[seat],y)])
    const duplicate=seen[seat].has(y.hash)
    seen[seat].add(y.hash)
    const parent=best[seat].hash
    if(better){
      assert.ok(!duplicate)
      links[seat].push({parent,k,hash:y.hash})
      best[seat]=y
    }
    examples.push({seat,k,features:p.f,cost,baseline:b.hash,hash:y.hash,duplicate,
      label:{win:+y.win,flip:+y.win- +b.win,betterThanBase:good,betterThanBest:better,
        rounds:y.rounds,losses:y.losses,timeout:y.timeout}})
  }
  eq(best,log.best)
  return {best,examples,links}
}
export function run(mode){
  assert.ok(['run','verify'].includes(mode))
  const verify=mode==='verify',sets=[],winners=[]
  const stats={maps:0,seats:0,paid:0,unique:0,improvements:0,rescues:0,refined:0,again:0}
  for(const [family,parent] of [['combined',ledger],['timing',timing]]){
    const {from,limit}=parent.plan,timed=family==='timing'
    const plan=get(parent.root,'plan')
    eq(timed?plan.plan:plan,parent.plan)
    let up=digest(plan)
    for(let j=from;j<limit;j++){
      const t=get(parent.root,'closed-'+j)
      eq([j,up],[t.j,t.chain])
      up=digest(t)
      const log=timed?t.log:t.logs.adaptive
      const {best,links,examples}=collect(t.rows,log)
      stats.maps++;stats.seats+=t.rows.length;stats.paid+=examples.length
      stats.unique+=examples.filter(t=>!t.duplicate).length
      const proofs=[]
      let src,ref
      for(const e of examples){
        const {seat,k,hash,label}=e,row=t.rows[seat]
        e.link=timed?row.runs[k].link:row.events[k]
        assert.ok(e.link)
        if(!label.betterThanBase||e.duplicate)continue
        stats.improvements++
        src??=source(j);ref??=control(src)
        const origin=timed?timing:k==='once'?direct:supply
        const leaf=get(origin.root,'closed-'+j)
        const arm=k==='once'?leaf.records[seat].p.map.once:k
        const dir=join(origin.root,'map-'+j)
        const {one,link,receipt}=verified(dir,leaf.key,src.m,seat,arm)
        eq([link,ref.data.hash,one.data.hash,receipt.repairs],[e.link,e.baseline,hash,0])
        const off=divergence(ref.data,one.data,seat)
        assert.ok(Number.isInteger(off)&&off>=row.offers.find(t=>t.k===k).i)
        eq(ref.data.trace[off].slice(0,2),one.data.trace[off].slice(0,2))
        proofs.push({seat,k,hash,origin:origin.revision,arm,link,off,round:one.data.trace[off][1],
          previous:ref.data.trace[off][2],action:one.data.trace[off][2]})
      }
      for(const [seat,steps] of links.entries())if(steps.length){
        const b=t.rows[seat].b
        stats.rescues+=+(!b.win);stats.refined+=+b.win;stats.again+=steps.length-1
        winners.push({j,seat,b,best:best[seat],steps})
      }
      sets.push({j,family,up,examples,proofs})
    }
    eq(get(parent.root,'summary').chain,up)
  }
  const payload={revision,split:'search',stats,winners,sets}
  save(root,'through-168',payload,verify)
  console.log(root,digest(payload),JSON.stringify(stats))
  return payload
}
if(import.meta.main)run(process.argv[2]?.slice(2))
