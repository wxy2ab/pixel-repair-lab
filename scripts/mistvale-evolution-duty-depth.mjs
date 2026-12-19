// Offline search over when to return control. Zero and full are archived
// arms, not free victories. Each subsequent proposal consumes one complete
// game on the same map. A later round never replaces a better victory.
import assert from 'node:assert/strict'
import {join,basename} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {teamModel} from './mistvale-evolution-rendezvous-front-fit.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {trials} from './mistvale-evolution-duty-first-games.mjs'
import {limited,inspect} from './mistvale-evolution-duty-prefix.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-evolution-duty-prefix.mjs','mistvale-evolution-rendezvous-play.mjs'])
const tag='duty-depth/'+revision
export const dir=join(trials.dir,'depth',revision)
export function grade(result,seat){
  const {winner,outAt,hp,rounds,losses}=result
  if(winner===seat)return [1,-rounds,-losses[seat],hp[seat]]
  // Break ties among unsuccessful attempts by rank at elimination, then
  // remaining health share and survival. Never score these as victories.
  const out=outAt[seat]??(rounds+1)
  const eliminated=outAt.filter(t=>t!=null&&t<out).length
  return [0,eliminated,hp[seat]/Math.max(1,hp.reduce((a,b)=>a+b,0)),out,-losses[seat]]
}
export function better(a,b){
  for(let i=0;i<a.grade.length;i++){
    if(a.grade[i]!==b.grade[i])return a.grade[i]>b.grade[i]
  }
  return a.k<b.k
}
function incumbent(history){return history.reduce((a,b)=>better(a,b)?a:b)}
export function propose(events,history){
  const n=events.length
  if(n<2)return null
  const tried=new Set(history.map(h=>h.k))
  const first=events.filter(e=>e.round===events[0].round).length
  if(!tried.has(first))return first
  const best=incumbent(history)
  // Preserve several lengths, favouring complete pairs, turn boundaries
  // and the vicinity of a promising outcome. Partial pairs stay eligible.
  let choice=null,merit=-Infinity
  for(let k=1;k<n;k++){
    if(tried.has(k))continue
    const event=events[k-1],next=events[k]
    const gap=Math.min(...history.map(h=>Math.abs(h.k-k)))
    const complete=next.round!==event.round
    const shot=['fire','counterpress'].includes(event.stage)
    const near=1/Math.abs(k-best.k)
    const value=1.75*complete+.7*(event.stage==='guard')+.4*shot+
      (best.result.win?4:1)*near+2.1*Math.min(1,2*gap/n)+.45*(gap>1)
    if(value>merit){merit=value;choice=k}
  }
  return choice
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),{model}=teamModel(),repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,({proof,k,file,key})=>{
    const data=match(M,proof,ctx=>limited(M,ctx,model,k))
    const link=digest([key,data])
    if(repeat)assert.equal(link,packed(file).link)
    else{
      assert.ok(!existsSync(file))
      compress(file,{link,data})
    }
    return link
  })
}
export async function search({passes=2,threads=3,verify=false,repeat=false}={}){
  assert.ok(Number.isInteger(passes)&&passes>=1&&passes<=100)
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=trials.readTrial('hard','first')
  const plan={revision,policy:basename(trials.dir),source:db.key,games:db.summary.hash}
  const book=db.jobs.map(job=>{
    const {data,row}=trials.unpack(job)
    assert.deepEqual(row,db.rows[job.j])
    const history=[{k:0,result:row.results.control,grade:grade(job.base.result,row.seat)}]
    if(data.events.length)history.push({k:data.events.length,result:row.results.trial,
      grade:grade(data.result,row.seat),link:row.link})
    return {job,row,data,history}
  })
  const locked=verify||repeat,release=locked?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,locked)
    let previous=digest(plan),summary
    for(let pass=1;pass<=passes;pass++){
      const folder=join(dir,'pass-'+pass)
      const sealed=locked||existsSync(join(folder,'summary.json'))
      const jobs=[]
      for(const {job,row,data,history} of book){
        // Full winners have a separate exhaustive ablation. Preserve them.
        if(row.results.trial.win)continue
        const k=propose(data.events,history)
        if(k===null)continue
        const key=digest([previous,row.link,k]),file=join(folder,'games',job.id+'.json.gz')
        jobs.push({j:job.j,proof:job.proof,file,key,k})
      }
      if(!jobs.length)break
      const todo=jobs.filter(t=>!existsSync(t.file))
      if(sealed)assert.equal(todo.length,0)
      console.log({folder,todo:todo.length})
      if(todo.length)await batch(url,tag+'/play',todo,null,threads)
      const wins=[],improved=[],rows=[]
      for(const request of jobs){
        const {j,k,file,key}=request,{data,link}=packed(file)
        const {job,row,data:original,history}=book[j]
        assert.equal(link,digest([key,data]))
        const {result,required,same}=inspect(job,original,data,k)
        const record={k,result,pass,link,grade:grade(data.result,row.seat)}
        const prev=incumbent(history)
        if(result.win){
          wins.push(request)
          if(better(record,prev))improved.push(row.id)
        }
        history.push(record)
        rows.push({id:row.id,j,k,required,same,link,result,grade:record.grade,best:incumbent(history).k})
      }
      if(repeat&&wins.length)await batch(url,tag+'/repeat',wins,null,threads)
      const best=book.map(({row,history})=>({id:row.id,...incumbent(history)}))
      const remaining=best.filter(t=>!t.result.win).map(t=>t.id)
      const solved=best.filter(t=>t.result.win&&t.pass).map(t=>t.id)
      summary={previous,pass,attempts:rows.length,hash:digest(rows),ledger:digest(best),
        wins:wins.length,improved,solved,remaining}
      write(folder,'rows',rows,sealed)
      write(folder,'best',best,sealed)
      write(folder,'summary',summary,sealed)
      previous=digest(summary)
      console.log({...summary,remaining:remaining.length})
    }
    return {book,summary}
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{passes:{type:'string',default:'2'},threads:{type:'string',default:'3'},
    verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await search({...v,threads:Number(v.threads),passes:Number(v.passes)})
}
