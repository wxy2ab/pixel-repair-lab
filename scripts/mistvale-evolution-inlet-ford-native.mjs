// Execute a real search at one public contact anchor. Outcomes/links of
// counterfactuals are only opened AFTER the search, in the verifier.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,save,digest,grid} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {root as source} from './mistvale-evolution-inlet-contact-series.mjs'
import {root as budget} from './mistvale-evolution-inlet-ford-budget.mjs'
import {prepare} from './mistvale-evolution-inlet-ford-fork.mjs'
import {attempt} from './mistvale-evolution-inlet-ford-cost.mjs'
const revision=version([...sources('mistvale-evolution-inlet-ford-native.mjs')])
export const root=join(home,'ford-native',revision)
const eq=assert.deepEqual
export const cases=[[7230,1],[7404,1],[7587,0],[6847,0],[7418,1]]
export function refine(M,mask,map,seat,base,offset,order,again=true){
  const b=terminal(base,seat),branches=[]
  assert.ok(offset<b.actions)
  const session=prepare(M,mask,map,seat,offset)
  try{
    const {prefix}=session
    eq(prefix,base.trace.slice(0,offset))
    const run=(arm,n)=>{
      const {trace,paid,result}=session.run(arm,n)
      eq(paid,trace.length)
      const all=prefix.concat(trace)
      const y=result?terminal({result,trace:all,hash:traceHash(all)},seat):null
      branches.push({arm,n,paid,trace,...(y?{result,y}:{})})
      return y?{paid,y}:{paid}
    }
    const call=attempt(b,offset,order,run,{refine:again})
    eq(prefix.length+branches.reduce((s,t)=>s+t.paid,0),call.spent)
    return {prefix:digest(prefix),call,branches}
  }finally{session.close()}
}
export function context(i,seat){
  const dir=join(source,String(i)),p=get(dir,'plan'),key=digest(p)
  const {source:stage,map}=p.job
  eq([p.split,map.i],['search',i])
  const q=join(grid,String(map.index),stage),plan=get(q,'plan')
  eq([digest(plan),plan.config.split],[stage,'search'])
  const index=plan.tasks.findIndex(t=>t.i===i&&t.seat===seat)
  const ref=artifact({dir:q,plan,grid:stage},index,'base')
  return {map,base:ref.one.data,link:ref.link,check(a){
    const t=get(dir,'rows')[seat],arm=t.alias[a]??a
    const item=arm==='base'?ref:verified(dir,key,map,seat,arm)
    eq([item.link,item.receipt.repairs,item.receipt.hash],[t.links[a],0,item.one.data.hash])
    return item.one.data
  }}
}
export function verifyCase(ctx,caseData,t){
  const {offset,seat}=t
  eq([ctx.link,caseData.call,caseData.prefix],[t.base,t.runs.tableAgain,digest(ctx.base.trace.slice(0,offset))])
  for(const {arm,paid,trace,y,result,n} of caseData.branches){
    const ref=ctx.check(arm)
    eq(ref.trace.slice(0,offset),ctx.base.trace.slice(0,offset))
    eq(trace,ref.trace.slice(offset,offset+paid))
    eq([paid,!!y],[Math.min(n,ref.trace.length-offset),ref.trace.length-offset<=n])
    if(y){eq(result,ref.result);eq(y,terminal(ref,seat))}
    else eq(result,undefined)
  }
}
export function run(mode){
  const audit=mode==='audit',verify=audit||mode==='verify'
  assert.ok(verify||mode==='run')
  const ref=get(budget,'summary'),rows=get(budget,'rows')
  eq(ref.rows,digest(rows))
  const plan={revision,cases,source:digest(ref),purpose:'Selected diagnostics for reuse, refinement and cutoffs, not an estimate of strength.'}
  const unlock=verify?()=>{}:lock(root)
  let M,undo,mask
  try{
    console.log(root)
    save(root,'plan',plan,verify)
    const tests=[]
    for(const [i,seat] of cases){
      const name=i+'-'+seat,t=rows.find(u=>u.i===i&&u.seat===seat),ctx=context(i,seat)
      const cached=existsSync(join(root,name+'.json'))
      if(!verify&&existsSync(join(root,'STOP')))return
      if(!cached||mode==='verify'){
        if(!M){M=native();undo=installKnownForts(M);mask=protectedView(M)}
        assert.ok(!audit)
        const r=refine(M,mask,ctx.map,seat,ctx.base,t.offset,t.orders.table)
        verifyCase(ctx,r,t)
        save(root,name,r,verify||cached)
      }
      const r=get(root,name)
      verifyCase(ctx,r,t)
      const seal={i,seat,hash:digest(r),cost:r.call.spent,offset:t.offset,arms:r.branches.length,
        best:r.call.best,cut:r.call.log.some(t=>t.status==='cap')}
      tests.push(seal)
      console.log(JSON.stringify(seal))
    }
    save(root,'summary',{plan:digest(plan),tests},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)run(process.argv[2]?.replace(/^--/,''))
