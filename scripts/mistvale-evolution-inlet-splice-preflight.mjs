// Only recover the five SEARCH splice workers. The worker CLI takes a
// number of maps, never an absolute map index or number of block files.
import assert from 'node:assert/strict'
import {join,dirname,basename} from 'node:path'
import {readdirSync,readFileSync,existsSync,lstatSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {constants,setPriority} from 'node:os'
import {home,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'

const eq=assert.deepEqual
const keys=/^[0-9a-f]{64}$/
const trained='41c9ca5278cba93132d96e7b2615da59383c2067b03343768c193bb608533344'
const schedules=new Map([
  ['splice-budget',[0,1,36000]],['splice-cut',[0,1,36000]],['splice-lab',[0,6,36000]],
  ['splice-forward',[48,1,35952]],['splice-timing-series',[72,1,36]]
])
export function validate(lane,key,n,planHash){
  assert.ok(schedules.has(lane),'Unsupported SEARCH worker')
  assert.match(key,keys)
  assert.match(planHash,keys)
  const [begin,step,limit]=schedules.get(lane)
  assert.ok(Number.isSafeInteger(n)&&n>=0&&n<limit&&n%step===0)
  assert.ok(n>0||lane==='splice-timing-series','No sealed prefix')
  return {begin,step,limit}
}
export function prefix(lane,key,n,hash,p,files){
  const {begin,step,limit}=validate(lane,key,n,hash)
  eq([p.split,p.revision,p.begin??0,p.size??1,p.limit],['search',key,begin,step,limit])
  if(lane==='splice-lab')eq(p.size,step)
  if(lane==='splice-forward')eq(p.unseen,54)
  if(lane==='splice-timing-series')eq(p.trained,trained)
  const names=new Set(files.filter(f=>/^(closed|checked)-.*\.json$/i.test(f)))
  eq(names.size,n/step)
  for(let j=begin;j<begin+n;j+=step)assert.ok(names.has('closed-'+(j+step-1)+'.json'),'Missing commit')
  if(!n)eq(files,['plan.json'],'Empty series must have no partial game')
  assert.ok(!files.includes('summary.json'),'Run marked complete')
  return {begin,step,limit}
}
export function validateSources(lane,p,teacher,climb,budget,lab,forward){
  eq([teacher.split,teacher.limit],['search',36000])
  eq([climb.split,climb.source,climb.limit],['search',digest(teacher),teacher.limit])
  if(lane==='splice-budget'){eq(p.source,digest(climb));return}
  eq([budget.split,budget.source,budget.limit,budget.pilot],['search',digest(climb),teacher.limit,50])
  if(lane==='splice-cut'||lane==='splice-lab'){eq(p.source,digest(budget));return}
  eq([lab.split,lab.source,lab.size],['search',digest(budget),6])
  if(lane==='splice-forward'){assert.match(p.checkpoint,keys);return}
  eq([forward.split,forward.begin,forward.limit],['search',48,35952])
}
function loadPlan(root){
  const p=get(root,'plan')
  eq([p.revision,p.split],[basename(root),'search'])
  return p
}
function inspect(root,lane,key,n,planHash){
  for(const dir of [root,dirname(root),home,join(home,'splice-watch')]){
    assert.ok(!lstatSync(dir).isSymbolicLink())
    for(const flag of ['STOP','pause'])assert.ok(!existsSync(join(dir,flag)),'Stop requested')
  }
  assert.ok(!existsSync(join(root,'trainer.pid')),'Writer lock present')
  const bytes=readFileSync(join(root,'plan.json'))
  eq(createHash('sha256').update(bytes).digest('hex'),planHash)
  const p=JSON.parse(bytes)
  const {begin,step}=prefix(lane,key,n,planHash,p,readdirSync(root))
  let chain=digest(p)
  for(let j=begin;j<begin+n;j+=step){
    const s=get(root,'closed-'+(j+step-1))
    eq([s.chain,step===6?s.first:s.j],[chain,j])
    chain=digest(s)
  }
  return {p,chain}
}

// A lab block can contain completed seats before the six-map commit.
// The normal resume path reuses those seat rows. Check their provenance,
// queue, full games and interrupted suffixes before it may reuse them.
async function pendingBlock(root,n,chain,budget){
  const block=join(root,'block-'+n)
  if(!existsSync(block))return
  const ticket=get(block,'ticket')
  eq([ticket.first,ticket.chain],[n,chain])
  eq(ticket.proofs,Array.from({length:6},(_,j)=>digest(get(budget,'closed-'+(n+j)))))
  const {verified}=await import('./mistvale-evolution-cairn-arena.mjs')
  const {terminal}=await import('./mistvale-evolution-fork-play.mjs')
  const {result,cap}=await import('./mistvale-evolution-inlet-splice-plan.mjs')
  let gap=false
  for(const [i,job] of ticket.jobs){
    assert.ok(Number.isSafeInteger(i)&&Number.isSafeInteger(job.seat))
    const dir=join(block,i+'-'+job.seat)
    if(!existsSync(join(dir,'row.json'))){gap=true;continue}
    assert.ok(!gap,'Unordered saved seats')
    const q=get(dir,'ticket'),r=get(dir,'row'),queue=get(dir,'queue')
    eq([q.m.i,q.job,q.model,q.chain,q.limit],[i,job,digest(ticket.model),digest(ticket),cap(ticket.model,job.b)])
    assert.ok(q.m.config.seed>0&&q.m.config.seed<0x80000000)
    eq([r.key,r.i,r.seat,r.b,r.menu,r.options,r.end,r.limit],
      [digest(q),i,job.seat,job.b,digest(queue),queue.length,result(job,r.attempts),q.limit])
    let cost=job.b.actions
    for(const [j,t] of r.attempts.entries()){
      eq([t.arm,t.pick],['new-'+j,queue[j]])
      assert.ok(Number.isSafeInteger(t.cost)&&t.cost>0)
      cost+=t.cost
      if(t.y){
        const x=verified(dir,r.key,q.m,job.seat,t.arm)
        eq([x.link,x.receipt.repairs,terminal(x.one.data,job.seat),t.cost+t.pick.edit.offset],
          [t.link,0,t.y,t.y.actions])
      }else{
        const x=get(dir,'partial-'+j)
        eq([digest(x),x.request,x.p.reason,x.p.state,x.p.cost,x.p.partial.length],
          [t.link,digest([r.key,i,q.m.terrain,job.seat,t.arm]),t.reason,t.state,t.cost,t.cost])
      }
    }
    eq(r.cost,cost)
    assert.ok(cost<=q.limit)
  }
}
async function upstream(lane,p,n,root,chain){
  const self=await import('./mistvale-evolution-inlet-selfplay-loop.mjs')
  const climb=await import('./mistvale-evolution-inlet-ladder-climb.mjs')
  const budget=await import('./mistvale-evolution-inlet-splice-budget.mjs')
  const teacher=loadPlan(self.root)
  eq(teacher,self.header())
  const lab=['splice-forward','splice-timing-series'].includes(lane)?
    await import('./mistvale-evolution-inlet-splice-lab.mjs'):null
  const forward=lane==='splice-timing-series'?await import('./mistvale-evolution-inlet-splice-forward.mjs'):null
  const origin=forward&&loadPlan(forward.root)
  validateSources(lane,p,teacher,loadPlan(climb.root),loadPlan(budget.root),lab&&loadPlan(lab.root),origin)
  if(lane==='splice-lab')await pendingBlock(root,n,chain,budget.root)
  if(!forward)return
  // An empty timing series may be waiting for forward map 72. The regular
  // verifier requires a positive count, so first check its frozen inputs.
  const timing=await import('./mistvale-evolution-inlet-splice-timing.mjs')
  const dir=join(timing.root,p.trained),r=get(dir,'receipt')
  eq([digest(r),r.split,r.base,r.model,r.original,r.source],
    [trained,'search',digest(get(dir,'base')),digest(get(dir,'model')),origin.checkpoint,
      digest(get(self.root,'closed-50'))])
  eq(r.links,[48,49,50].map(j=>digest(get(forward.root,'closed-'+j))))
  let prev=digest(origin)
  for(let j=48;j<Math.max(51,72+n);j++){
    if(!n&&j>=51&&!existsSync(join(forward.root,'closed-'+j+'.json')))break
    const s=get(forward.root,'closed-'+j),f=join(forward.root,'map-'+j)
    eq([s.j,s.chain,s.ticket,s.rows,s.source],
      [j,prev,digest(get(f,'ticket')),digest(get(f,'rows')),digest(get(self.root,'closed-'+j))])
    prev=digest(s)
  }
}
export async function preflight(lane,key,n,planHash){
  validate(lane,key,n,planHash)
  const {root,run}=await import('./mistvale-evolution-inlet-'+lane+'.mjs')
  eq(root,join(home,lane,key),'Version changed')
  const first=inspect(root,lane,key,n,planHash)
  await upstream(lane,first.p,n,root,first.chain)
  if(n)await run('verify',n)
  eq(inspect(root,lane,key,n,planHash),first)
  console.log(['verified',lane,key,n,planHash].join(' '))
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const [lane,key,count,hash]=process.argv.slice(2)
  await preflight(lane,key,Number(count),hash)
}
