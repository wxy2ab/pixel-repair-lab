// Separate, immutable training ledger. At most two independent engines.
// Every successful candidate is re-played through a fresh uncached worker.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {workerData,isMainThread} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {batch} from './mistvale-parallel.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {expedition} from './mistvale-evolution-expedition-policy.mjs'

export const previous='ccce602da66d103c8bea1f6b6dc6311e11a9fbce756385d133f4a790f6ae7efe'
const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',...[
  'expedition-policy','outrider-wing','outrider-column','sanctuary-policy','rendezvous-play','lineup-games',
  'adaptive-driver','runtime','rank-cache','known-forts','duty-hard'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const tag='expedition/'+revision
export function setup(){
  const db=hard(),prior=load(previous)
  assert.deepEqual(db.rows.map(t=>t.id),prior.ids)
  const jobs=db.rows.filter(t=>prior.remaining.includes(t.id)&&t.proof.row.config.victory==='leaders')
  assert.equal(jobs.length,7)
  const targets=jobs.map(t=>({id:t.id,seat:t.proof.row.seat,proof:digest(t.proof),hash:t.base.hash,
    players:t.proof.row.config.races.length,original:outcome(t.base,t.proof.row.seat)}))
  const plan={revision,previous,targets,hard:db.key}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/expedition',key)
  return {dir,key,plan,jobs}
}

// Verify attribution at the moment the attacking side actually removes
// the opponent. A third side eliminating an enemy yields no milestone.
export function milestones(M,job,data){
  const {seat,config}=job.proof.row,g=open(config),seen=new Set(),marks=[],visits=[]
  let first=null
  try{
    const enemies=new Set(g.s.units.filter(u=>u.side!==seat&&u.type==='leader').map(u=>u.id))
    for(const [offset,[k,r,a]] of data.trace.entries()){
      assert.equal(g.side,k)
      assert.equal(g.s.round,r)
      if(!seen.has(k)){
        const v=g.view();v.config.seed=0;M.wildUnits(v);seen.add(k)
      }
      const target=k===seat&&enemies.has(a.target)&&
        (a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack')?
        g.s.units.find(u=>u.id===a.target&&u.hp>0):null
      const hp=target?.hp
      if(target&&!first)first={r,offset}
      g.act(a)
      if(target){
        const left=g.s.units.find(u=>u.id===a.target&&u.hp>0)?.hp??0
        visits.push({round:r,offset,actor:a.id,target:a.target,hp,left})
        if(!left)marks.push({round:r,offset,target:a.target,actor:a.id})
      }
    }
    assert.deepEqual(g.result(),data.result)
    return {marks,visits,first}
  }finally{g.dispose()}
}
const basic={start:4,stop:40,stock:4,launch:16,mode:'near',rally:0,wait:true,
  group:24,size:15,bows:9,keep:5,axis:0,protect:0,boost:true}
export function opening(index){
  return {...basic,...[
    {},{start:3,stock:5,axis:-2,mode:'weak',launch:18,protect:1},
    {start:5,stock:5,rally:12,axis:2,mode:'danger',protect:1},
    {start:4,stock:6,launch:19,axis:1,mode:'flank'},
    {start:2,stock:4,rally:14,axis:-3,mode:'near',protect:2},
    {start:6,stock:4,axis:1,mode:'weak',wait:false,protect:1},
    {start:4,stock:3,axis:-1,mode:'danger',protect:1},
    {start:3,stock:6,rally:13,axis:0,mode:'near'},
    {start:7,stock:6,axis:3,mode:'danger',launch:21,protect:1},
    {start:2,stock:5,axis:-2,mode:'flank',launch:18,protect:1},
    {start:5,stock:7,axis:0,mode:'near',launch:22,protect:2},
    {start:6,stock:3,axis:-2,mode:'danger',rally:10,wait:false},
    {start:3,stock:5,axis:4,mode:'danger',protect:1,boost:false},
    {start:5,stock:4,axis:0,mode:'flank',protect:1,boost:false},
    {start:1,stock:6,launch:18,mode:'near',axis:2,rally:12,protect:0},
    {start:6,stock:6,launch:24,mode:'weak',axis:-1,protect:2,rally:10}][index]}
}
export function preferred(a,b){
  return Number(b.actual.result.win)-Number(a.actual.result.win)||b.marks.length-a.marks.length||
    a.actual.rank-b.actual.rank||a.closestHP-b.closestHP||b.actual.survived-a.actual.survived||
    a.actual.result.losses-b.actual.result.losses||a.arm.localeCompare(b.arm,'en')
}
function extension(parent,index){
  const start=parent.cut.round+1
  const stock=[5,4,6,3,6,5,7,4,5,3,7,4][index]
  const next={...basic,start,stock,launch:start+stock+3,stop:start+23,
    mode:['near','danger','weak','flank'][index%4],axis:[0,-2,2,0,-3,4][index%6],
    protect:[0,1,1,0,2,0][index%6],rally:index%4===3?12:0,wait:index%5!==4}
  return [...parent.policy.filter(t=>t.start<start),next]
}
export function tasks(db,step,rows){
  const out=[]
  for(const job of db.jobs){
    const history=rows.filter(t=>t.id===job.id).sort(preferred)
    if(history.some(r=>r.actual.result.win))continue
    const parents=history.filter(r=>r.cut),used=new Set(history.map(t=>digest(t.policy)))
    const proposal=(i,policy,parent=null)=>{
      const fingerprint=digest(policy)
      if(used.has(fingerprint))return false
      used.add(fingerprint)
      const task={id:job.id,step,arm:'leg-'+step+'-'+i,policy,parent:parent?.link??null,
        prefix:parent?.cut??null}
      const key=digest([db.key,task]),file=join(db.dir,task.arm,task.id+'.json.gz')
      out.push({job,task,key,file})
      return true
    }
    for(let i=0;i<4;i++){
      const index=(step-1)*4+i
      if(!parents.length||i===3&&step!==4){proposal(i,[opening(index)]);continue}
      const p=parents[0]
      let added=false
      for(let u=0;u<12&&!added;u++)added=proposal(i,extension(p,(index+u-4)%12),p)
      if(!added)proposal(i,[opening(index)])
    }
  }
  return out
}
export function finish(M,{job,task,key}){
  const log=[]
  const data=match(M,job.proof,ctx=>expedition(M,ctx,task.policy,log))
  return {data,log,link:digest([key,data,log])}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,t=>{
    const record=finish(M,t)
    if(repeat){
      assert.equal(record.link,packed(t.file).link)
    }else{
      assert.ok(!existsSync(t.file))
      compress(t.file,record)
    }
    return record.link
  })
}
export function inspect(M,item){
  const {job,task,key,file}=item,{seat}=job.proof.row
  const {data,log,link}=packed(file)
  assert.equal(link,digest([key,data,log]))
  const actual=outcome(data,seat)
  assert.deepEqual(check(job,data),actual.result)
  if(task.prefix){
    assert.equal(digest(data.trace.slice(0,task.prefix.n)),task.prefix.hash)
    assert.equal(data.trace[task.prefix.n-1][2].kind,'end')
  }
  const {marks,visits,first}=milestones(M,job,data)
  const last=marks.at(-1)
  const n=last?data.trace.findIndex(([k,r,a])=>r===last.round&&k===seat&&a.kind==='end')+1:0
  const cut=n&&!actual.result.win?{round:last.round,n,hash:digest(data.trace.slice(0,n))}:null
  const closestHP=Math.min(999,...visits.filter(t=>!last||t.offset>last.offset).map(t=>t.left))
  const events=data.events
  const counts=Object.fromEntries(Object.entries(Object.groupBy(events,e=>e.stage)).map(([k,a])=>[k,a.length]))
  const changed=actual.result.hash!==job.base.hash
  return {...task,key,link,actual,first,marks,visits,closestHP,cut,orders:events.length,counts,changed,
    winds:events.filter(e=>e.action.item==='tailwind'&&e.action.kind==='use').length,
    double:events.filter(e=>e.stage==='repeat'&&e.action.kind==='use').length}
}
const proofName=t=>'proof-'+t.task.arm+'-'+t.task.id
export async function run({until,verify=false,threads=2,repeat=false}={}){
  assert.ok([1,2].includes(threads))
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=setup(),{dir,key,plan}=db,M=runtime(),undo=installKnownForts(M)
  let latest=0
  while(existsSync(join(dir,'step-'+(latest+1)+'.json')))latest++
  until??=verify||repeat?latest:1
  assert.ok(Number.isInteger(until)&&until>0&&until<=4)
  const all=[],rows=[]
  const locked=verify||repeat
  write(dir,'plan',plan,locked)
  let parent=key,summary
  try{
    for(let step=1;step<=until;step++){
      const jobs=tasks(db,step,rows),name='step-'+step
      const sealed=locked||existsSync(join(dir,name+'.json'))
      const pending=jobs.filter(t=>!existsSync(t.file))
      if(sealed)assert.equal(pending.length,0)
      if(pending.length){
        console.log(JSON.stringify({dir,step,todo:pending.length}))
        await batch(url,tag+'/play',pending,null,threads)
      }
      const stage=jobs.map(t=>inspect(M,t))
      const wins=jobs.filter((_,j)=>stage[j].actual.result.win)
      const proofNeeded=wins.filter(t=>repeat||!existsSync(join(dir,proofName(t)+'.json')))
      if(sealed&&!repeat)assert.ok(!proofNeeded.length)
      if(proofNeeded.length){
        const links=await batch(url,tag+'/repeat',proofNeeded,null,threads)
        for(const [i,t] of proofNeeded.entries()){
          write(dir,proofName(t),{key:t.key,link:links[i]},sealed)
        }
      }
      for(const t of wins)assert.deepEqual(read(join(dir,proofName(t)+'.json')),{key:t.key,link:packed(t.file).link})
      all.push(...jobs)
      rows.push(...stage)
      summary={key,step,parent,n:rows.length,hash:digest(rows),unique:new Set(rows.map(r=>r.actual.result.hash)).size,
        successes:rows.filter(t=>t.actual.result.win).map(t=>[t.id,t.arm,t.link]),
        firstKills:rows.filter(t=>t.marks.length).length,hit:rows.filter(t=>t.visits.length).length,
        best:plan.targets.map(t=>{
          const r=rows.filter(z=>z.id===t.id).sort(preferred)[0]
          return [t.id,r.arm,r.marks.length,r.closestHP,r.actual.rank,r.actual.result.rounds]
        })}
      write(dir,name,{summary,rows},sealed)
      parent=digest(summary)
      if(!sealed||step===until)console.log(JSON.stringify(summary))
    }
    return {db,all,rows,parent,summary}
  }finally{undo()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{until:{type:'string'},threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...v,until:v.until?Number(v.until):undefined,threads:Number(v.threads??2)})
}
