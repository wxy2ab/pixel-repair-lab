// Preserve both quality trials on every seat with an existing win.
// Reallocate only after the first extra trial has rescued an unsolved seat.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {setTimeout as wait} from 'node:timers/promises'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {allocate} from './mistvale-evolution-inlet-reinvest.mjs'
const home=fileURLToPath(new URL('../training/mistvale/evolution/inlet',import.meta.url))
const parent='fe37a9ac8793b9ad5b76244a80ddbedc128b9182eacdce836187382b8bbd7c98'
const source=join(home,'reinvest',parent)
const get=(dir,k)=>JSON.parse(readFileSync(join(dir,k+'.json')))
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const code=f=>readFileSync(new URL(f,import.meta.url),'utf8').replaceAll('\r\n','\n')
assert.equal(digest(code('./mistvale-evolution-inlet-reinvest.mjs')),parent)
const revision=digest([code(import.meta.url),parent]),out=join(home,'retain',revision)
const id=t=>t.i+'/'+t.seat
const sameOrBetter=(a,b)=>b.win&&(!a.win||b.rounds<=a.rounds&&b.losses<=a.losses)
const better=(a,b)=>sameOrBetter(a,b)&&(!a.win||b.rounds<a.rounds||b.losses<a.losses)
export function reserve(tasks,history,read,rank){
  const tries=new Map(),pool=[]
  for(const q of tasks){
    if(!Object.values(q.paid).some(r=>r.win)){pool.push(q);continue}
    read(q,q.first)
    const second=q.next()
    read(q,second)
    tries.set(id(q),[q.first,second])
  }
  const allocation=allocate(pool,history,read,rank)
  for(const r of allocation.rows)tries.set(id(r),r.tries)
  return tasks.map(q=>tries.get(id(q)))
}
export function cost(paid,old,trial){
  const known=Object.values(paid),have=known.some(y=>y.win)
  const improvesAll=b=>known.every(a=>better(a,b))
  const all=[...known,...trial]
  const superior=old.filter(improvesAll)
  return {solved:all.some(t=>t.win),quality:have&&trial.some(improvesAll),
    missing:have&&superior.some(a=>!all.some(b=>sameOrBetter(a,b))),
    trade:have&&old.some(a=>a.win&&![...known,...trial].some(b=>sameOrBetter(a,b))),
    commands:trial.reduce((n,t)=>n+t.actions,0)}
}
function runStage(i,previous){
  const name='batch-'+i,record=get(source,name)
  assert.deepEqual([record.index,record.revision,record.chain,record.split],[i,parent,previous,'search'])
  const c=join(home,'confluence',record.parent),summary=get(c,name)
  const d=join(c,''+i,summary.key),m=get(d,'model'),plan=get(d,'plan'),ref=get(d,'rows')
  const g=join(home,'grid/16b94b6b769269c156ca6c7008a7355114702db885c569a9b41642aa581ef2da',''+i,record.stamp.grid)
  const grid=get(g,'plan'),matrix=get(g,'rows')
  assert.deepEqual([digest(summary),digest(plan),digest(m),digest(ref),digest(grid),digest(matrix),m.bandit.index],
    [record.source,summary.key,plan.hash,summary.hash,record.stamp.grid,record.stamp.hash,i])
  const labels=new Map()
  const tasks=ref.map((t,j)=>{
    const {i,seat,group,played:active}=t,y=matrix[j].results
    assert.deepEqual([i,seat],[matrix[j].i,matrix[j].seat])
    labels.set(id(t),y)
    const paid={base:y.base,[active]:y[active]}
    if(y.prior)paid.prior=y.prior
    const menu=grid.tasks[j].items.filter(a=>a.arm===a.from&&!paid[a.arm]).map(a=>a.arm)
    return {i,seat,group,active,paid,menu,first:t.tried[0],next:()=>t.tried[1]}
  })
  const read=(q,k)=>labels.get(id(q))[k]
  const trials={fixed:ref.map(t=>t.tried)}
  for(const [k,v] of Object.entries(record.variants)){
    assert.deepEqual(v.rows.map(id),tasks.map(id))
    trials[k]=v.rows.map(t=>t.tries)
  }
  trials.protect=reserve(tasks,m.bandit.groups,read,true)
  trials.rotate=reserve(tasks,m.bandit.groups,read,false)
  const stats={}
  for(const [k,calls] of Object.entries(trials)){
    const totals={requests:0,commands:0,solved:0,quality:0,missing:0,trade:0,added:0}
    for(const [j,ks] of calls.entries()){
      const q=tasks[j],old=ref[j].tried
      assert.ok(ks.every(a=>q.menu.includes(a))&&new Set(ks).size===ks.length)
      const at=a=>read(q,a)
      const report=cost(q.paid,old.map(at),ks.map(at))
      if(k==='protect'||k==='rotate'){
        if(ref[j].kept)assert.deepEqual(ks,old)
        assert.ok(!report.trade&&!report.missing)
      }
      assert.ok(!ref[j].solved||report.solved)
      totals.requests+=ks.length
      for(const [name,val] of Object.entries(report))totals[name]+=Number(val)
      if(!ref[j].solved&&report.solved)totals.added++
    }
    assert.equal(totals.requests,tasks.length*2)
    stats[k]=totals
  }
  return {revision,i,input:digest(record),stats,rows:tasks.map((t,j)=>({id:id(t),protect:trials.protect[j],rotate:trials.rotate[j]}))}
}
async function run(through,mode){
  assert.ok(Number.isInteger(through)&&through>=184&&through<=210&&['run','verify','follow'].includes(mode))
  const total={},future={}
  let previous=parent
  if(mode!=='verify')mkdirSync(out,{recursive:true})
  for(let i=184;i<=through;i++){
    const k='batch-'+i,file=join(out,k+'.json')
    while(!existsSync(join(source,k+'.json'))&&mode==='follow'){
      try{process.kill(Number(readFileSync(join(source,'trainer.pid'),'utf8')),0)}
      catch(e){if(e.code==='ENOENT'||e.code==='ESRCH')return;throw e}
      await wait(30000)
    }
    const r=runStage(i,previous)
    for(const [a,s] of Object.entries(r.stats))for(const acc of i>=197?[total,future]:[total]){
      const t=acc[a]??={}
      for(const [name,v] of Object.entries(s))t[name]=(t[name]??0)+v
    }
    const data={...r,total,future}
    if(mode==='verify'||existsSync(file))assert.equal(digest(get(out,k)),digest(data))
    else writeFileSync(file,JSON.stringify(data)+'\n',{flag:'wx'})
    previous=r.input
    console.log(JSON.stringify({i,revision,total,future}))
  }
}
if(import.meta.main)await run(Number(process.argv[2]??210),process.argv[3]?.replace(/^--/,'')??'run')
