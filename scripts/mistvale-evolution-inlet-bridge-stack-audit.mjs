// Independent trace and receipt check. No policy invocation or new trial.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {native,check} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
const source='afd92a0ab34e24a7a32800c0a59cedc6c8b54d1ec38cd8c9a08df2d9db9a4a1e'
const base=join(root,'training/mistvale/evolution')
export function audit(verify=false){
  const dir=join(base,'inlet-bridge-stack',source),plan=get(dir,'plan'),s=get(dir,'summary')
  const {map,seat}=plan,all=get(dir,'rows'),prior=join(base,'inlet-bridge-audit',plan.parent)
  const previous=get(prior,'summary'),seen=new Set([...previous.historical,...previous.cases].map(t=>t.trace))
  assert.deepEqual([digest(plan),s.key,digest(all),all.length,digest(get(prior,'plan')),get(dir,'pilots')],
    [source,source,s.hash,8,plan.parent,all.slice(0,2)])
  const M=native(),undo=installKnownForts(M)
  let rows
  try{
    rows=all.map(({arm,link,q,cut,result,report,changes},i)=>{
      const entry=plan.entries[q.path]
      assert.deepEqual([entry.cut,q,q.guard.length,q.guard[0],q.steps],[cut,plan.choices[i],3,'ward',1])
      const item=verified(dir,source,map,seat,arm),{one,receipt}=item,d=one.data
      assert.deepEqual(check(M,map,one,seat),receipt)
      assert.deepEqual(metrics(M,map,d,seat,arm),report)
      assert.deepEqual([link,entry.prefix,[],plan.combat,result.hash,result.win],
        [item.link,digest(d.trace.slice(0,cut)),d.repairs,d.combat,d.hash,d.result.winner===seat])
      const orders=one.orders[seat].filter(t=>t.stage==='command/bridge')
      assert.deepEqual(orders,changes.filter(t=>t.stage==='command/bridge'))
      for(const {offset,round,action,mode} of orders){
        assert.ok(offset>=cut)
        assert.deepEqual([mode,round,d.trace[offset]],[arm,8,[seat,round,action]])
      }
      const acts=orders.map(t=>t.action),move=acts.find(t=>t.kind==='move')
      const route=acts.filter(t=>['order','equip','use'].includes(t.kind)).map(t=>t.item??t.order)
      assert.deepEqual(route,q.guard.slice(0,route.length).map(t=>t==='mist'?'veilmist':t))
      assert.ok(route.length>=2)
      assert.deepEqual([move.x,move.y],q.axis==='keep'?[38,28]:[40,26])
      const archive=verified(join(base,'inlet-retry',entry.source),entry.source,map,seat,entry.arm)
      assert.equal(archive.link,entry.link)
      assert.deepEqual(d.trace.slice(0,cut),archive.one.data.trace.slice(0,cut))
      return {arm,link,cut,hash:d.hash,known:seen.has(d.hash),path:q.path,axis:q.axis,requested:q.guard,
        applied:route,temper:acts.some(t=>t.op==='train'&&t.type==='temper'),move,commands:receipt.n,
        after:report.own.filter(t=>t.offset>=cut),death:report.incoming.find(t=>t.removed)?.round??null,win:result.win}
    })
  }finally{undo()}
  assert.deepEqual([new Set(rows.map(t=>t.hash)).size,rows.filter(t=>t.known).length],[8,0])
  const manifest={source,hash:s.hash,revision:version([import.meta.url]),split:'search'}
  const key=digest(manifest),out=join(base,'inlet-bridge-stack-audit',key)
  const summary={key,source,distinct:8,novel:8,triple:rows.filter(t=>t.applied.length===3).length,
    advanced:rows.filter(t=>t.after.length).map(t=>t.arm),wins:rows.filter(t=>t.win).map(t=>t.arm),rows}
  write(out,'plan',manifest,verify);write(out,'summary',summary,verify)
  console.log(key,summary.triple,summary.advanced,summary.wins)
}
if(import.meta.main)audit(process.argv.includes('--verify'))
