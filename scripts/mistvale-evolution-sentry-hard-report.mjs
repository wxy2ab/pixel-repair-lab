// Independent receipt for improved continuations. Repeat promising lines
// without the stats cache. Keep unchanged, shortened or losing games in
// the same comparison table, even when the global winner set is unchanged.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {previous,home,run as games} from './mistvale-evolution-sentry-hard-games.mjs'
import {command} from './mistvale-evolution-sentry-hard-policy.mjs'
import {pressure,run as lance} from './mistvale-evolution-sentry-hard-lance.mjs'
import {append} from './mistvale-evolution-beacon-hard-archive.mjs'
const revision=version([import.meta.url,...['sentry-hard-games','sentry-hard-policy',
  'sentry-hard-lance','beacon-hard-archive','rendezvous-play'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function better(actual,before){
  if(actual.result.win!==before.result.win)return actual.result.win
  return actual.rank<before.rank||actual.rank===before.rank&&actual.survived>before.survived
}
export function native(t,drive){
  const {controller,start,spec}=t.task
  const M=runtime(),undo=installKnownForts(M)
  try{
    const model=frozen().model.x,log=[]
    const data=match(M,t.job.proof,ctx=>drive(M,ctx,model,{controller,start,spec},log))
    const link=digest([t.key,data,log])
    const recorded=packed(t.file)
    assert.equal(link,recorded.link)
    assert.deepEqual(data.trace,recorded.data.trace)
    assert.deepEqual(data.result,recorded.data.result)
    assert.deepEqual(log,recorded.log)
    return {key:t.key,link}
  }finally{undo()}
}
const name=p=>relative(root,p).replaceAll('\\','/')
export async function report({verify=false,repeat=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const sets=[games({verify:true}),lance({verify:true})],drivers=[command,pressure]
  const plan={previous,revision,inputs:sets.map(t=>t.summary)},key=digest(plan),dir=join(home,'report',key)
  const locked=verify||repeat||existsSync(join(dir,'summary.json'))
  write(dir,'plan',plan,locked)
  const rows=sets.flatMap((set,index)=>set.all.map((t,i)=>{
    const r=set.rows[i],origin=set.db.roots[t.job.id]
    const {data,log}=packed(t.file),n=r.prefix.n
    assert.deepEqual(data.trace.slice(0,n),origin.data.trace.slice(0,n))
    const after=log.filter(t=>t.round>=r.start)
    const delta=better(r.actual,r.baseline)
    let proof=null
    if(delta){
      const tag='proof-'+index+'-'+r.arm+'-'+r.id
      const path=join(dir,tag+'.json')
      if(repeat||!existsSync(path)){
        assert.ok(repeat||!locked)
        write(dir,tag,native(t,drivers[index]),locked)
      }
      assert.deepEqual(read(path),{key:r.key,link:r.link})
      proof=name(path)
    }
    return {group:index,id:r.id,arm:r.arm,parent:r.parent,key:r.key,link:r.link,file:name(t.file),start:r.start,
      before:r.baseline,after:r.actual,split:r.split,prefix:r.prefix,delta,proof,
      orders:Object.fromEntries([...Map.groupBy(after,t=>t.reason)].map(([k,a])=>[k,a.length])),
      survivors:r.survivors,leaders:r.leaders,hp:r.hp,outAt:r.outAt}
  }))
  const wins=rows.filter(t=>t.after.result.win)
  let recovery=null
  if(wins.length)recovery=(await append(previous,{'sentry-opening':games,'sentry-lance':lance},revision,locked)).key
  const summary={key,hash:digest(rows),n:rows.length,unique:new Set(rows.map(t=>t.after.result.hash)).size,
    changed:rows.filter(t=>t.split).length,improved:rows.filter(t=>t.delta).map(t=>[t.id,t.arm,t.after.survived,t.after.rank]),
    wins:wins.map(t=>[t.id,t.arm]),recovery}
  write(dir,'rows',rows,locked)
  write(dir,'summary',summary,locked)
  console.log(JSON.stringify(summary))
  return {rows,summary,dir}
}
if(import.meta.main)await report(parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)
