// Offline search over a sequence of roles, changing only at completed
// turn boundaries. A child inherits its parent's entire prefix. The live
// player sees only the script, public observation and own turn number.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join,relative} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {teamModel} from './mistvale-evolution-rendezvous-front-fit.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {trials as line} from './mistvale-evolution-duty-first-games.mjs'
import {trials as wing} from './mistvale-evolution-duty-flank-games.mjs'
import {firstDuty} from './mistvale-evolution-duty-first.mjs'
import {flank} from './mistvale-evolution-duty-flank.mjs'
import {grade,better} from './mistvale-evolution-duty-depth.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,...['duty-first','duty-flank','duty-depth','duty-trial','rendezvous-play',
  'duty-first-games','duty-flank-games'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const tag='duty-relay-search/'+revision+'/'
const source='8eb3b5dac4c96d64d585ce4174f842c30bc29174dfe3fa88089637d43fb761f7'
export const dir=join(home,'relay-search',revision)
const best=rows=>rows.reduce((a,b)=>better(a,b)?a:b)
const path=file=>relative(root,file).replaceAll('\\','/')
export function sequence(M,ctx,model,script){
  let phase=-1,controller,opened=false
  return v=>{
    const index=script.findLastIndex(t=>t.start<=v.round)
    if(index!==phase){
      phase=index
      const {role}=script[index]
      const scoped={...ctx,notify:event=>{
        ctx.notify({...event,opening:!opened,phase})
        opened=true
      }}
      controller=role==='flank'?flank(M,scoped,model):
        firstDuty(M,scoped,model,index===0?'first':'close')
    }
    return controller(v)
  }
}
export function propose(history){
  const used=new Set(history.map(t=>digest(t.script)))
  const ranked=history.slice().sort((a,b)=>a===b?0:better(a,b)?-1:1)
  for(const t of ranked){
    const last=t.script.at(-1)
    if(!last||t.script.length>=4)continue
    const role=last.role==='first'?'flank':'first'
    // Try a handoff after the initial formation, then after the full
    // phase, then intermediate complete rounds. Never split a pair.
    const rounds=t.active.filter(r=>r>=last.start&&r<t.until&&(role!=='first'||r<24))
    if(!rounds.length)continue
    const priority=[rounds[0],rounds.at(-1),...rounds.slice(1,-1)]
    for(const r of new Set(priority)){
      const script=[...t.script,{role,start:r+1}]
      if(!used.has(digest(script)))return {parent:t.k,script}
    }
  }
  return null
}
export function verifyPrefix(parent,data,round,seat){
  const prefix=trace=>trace.slice(0,trace.findIndex(([k,r])=>k===seat&&r>=round))
  for(const t of [parent,data])assert.ok(t.trace.some(([k,r])=>k===seat&&r===round))
  assert.equal(digest(prefix(parent.trace)),digest(prefix(data.trace)),'Role switch changed history')
}
function entry(job,k,script,file,link,data){
  const seat=job.proof.row.seat
  const result=check(job,data)
  const active=[...new Set(data.events.map(e=>e.round))]
  const until=data.trace.findLast(t=>t[0]===seat)[1]
  return {k,script,file:path(file),link,result,active,until,grade:grade(data.result,seat)}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),{model}=teamModel(),repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,({proof,script,file,key})=>{
    const data=match(M,proof,c=>sequence(M,c,model,script)),link=digest([key,data])
    if(repeat)assert.equal(packed(file).link,link)
    else{assert.ok(!existsSync(file));compress(file,{link,data})}
    return link
  })
}
function cohort(){
  const {key,...prior}=read(join(home,'recovery',source,'summary.json'))
  assert.equal(key,source)
  assert.equal(key,digest(prior))
  const a=line.readTrial('hard','first'),b=wing.readTrial('hard','flank')
  assert.deepEqual(a.plan.tasks,b.plan.tasks)
  assert.deepEqual(a.jobs.map(t=>t.id),prior.ids)
  assert.deepEqual(b.summary,prior.receipts.flank.summary)
  const book=[]
  for(const job of a.jobs){
    if(!prior.remaining.includes(job.id))continue
    const history=[]
    for(const [trials,db,role] of [[line,a,'first'],[wing,b,'flank']]){
      const j=db.jobs[job.j],{data,row}=trials.unpack(j)
      assert.deepEqual(row,db.rows[job.j])
      const t=entry(job,history.length,[{start:1,role}],j.file,row.link,data)
      assert.ok(!t.result.win)
      history.push(t)
    }
    book.push({job,history})
  }
  assert.deepEqual(book.map(t=>t.job.id),prior.remaining)
  return {book,plan:{source,revision,first:a.summary.hash,flank:b.summary.hash,ids:prior.remaining}}
}
export async function search({passes=1,threads=2,verify=false,repeat=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>0&&threads<=8)
  assert.ok(Number.isInteger(passes)&&passes>0&&passes<=100)
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {book,plan}=cohort(),locked=verify||repeat
  const unlock=locked?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,locked)
    let previous=digest(plan),summary
    for(let pass=1;pass<=passes;pass++){
      const folder=join(dir,'pass-'+pass),requests=[]
      const sealed=locked||existsSync(join(folder,'summary.json'))
      for(const [j,{job,history}] of book.entries()){
        const choice=propose(history)
        if(!choice)continue
        const {parent,script}=choice
        const key=digest([previous,job.key,history[parent].link,script])
        requests.push({j,parent,script,key,file:join(folder,'games',job.id+'.json.gz'),proof:job.proof})
      }
      if(!requests.length)break
      const todo=requests.filter(t=>!existsSync(t.file))
      if(sealed)assert.equal(todo.length,0)
      console.log({folder,waiting:todo.length})
      if(todo.length)await batch(url,tag+'play',todo,null,threads)
      const wins=[],rows=[]
      for(const request of requests){
        const {j,parent,script,key,file}=request,{history,job}=book[j]
        const {link,data}=packed(file)
        assert.equal(link,digest([key,data]))
        const t=entry(job,history.length,script,file,link,data)
        const prev=packed(join(root,history[parent].file))
        assert.equal(prev.link,history[parent].link)
        verifyPrefix(prev.data,data,script.at(-1).start,job.proof.row.seat)
        const novel=!history.some(h=>h.result.hash===t.result.hash)&&job.base.hash!==t.result.hash
        const executed=data.events.some(e=>e.phase===script.length-1)
        const improved=better(t,best(history))
        rows.push({id:job.id,parent,pass,novel,executed,improved,...t})
        if(t.result.win)wins.push(request)
        history.push(t)
      }
      if(repeat&&wins.length)await batch(url,tag+'repeat',wins,null,threads)
      const ledger=book.map(({job,history})=>({id:job.id,best:best(history).k,history}))
      summary={previous,pass,attempts:rows.length,rows:digest(rows),ledger:digest(ledger),
        novel:rows.filter(r=>r.novel).length,executed:rows.filter(r=>r.executed).length,
        won:rows.filter(r=>r.result.win).map(r=>r.id),
        solved:ledger.filter(t=>t.history[t.best].result.win).map(t=>t.id)}
      write(folder,'rows',rows,sealed)
      write(folder,'ledger',ledger,sealed)
      write(folder,'summary',summary,sealed)
      previous=digest(summary)
      console.log(summary)
    }
    return {book,summary}
  }finally{unlock()}
}
if(import.meta.main&&isMainThread){
  const {values:t}=parseArgs({options:{passes:{type:'string'},threads:{type:'string'},
    verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await search({...t,threads:Number(t.threads??2),passes:Number(t.passes??1)})
}
