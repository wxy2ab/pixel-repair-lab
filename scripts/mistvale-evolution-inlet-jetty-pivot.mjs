// Last resort after the opening edits stall. Intervene only when a dry
// run on the winning replay would actually change a command. Each accepted
// child is the parent of the next intervention. Historical SEARCH only.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources,native} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {get,save,home,digest,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as series,read,has,setup} from './mistvale-evolution-inlet-jetty-series.mjs'
import {root as trim,initial} from './mistvale-evolution-inlet-jetty-trim.mjs'
import {execute} from './mistvale-evolution-inlet-jetty-actors.mjs'
import {options,revised} from './mistvale-evolution-inlet-polish-play.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'

const revision=version([...sources('mistvale-evolution-inlet-jetty-pivot.mjs')])
export const root=join(home,'jetty-pivot',revision)
const eq=assert.deepEqual
export function choose(points,trace,history){
  const pool=[]
  for(const p of points){
    const prefix=digest(trace.slice(0,p.offset))
    for(const {method,action} of p.choices){
      const id=digest([prefix,action])
      if(history.some(t=>t.spec.id===id))continue
      const similar=history.filter(t=>t.spec.method===method).length
      const close=history.filter(t=>Math.abs(t.spec.round-p.round)<=1).length
      const score=2*Math.min(4,p.loss)-.4*p.round-2*similar-3*close
      pool.push({id,method,action,round:p.round,offset:p.offset,prefix,score})
    }
  }
  return pool.sort((a,b)=>b.score-a.score)[0]
}
export function accept(parent,y){
  return improves(parent,y)&&y.actions<=parent.actions
}
function refine(ctx){
  const {M,mask,m,row,src,start,key,verify,j,stop}=ctx
  const {i,seat}=row,dir=join(root,String(j))
  const saved=verified(series,src,m,seat,start.k)
  eq([saved.link,terminal(saved.one.data,seat)],[start.link,start.y])
  let data=saved.one.data,head={y:start.y,link:start.link,edits:[]},points
  const history=[]
  for(let n=0;n<8&&head.y.actions>start.cap;n++){
    if(stop())return
    points??=options(M,mask,m,seat,data,head.edits)
    const spec=choose(points,data.trace,history)
    if(!spec)break
    const {method,round,offset}=spec
    const edits=head.edits.concat([{method,round}]),arm='pivot-'+n
    save(dir,'plan-'+n,{key,j,i,seat,parent:head.link,spec,edits,history:digest(history)},verify)
    const controller=revised(execute(start.k),edits)
    const call=(audit,replay)=>runOne(M,mask,m,seat,arm,root,key,controller,audit,replay)
    const {link,one}=call(verify,verify)
    const d=one.data,y=terminal(d,seat)
    eq([d.combat,d.repairs,digest(d.trace.slice(0,offset))],[data.combat,[],spec.prefix])
    eq(d.trace[offset],[seat,round,spec.action])
    assert.notDeepEqual(d.trace[offset],data.trace[offset])
    assert.ok(!history.some(t=>t.y.hash===y.hash))
    if(y.win&&!verify)eq(call(true,true).link,link)
    const better=accept(head.y,y)
    const t={arm,link,parent:head.link,spec,edits,y,better}
    history.push(t)
    save(dir,'attempt-'+n,t,verify)
    if(better){data=d;head={y,link,edits};points=null}
    console.log(i,seat,n,round,method,y.win,y.actions,y.rounds,y.losses,better)
  }
  const receipt={j,i,seat,start,history,head,paid:history.reduce((s,t)=>s+t.y.actions,0),
    eligible:history.filter(t=>t.y.win&&t.y.actions<=start.cap).map(t=>t.link)}
  save(root,'receipt-'+j,receipt,verify)
  return digest(receipt)
}
export async function run(mode){
  const verify=mode==='verify'
  assert.ok(verify||mode==='follow'||mode==='run')
  const unlock=verify?()=>{}:lock(root)
  let mask,undo
  try{
    const {plan:p,key:src}=setup(),pre=get(trim,'plan')
    eq([digest(get(series,'plan')),pre.source,p.split],[src,src,'search'])
    const plan={revision,src,trim:digest(pre),limit:8,split:'search'}
    const key=digest(plan),out=[]
    console.log(root)
    save(root,'plan',plan,verify)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    for(const [j,t] of p.tasks.entries()){
      if(!t.empty)continue
      for(const [d,label] of [[series,'done-'],[trim,'receipt-']]){
        if(d===trim&&!initial(read(p,src,j)))break
        while(!has(d,label+j)){
          if(mode==='run'||stop())return
          assert.ok(!verify&&alive(d),'Resume producer '+d)
          await wait(20000)
        }
      }
      if(stop())return
      const row=read(p,src,j),start=initial(row)
      if(!start)continue
      const previous=get(trim,'receipt-'+j)
      eq([previous.start,previous.i,previous.seat],[start,row.i,row.seat])
      if(previous.eligible.length||previous.incumbent.link!==start.link)continue
      const receipt=refine({M,mask,m:p.maps.find(m=>m.i===row.i),row,src,start,key,verify,j,stop})
      if(!receipt)return
      out.push(receipt)
    }
    save(root,'summary',{key,out},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,''))
