// One-shot advisory monitor. Its only subprocess enumerates native handles.
// No imports from the game or training pipeline. No calls to trainers.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync,realpathSync,existsSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {roles} from './mistvale-evolution-inlet-shoal-health-pins.mjs'
import {identity,inspect} from './mistvale-evolution-inlet-shoal-health-handles.mjs'
import {audit,digest} from './mistvale-evolution-inlet-shoal-health-score.mjs'

const scripts=dirname(fileURLToPath(import.meta.url))
const db=join(scripts,'..','training','mistvale','evolution','inlet')
const paths=Object.fromEntries(roles.map(r=>[r.name,join(db+r.parent,r.rev)]))
const assertPath=p=>{assert.equal(realpathSync.native(p),p);return p}
const text=p=>readFileSync(assertPath(p),'utf8')
const get=(d,k)=>JSON.parse(text(join(d,k+'.json')))
const read=(name,k)=>get(paths[name],k)
const list=d=>readdirSync(assertPath(d))
const flags=d=>['STOP','pause','stop'].some(f=>existsSync(join(d,f)))
const supervised=new Set(['variety','pivot-stream','pivot-forks'])
const observers=new Set(['lessons','pivot-ledger','archive-index','contact-index','warden-watch'])
const late=new Set(['tide-lead','tide-guard','tide-witness'])
const empty=()=>Object.create(null)
const eq=assert.deepEqual

function pins(role,cache){
  const files=new Map()
  function walk(id){
    if(files.has(id))return
    if(!cache.has(id))cache.set(id,text(join(scripts,id)))
    const s=cache.get(id)
    files.set(id,s)
    for(const [,next] of s.matchAll(/(?:from|import)\s*['"]\.\/((?:train-)?mistvale-[a-z0-9-]+\.mjs)['"]/g))walk(next)
  }
  walk(role.script)
  eq(digest([...files]),role.code)
  if(role.preload)eq(digest(text(join(scripts,'mistvale-evolution-input-cache.mjs'))),
    '988ae73ba97a791cf6e52eb6881cfe3746be69fd40b32ad7d8662430ff7cf16a')
  if(!role.plan)return null
  const p=read(role.name,'plan')
  eq(digest(p),role.plan)
  if(role.name==='avenue-monitor'){
    const schema=read(role.name,'schema')
    eq([p.schema,schema.split],[digest(schema),'search'])
  }else eq(p.split??p.provenance?.split,'search')
  return p
}
function owner(k){
  if(k==='lessons')return null
  const p=k==='archive-index'?join(db+'-archive','archive.pid'):join(paths[k],k==='warden-watch'?'watch.lock':'trainer.pid')
  if(!existsSync(p))return null
  const raw=text(p)
  const pid=k==='warden-watch'?JSON.parse(raw).pid:Number(raw.trim())
  assert.ok(Number.isSafeInteger(pid)&&pid>0)
  return pid
}

export function prefix(numbers,order=null,start=1){
  const seen=new Set(numbers)
  let n=0
  while(seen.has(order?order[n]:n+start))n++
  const gap=n!==numbers.length
  return {count:n,gap,last:n?(order?order[n-1]:n+start-1):start-1,next:order?order[n]??null:n+start}
}
const numbers=(files,key)=>files.flatMap(f=>{
  const m=/^([a-z]+)-(\d+)\.json$/.exec(f)
  return m&&m[1]===key?[Number(m[2])]:[]
})
const pages=(files,key)=>prefix(numbers(files,key))
function progress(name,positions){
  const d=paths[name],files=list(d),summary=files.includes('summary.json')
  if(observers.has(name)){
    if(name==='lessons')return {observer:true,polish:pages(list(join(d,'polish')),'visit').count,
      variety:pages(list(join(d,'variety')),'map').count}
    if(name==='warden-watch')return {observer:true}
    return {observer:true,checkpoints:files.filter(f=>/^checkpoint-.*\.json$/.test(f)).length}
  }
  let key='closed',goal=60,start=1,order=null,done=summary
  switch(name){
    case 'polish':key='visit';goal=null;break
    case 'pivot-forks':key='visit';goal=3888;break
    case 'variety':case 'unwon':key='map';goal=1080;break
    case 'contact-series':case 'prospect-flow':key='map';goal=323;break
    case 'contact-forward':case 'contact-learn':key='step';goal=323;start=0;break
    case 'corridor-fresh':key='map';goal=96;break
    case 'purse-stream':key='map';goal=positions.length;order=positions;break
    case 'relay-flow':start=0;done=files.includes('handoff.json');break
    case 'tide-witness':key='witness';break
  }
  if(late.has(name)){start=10;goal=51}
  const nums=key==='step'?files.flatMap(f=>/^step-\d+$/.test(f)&&existsSync(join(d,f,'closed.json'))?[Number(f.slice(5))]:[]):numbers(files,key)
  const p=prefix(nums,order,start)
  if(['variety','purse-stream'].includes(name))done=p.count===goal
  if(goal!==null&&(p.count>goal||done&&p.count!==goal))p.gap=true
  if(name==='corridor-fresh'){
    const chunks=pages(files,'closed')
    p.blocks=chunks.count
    if(chunks.gap||p.blocks*16>p.count||done&&p.blocks!==6)p.gap=true
  }
  return {...p,key,goal,done}
}
const parents={
  'contact-learn':['contact-series'],'contact-forward':['contact-learn'],'prospect-flow':['contact-forward'],
  'supply-flow':['pivot-stream'],'portfolio-flow':['supply-flow'],'avenue-flow':['supply-flow'],
  'avenue-monitor':['avenue-flow'],'bastion-stream':['supply-flow','portfolio-flow'],
  'bastion-forward':['pivot-stream'],'hex-forward':['pivot-stream'],'tide-feed':['hex-forward'],
  'tide-flow':['tide-feed'],'tide-guard':['tide-lead'],unwon:['variety']
}
export function requires(name,p,positions){
  if(p.observer||p.done||p.count===p.goal)return []
  if(name==='pivot-stream')return [['variety',positions[12*p.next-1]]]
  if(name==='purse-stream')return [['variety',p.next]]
  if(name==='relay-flow')return [['variety',18*(p.count+1)]]
  if(name==='tide-lead')return [['tide-feed',p.next],['tide-flow',Math.min(59,p.next-1)]]
  if(name==='tide-witness')return [['tide-guard',p.next,'plan']]
  return (parents[name]??[]).map(parent=>[parent,name==='tide-guard'?p.next:p.count+1])
}
export function diagnose(job,blocked=[]){
  const {process:h,stopped,progress:p}=job
  if(stopped)return 'stop-marked'
  if(p.gap)return 'seal-gap'
  if(['conflict','lock-conflict','untrusted'].includes(h.state))return h.state
  if(p.done)return h.state==='live'?'finishing':'complete'
  if(h.state!=='live')return h.state
  if(p.observer)return 'observing'
  if(blocked.some(q=>q.unavailable))return 'dependency-review'
  if(blocked.length)return 'waiting'
  if(p.count===p.goal)return 'finalizing'
  return h.cpuMs>0?'cpu-observed':'ready-no-cpu-sample'
}
// One fixed window of SEALED visits. No conclusion from elapsed wall time.
export function windowDelta(name,rows){
  const polish=name==='polish',a=rows[0].totals,b=rows.at(-1).totals
  const diff=k=>{
    const n=b[k]-a[k]
    assert.ok(Number.isInteger(n)&&n>=0)
    return n
  }
  for(let j=1;j<rows.length;j++)eq(rows[j].chain,digest(rows[j-1]))
  const trials=diff(polish?'tries':'trials')
  const gains=polish?{accepted:diff('accepted'),visitsChanged:diff('changed')}:
    {rescued:diff('rescued'),polished:diff('polished'),newTraces:diff('newTraces')}
  const plateau=trials>0&&(polish?gains.accepted:gains.rescued+gains.polished)===0
  return {visits:rows.length-1,trials,...gains,plateau}
}
const history=[
  ['supply-recovery','72c857790e35a216e36b13a6610a2ea36b6a6ad92d5e1d22d1467902e66aff6e','6d2ba4573aab8047647aeb3718398e3e47b6ffeddc75cc569facff9421718eb0'],
  ['corridor-wave','4814a6fa4e96942bf9e0c3cd6f8bb01343678bdbab01743bb5d7d086b2224ab6','fb2b5470ae2611446b67ce1c2279607889697b7f05a0dc376b11bc94d1b2a900'],
  ['tide-archive','afa550f003e4de28a1c1d58f8bbf4275fcba627e5e6f5fc0e17d9ef12b252c00','e3ad7b53d971741e2ff508113f72392b5af296668db662bf994879d2e7df3bd7'],
  ['pivot-pairs','d9f378c464585a58a7d2723b19e84ef1be284ea22aa8fb0073a60584712daaaa','070566a95ebd74da4a387024bbf6c6f621ba4c8814946d685e728dcc02979518']
]
function historical(){
  const out=[]
  for(const [k,r,hash] of history){
    const dir=join(db,k,r)
    eq(get(dir,'plan').split,'search')
    const sum=get(dir,'summary')
    eq(digest(sum),hash)
    if(k==='pivot-pairs')eq(sum.chain,digest(get(dir,'closed-24')))
    out.push(k)
  }
  const d=db+'-variety-bank'
  eq(get(d,'manifest').split,'search')
  eq(digest(get(d,'verified')),'1028d26024c021cffee804767ae8e1cbadd75dd8aa25082528c98f6a72f1e722')
  return [...out,'variety-bank']
}
const valid=new Set(['complete','finishing','observing','waiting','ready-no-cpu-sample','cpu-observed','finalizing'])
export function advise(name,job){
  if(job.status==='stop-marked')return '保留人工停止标记'
  if(job.status==='complete'||job.status==='finishing')return '已封尾，不续算'
  if(job.status==='dependency-review')return '先核查首个上游缺口和停止标记，保留下游票据'
  if(job.status==='seal-gap'||job.status==='check-failed')return '先复核原封存链与版本，禁止跨越缺口'
  if(job.status==='waiting')return '等待所列上游凭据'
  if(valid.has(job.status))return '保留现有进程'
  if(supervised.has(name))return '已有守护范围，只核对守护事件，不重复接管'
  return '核对原句柄退出证据、人工停止意图及锁归属，确认唯一写入者后再评估原版本续算'
}
export function report(inventory=inspect()){
  const jobs=empty(),plans=empty(),cache=new Map(),issues=[],windows=empty()
  const add=(role,check)=>issues.push({role,check})
  for(const r of roles){
    const k=r.name
    jobs[k]={process:{state:'untrusted'},supervised:supervised.has(k)}
    try{
      jobs[k].process=identity(r,inventory,owner(k))
      jobs[k].stopped=flags(paths[k])||flags(db)||k==='archive-index'&&flags(db+'-archive')||
        (k==='warden-watch'||supervised.has(k))&&flags(db+'-warden')
    }catch{add(k,'lock-or-stop')}
    try{plans[k]=pins(r,cache)}catch{add(k,'source-or-plan')}
  }
  const positions=plans['pivot-stream']?.positions?.map(i=>i+1)
  if(!positions||positions.length!==720||positions.some((v,j)=>!Number.isInteger(v)||v<1||v>1080||j>0&&v<=positions[j-1]))add('pivot-stream','schedule')
  // Downstream first prevents a just-written page from appearing ahead
  // of a stale upstream snapshot.
  for(const role of [...roles].reverse()){
    const k=role.name
    if(!Object.hasOwn(plans,k)||!positions&&k==='purse-stream')continue
    try{jobs[k].progress=progress(k,positions)}
    catch{add(k,'markers')}
  }
  for(const [k,job] of Object.entries(jobs)){
    const p=job.progress
    if(!p||!positions&&k==='pivot-stream'){job.status='check-failed';continue}
    const blockers=[]
    for(const [parent,needed,type] of requires(k,p,positions)){
      const u=jobs[parent],q=u.progress
      const available=type==='plan'?existsSync(join(paths[parent],'block-'+needed,'plan.json')):
        q&&(late.has(parent)?q.last:q.count)>=needed
      if(!available||q?.gap)blockers.push({parent,needed,type:type??'seal',unavailable:
        !q||q.gap||q.done||u.stopped||u.process.state!=='live'||u.status==='dependency-review'})
    }
    job.blockers=blockers
    job.status=diagnose(job,blockers)
    if(!valid.has(job.status))add(k,job.status)
    if(['polish','pivot-forks'].includes(k)&&p.count>=25&&!p.gap){
      try{windows[k]=windowDelta(k,Array.from({length:25},(_,i)=>read(k,'visit-'+(p.count-24+i))))}
      catch{add(k,'visit-chain')}
    }
  }
  let sealed=null,tide=null
  for(const [name,j] of Object.entries(jobs))j.advice=advise(name,j)
  try{sealed=historical()}catch{add('history','terminal-seal')}
  try{
    const through=empty()
    for(const k of ['tide-feed','tide-flow','tide-lead','tide-guard','tide-witness']){
      const p=jobs[k].progress
      assert.ok(p&&!p.gap);through[k]=p.last
    }
    assert.ok(through['tide-guard']<=through['tide-lead'])
    tide=audit(read,through,plans)
  }catch{add('tide','receipt-or-score')}
  const live=Object.values(jobs).filter(j=>j.process.state==='live').length
  return {at:new Date().toISOString(),scope:'search',action:'read-only',trusted:inventory.trusted,live,
    monitored:roles.length,issues,jobs,sealed,windows,tide}
}
if(import.meta.main){
  const args=process.argv.slice(2)
  if(args.length>1||args.some(a=>a!=='--json'))throw Error('Expected no arguments or --json')
  const r=report()
  if(args.length)console.log(JSON.stringify(r))
  else{
    console.log('SEARCH 只读巡检',r.at,'已核对句柄',r.live+'/'+r.monitored)
    for(const [k,j] of Object.entries(r.jobs)){
      const p=j.progress
      const label=p?.key?p.key+' '+p.count+(p.goal?'/'+p.goal:''):p?.checkpoints??''
      console.log(k,j.status,label,...(j.blockers??[]).map(b=>b.parent+' '+b.type+' '+b.needed),j.advice)
    }
    console.log(JSON.stringify({issues:r.issues,sealed:r.sealed,windows:r.windows,tide:r.tide},null,2))
  }
  if(r.issues.length||!r.trusted)process.exitCode=2
}
