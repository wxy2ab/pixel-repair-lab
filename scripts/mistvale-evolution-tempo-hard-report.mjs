// Command audit. Inputs are the 12 remaining training seats only. Each
// actual attack uses the live combat preview, before applying that action.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {different} from './mistvale-evolution-beacon-hard-continuity.mjs'
import {append} from './mistvale-evolution-beacon-hard-archive.mjs'
import {run as opening,previous,home} from './mistvale-evolution-tempo-hard-games.mjs'
import {run as phase} from './mistvale-evolution-tempo-hard-phase.mjs'
import {run as finish} from './mistvale-evolution-tempo-hard-finish.mjs'
import {audit,totals} from './mistvale-evolution-tempo-hard-review.mjs'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...['tempo-hard-games','tempo-hard-review',
  'tempo-hard-policy','tempo-hard-phase','tempo-hard-pivot','tempo-hard-finish','frontier-screen',
  'sentry-hard-games','beacon-hard-archive'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const name=f=>relative(root,f).replaceAll('\\','/')
export function paired(set,id,left,right){
  const entry=a=>set.all.find(t=>t.task.id===id&&t.task.arm===a)
  const l=entry(left),r=entry(right)
  assert.equal(l.task.parent,r.task.parent)
  const first=packed(l.file).data.trace,other=packed(r.file).data.trace
  const split=different(first,other)
  if(split)assert.deepEqual(first.slice(0,split.offset),other.slice(0,split.offset))
  return {id,left,right,split}
}
const bucket=arr=>Object.fromEntries([...Map.groupBy(arr,t=>t)].map(([k,a])=>[k,a.length]))
export async function report({verify=false}={}){
  const groups={'tempo-entry':opening,'tempo-phase':phase,'tempo-final':finish}
  const verifyOne=g=>g({verify:true}),sets=Object.values(groups).map(verifyOne)
  const plan={revision,previous,sources:sets.map(t=>t.summary)},key=digest(plan),dir=join(home,'audit',key)
  const locked=verify||existsSync(join(dir,'summary.json'))
  write(dir,'plan',plan,locked)
  const starts=new Map(sets[0].rows.map(t=>[t.id,t.start]))
  const M=runtime(),undo=installKnownForts(M),frames=[],index=new Map(),rows=[]
  try{
    const replay=(job,link,data)=>{
      if(!index.has(link)){
        const all=audit(M,job,data)
        index.set(link,all)
        frames.push({id:job.id,link,all})
      }
      return index.get(link)
    }
    for(const [group,set] of sets.entries())for(const [i,t]of set.all.entries()){
      const r=set.rows[i],{job}=t,{seat,config}=job.proof.row
      const source=set.db.roots[r.id],actual=packed(t.file)
      const start=starts.get(r.id)
      const prior=replay(job,source.link,source.data),now=replay(job,actual.link,actual.data)
      const n=r.split?.offset??actual.data.trace.length
      assert.deepEqual(source.data.trace.slice(0,n),actual.data.trace.slice(0,n))
      const moves=actual.log.filter(e=>e.reason==='pivot')
      const brief=(all,a,b=Infinity)=>totals(all.filter(t=>t.round>=a&&t.round<b))
      const orders=actual.log.filter(e=>e.round>=r.start)
      rows.push({group,id:r.id,seat,arm:r.arm,start:r.start,parent:r.parent,link:r.link,path:name(t.file),
        split:r.split,prefix:n,old:r.baseline,actual:r.actual,hp:r.hp,survivors:r.survivors,outAt:r.outAt,
        economy:{extra:orders.filter(t=>t.price).reduce((n,t)=>n+t.price,0),recruit:bucket(orders.filter(t=>t.cost).map(t=>t.action.type))},
        pivot:bucket(moves.map(m=>(m.side+seat)%config.races.length)),counts:bucket(orders.map(t=>t.reason)),
        first:prior.find(t=>t.round===r.start).army,
        matched:[brief(prior,r.start,r.start+5),brief(now,r.start,r.start+5)],
        own:[brief(prior,r.start),brief(now,r.start)],full:brief(now,start)})
    }
  }finally{undo()}
  const pairs=[...[...starts.keys()].map(id=>paired(sets[0],id,'balance','archers')),
    paired(sets[1],'2-80','strong','near'),paired(sets[2],'2-80','cash','both'),paired(sets[2],'2-80','cash','extend')]
  const wins=rows.filter(t=>t.actual.result.win).map(t=>[t.id,t.group,t.arm])
  const recovery=wins.length?(await append(previous,groups,revision,locked)).key:null
  const summary={key,hash:digest(rows),records:digest(frames),comparisons:digest(pairs),n:rows.length,
    changed:rows.filter(r=>r.split).length,unique:new Set(rows.map(t=>t.actual.result.hash)).size,wins,recovery}
  for(const [file,body]of Object.entries({rows,frames,pairs,summary}))write(dir,file,body,locked)
  console.log(JSON.stringify(summary))
  return {summary,rows,frames,pairs,dir}
}
if(import.meta.main)await report(parseArgs({options:{verify:{type:'boolean'}}}).values)
