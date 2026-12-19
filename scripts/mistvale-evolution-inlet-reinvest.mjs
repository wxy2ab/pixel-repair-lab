// Compare schedules on identical paid panels. A request is charged even
// when its resulting trace duplicates one already tried. No current
// alternative enters the ranking before the corresponding read().
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {mkdirSync,writeFileSync,existsSync,readFileSync,unlinkSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
const root=fileURLToPath(new URL('../training/mistvale/evolution/inlet',import.meta.url))
const parent='e7bef0bc3fc033dac5122ad987964572b5dd088be47ad6f43583c6d2661a881c'
const input=join(root,'confluence',parent)
const grid=join(root,'grid/16b94b6b769269c156ca6c7008a7355114702db885c569a9b41642aa581ef2da')
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const revision=hash(readFileSync(new URL(import.meta.url),'utf8').replaceAll('\r\n','\n'))
const dir=join(root,'reinvest',revision)
const read=(d,k)=>JSON.parse(readFileSync(join(d,k+'.json')))
const id=t=>t.i+'/'+t.seat
const improves=(r,y)=>y.win&&(!r.win||y.rounds<=r.rounds&&y.losses<=r.losses&&
  (y.rounds<r.rounds||y.losses<r.losses))
const count=(ts,f)=>ts.filter(f).length

// Conditional gain given that *all* paid choices failed. The fallback
// prior shrinks across related seats but never mixes incompatible arms.
function bid(s,history){
  const remaining=s.q.menu.filter(k=>!s.seen.has(k))
  if(!remaining.length)return null
  const earlier=history[s.q.group]??[]
  const keys=[...s.seen.keys()]
  const stats=remaining.map(arm=>{
    let n=0,hits=0,repeated=0
    for(const {outcomes:y} of earlier){
      if(keys.some(k=>y[k].win))continue
      const duplicate=keys.some(k=>y[k].hash===y[arm].hash)
      if(duplicate)repeated++
      if(y[arm].win)hits++
      n++
    }
    return {arm,n,hits,repeated,value:(hits+.8)/(n+6)*(1-.65*repeated/(n+1))}
  })
  return stats.sort((a,b)=>b.value-a.value)[0]
}
export function allocate(tasks,history,request,rank=true){
  let left=2*tasks.length
  const order=[],states=tasks.map(q=>{
    const {paid,active}=q
    const s={q,seen:new Map(Object.entries(paid)),tries:[],better:false,solved:Object.values(paid).some(y=>y.win)}
    assert.ok(paid[active]&&paid.base)
    return s
  })
  function ask(s,arm,credit){
    assert.ok(left>0&&s.q.menu.includes(arm)&&!s.seen.has(arm))
    left--
    const r=request(s.q,arm)
    s.seen.set(arm,r)
    s.tries.push(arm)
    s.solved||=r.win
    s.better||=improves(s.q.paid[s.q.active],r)
    order.push({seat:id(s.q),arm,credit})
  }
  // Preserve the original first trial, and any second trial that might
  // still rescue an unsolved seat or improve an initially winning game.
  for(const s of states)ask(s,s.q.first,'first')
  const saved=[]
  for(const s of states){
    if(!s.solved||s.q.paid[s.q.active].win&&!s.better)ask(s,s.q.next(),'second')
    else saved.push(s)
  }
  const budget=left
  const pending=states.filter(s=>!s.solved)
  let bids=[]
  function offer(s){
    if(s.solved)return
    const p=bid(s,rank?history:{})
    if(p)bids.push({s,p})
  }
  pending.forEach(offer)
  while(left&&bids.length){
    bids.sort((a,b)=>b.p.value-a.p.value||a.s.tries.length-b.s.tries.length)
    const {s,p}=bids.shift()
    ask(s,p.arm,p)
    offer(s)
  }
  const moved=budget-left
  // If every viable alternative has been tried, reinstate the unspent
  // requests on solved seats to look for cheaper and faster victories.
  for(const s of saved)if(left)ask(s,s.q.next(),'quality')
  assert.equal(left,0)
  const rows=states.map(({q,seen,tries,better,solved})=>({
    i:q.i,seat:q.seat,group:q.group,tries,solved,improved:q.paid[q.active].win&&better,
    distinct:new Set([...seen.values()].map(y=>y.hash)).size,
    winners:[...seen].filter(([,r])=>r.win).map(([k])=>k)
  }))
  return {rows,order,budget,moved}
}
function compare(rows,ref,raw){
  const byKey=new Map(ref.map(t=>[id(t),t]))
  const b=t=>byKey.get(id(t))
  assert.ok(rows.every(t=>(!b(t).solved||t.solved)&&(!b(t).better||t.improved)))
  return {seats:rows.length,requests:rows.reduce((s,t)=>s+t.tries.length,0),
    old:count(rows,t=>b(t).solved),solved:count(rows,t=>t.solved),improved:count(rows,t=>t.improved),
    ceiling:count(raw,t=>Object.values(t.results).some(y=>y.win)),
    added:rows.filter(t=>t.solved&&!b(t).solved).map(id)}
}
function evaluate(index,chain){
  const file='batch-'+index,report=read(input,file),source=join(input,''+index,report.key)
  const plan=read(source,'plan'),model=read(source,'model'),ref=read(source,'rows')
  const stamp=read(grid,file),folder=join(grid,''+index,stamp.grid)
  const p=read(folder,'plan'),raw=read(folder,'rows')
  assert.deepEqual([report.index,report.source.stamp,hash(plan),plan.revision,plan.split,plan.index,
    plan.hash,hash(ref),model.bandit.index,hash(p),p.config.split,hash(raw),raw.length,ref.length],
    [index,stamp,report.key,parent,'search',index,hash(model),report.hash,index,stamp.grid,'search',stamp.hash,108,108])
  const labels=new Map()
  const tasks=ref.map((t,j)=>{
    const {i,seat,group,played:active}=t,r=raw[j],m=p.tasks[j]
    assert.deepEqual([r.i,r.seat,r.group,m.i,m.seat],[i,seat,group,i,seat])
    const paid={base:r.results.base,[active]:r.results[active]}
    if(r.results.prior)paid.prior=r.results.prior
    // Structural aliases were identified by the already paid prior
    // game never reaching its decision point. No hash-based free skips.
    const menu=m.items.filter(v=>v.arm===v.from&&!paid[v.arm]).map(v=>v.arm)
    assert.ok(t.tried.every(k=>menu.includes(k)))
    labels.set(id(t),r.results)
    return {i,seat,group,active,paid,menu,first:t.tried[0],next:()=>t.tried[1]}
  })
  const variants={}
  for(const scope of ['map','roundRobin','batch']){
    const pools=scope==='map'?[...Map.groupBy(tasks,t=>t.i).values()]:[tasks]
    const rows=[],orders=[]
    let saved=0,moved=0
    for(const pool of pools){
      const c=allocate(pool,model.bandit.groups,(q,k)=>labels.get(id(q))[k],scope!=='roundRobin')
      rows.push(...c.rows)
      orders.push(...c.order)
      saved+=c.budget
      moved+=c.moved
    }
    const stats=compare(rows,ref,raw)
    assert.equal(stats.requests,2*raw.length)
    assert.deepEqual([stats.old,stats.improved],[report.stats.final,report.stats.better])
    variants[scope]={rows,orders,stats:{...stats,saved,moved}}
  }
  return {index,chain,revision,parent,stamp,source:hash(report),split:'search',variants}
}
function alive(folder){
  try{
    const pid=Number(readFileSync(join(folder,'trainer.pid'),'utf8'))
    assert.ok(Number.isSafeInteger(pid)&&pid>0)
    process.kill(pid,0)
    return true
  }catch(e){if(['ESRCH','ENOENT'].includes(e.code))return false;throw e}
}
export async function run(through,mode){
  assert.ok(Number.isInteger(through)&&through>=184&&through<=210&&['verify','run','follow'].includes(mode))
  const verify=mode==='verify',lock=join(dir,'trainer.pid')
  if(!verify){
    mkdirSync(dir,{recursive:true})
    assert.ok(!alive(dir))
    if(existsSync(lock))unlinkSync(lock)
    writeFileSync(lock,String(process.pid),{flag:'wx'})
  }
  try{
    let chain=revision
    const total={},forward={}
    console.log(JSON.stringify({revision,through,mode}))
    for(let i=184;i<=through;i++){
      const k='batch-'+i,file=join(input,k+'.json')
      while(mode==='follow'&&!existsSync(file)&&alive(input))await wait(30000)
      if(!existsSync(file)&&mode==='follow')break
      const r=evaluate(i,chain)
      for(const [scope,v] of Object.entries(r.variants)){
        for(const acc of i>=197?[total,forward]:[total]){
          const s=acc[scope]??={}
          for(const [key,val] of Object.entries(v.stats))s[key]=(s[key]??0)+(Array.isArray(val)?val.length:val)
        }
      }
      const data={...r,total,forward},path=join(dir,k+'.json')
      if(verify||existsSync(path))assert.equal(hash(read(dir,k)),hash(data))
      else writeFileSync(path,JSON.stringify(data)+'\n',{flag:'wx'})
      chain=hash(data)
      console.log(JSON.stringify({i,chain,total,forward}))
    }
  }finally{
    if(!verify&&Number(readFileSync(lock,'utf8'))===process.pid)unlinkSync(lock)
  }
}
if(import.meta.main)await run(Number(process.argv[2]??210),process.argv[3]?.replace(/^--/,'')??'run')
