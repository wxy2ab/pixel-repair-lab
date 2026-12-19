// Roll the structured, cost-aware challenger over identical board blocks.
// Freeze training and episode boundaries to the original Merlin study.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,statfsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {source,control,limit} from './mistvale-evolution-inlet-lance-control.mjs'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {plan as input,load} from './mistvale-evolution-inlet-lance-merlin-data.mjs'
import {ready,plan as school,weights,root as original} from './mistvale-evolution-inlet-lance-merlin-school.mjs'
import {extractCosts} from './mistvale-evolution-inlet-lance-merlin-cost.mjs'
import {outcome,fit,assess,summarize} from './mistvale-evolution-inlet-lance-merlin-joint-fit.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-merlin-cadence.mjs')].sort())
export const root=join(home,'lance-merlin-cadence',revision)
export const plan={revision,split:'search',input:digest(input),school:digest(school),limit,
  rule:'Independent earlier-calendar weights predict before refit. Compare the same joint event tree with and without movement cost. Data through 144 already inspected for label design.'}
export const sealed=n=>existsSync(join(root,'through-'+n+'.json'))
export function read(n){
  const t=get(root,'through-'+n),model=get(root,'policy-'+n)
  eq([get(root,'plan'),t.n,t.policy],[plan,n,digest(model)])
  return model
}
function joinRows(rows,costs){
  eq(rows.length,costs.length)
  return rows.map(({x,y},k)=>{
    const t=costs[k]
    assert.ok(t.extra.length>0&&t.extra.every(Number.isFinite))
    return {width:x.length,x:x.concat(t.extra),y:outcome(y,t)}
  })
}
function train(sets){
  const split=sets.length-school.hold,training=sets.slice(0,split).flat(),validation=sets.slice(split).flat()
  const basic=({x,width,y})=>({x:x.slice(0,width),y})
  const plain=fit(training.map(basic),validation.map(basic))
  const travel=fit(training,validation)
  return {models:{plain:plain.net,travel:travel.net},curves:{plain:plain.curve,travel:travel.curve}}
}
export function aggregate(groups){
  return {all:summarize(groups.map(q=>q.all)),eligible:summarize(groups.map(q=>q.eligible))}
}
export async function run(mode,n){
  const verify=mode==='verify'
  assert.ok(['verify','run','follow'].includes(mode)&&Number.isSafeInteger(n)&&n>=48&&n<=limit&&n%24===0)
  const unlock=verify?()=>{}:lock(root)
  let rt
  try{
    eq([input.split,school.split],['search','search'])
    save(root,'plan',plan,verify);console.log(root)
    const sets=[],groups=[],future=[],seen=new Set()
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    let up=digest(input),chain=digest(plan),model,old
    for(let count=48;count<=n;count+=24){
      if(stop())return
      const done=sealed(count)
      while(!ready(count)){
        if(mode!=='follow'||done)throw Error('Missing original checkpoint '+count)
        rt?.close();rt=null
        await wait(45000)
        if(stop())return
      }
      const last=chain,tests=[],previous=model?digest(model):null
      for(let j=sets.length;j<count;j++){
        if(stop())return
        const {t,rows,next}=load(j,up)
        up=next
        assert.ok(!seen.has(t.terrain));seen.add(t.terrain)
        const tag='travel-'+j,prior=existsSync(join(root,tag+'.json'))
        let costs
        if(prior&&!verify){
          const receipt=get(root,tag)
          eq([receipt.j,receipt.chain,receipt.up],[j,chain,up])
          costs=receipt.costs
        }else{
          const disk=statfsSync(root)
          assert.ok(disk.bavail*disk.bsize>=5*1024**3)
          rt??=runtime()
          const src=source(j),ref=control(src)
          eq([src.stamp,src.m.terrain,ref.data.hash],[t.stamp,t.terrain,t.trace])
          costs=extractCosts(rt,src.m,ref,rows)
        }
        const subset=joinRows(rows,costs)
        if(old&&model){
          const result=assess(model,old,subset)
          tests.push(result);groups.push(result)
          if(j>=144)future.push(result)
        }
        sets.push(subset)
        const receipt={j,chain,up,costs}
        save(root,tag,receipt,done||verify)
        chain=digest(receipt)
        if(!prior&&((j+1)%12===0||j<3))console.log('data',j+1,rows.length)
      }
      const parent=get(original,'through-'+count)
      eq([parent.n,parent.up],[count,up])
      old=weights(count)
      if(stop())return
      let curves
      if(done&&!verify){
        model=read(count)
        curves=get(root,'through-'+count).curves
      }else{
        const fit=train(sets)
        model=fit.models;curves=fit.curves
      }
      const out={n:count,chain,last,up,parent:digest(parent),previous,policy:digest(model),curves,
        tests,block:aggregate(tests),all:aggregate(groups),future:aggregate(future)}
      eq(out.all.all.moves,parent.all.live.moves)
      save(root,'policy-'+count,model,done||verify)
      save(root,'through-'+count,out,done||verify)
      chain=digest(out)
      console.log('joint',count,chain,out.all.all.moves,out.all.all.correctedIssues)
    }
    if(n===limit)save(root,'summary',{chain,up},verify)
  }finally{rt?.close();unlock()}
}
if(import.meta.main)await run(process.argv[2]?.slice(2),Number(process.argv[3]??limit))
