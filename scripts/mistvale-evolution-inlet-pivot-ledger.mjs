// A training-only view of the append-only trials. Rebase each supplement
// on the newest verified search catalogue, keeping old snapshots readable.
import assert from 'node:assert/strict'
import {readdirSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {grid,home,save,get,alive,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as parent,read as before} from './mistvale-evolution-inlet-prospect-index.mjs'
import {combine} from './mistvale-evolution-inlet-contact-index.mjs'
import {summarize} from './mistvale-evolution-inlet-coverage.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
import {indexSeat} from './mistvale-evolution-inlet-frontier.mjs'
import {root as forks,snapshot} from './mistvale-evolution-inlet-pivot-forks.mjs'
import {root as pairs} from './mistvale-evolution-inlet-pivot-pairs.mjs'
import {root as replica} from './mistvale-evolution-inlet-prospect-replica.mjs'

const revision=version([...sources('mistvale-evolution-inlet-pivot-ledger.mjs')])
export const root=join(home,'..','inlet-pivot-ledger',revision)
const streams={forks,pairs,replica}
const file={forks:'visit-',pairs:'closed-',replica:'map-'}
const id=t=>t.i+'/'+t.seat
const valid=x=>assert.match(x,/^[a-f0-9]{64}$/)
function now(){
  const latest=readdirSync(parent).filter(f=>/^checkpoint-.*\.json$/.test(f))
    .map(f=>get(parent,f.slice(0,-5))).sort((a,b)=>b.stats.attempts-a.stats.attempts)[0]
  const counts={}
  for(const [k,d] of Object.entries(streams)){
    let n=0
    const keys=new Set(readdirSync(d))
    while(keys.has(file[k]+(n+1)+'.json'))n++
    counts[k]=n
  }
  return {source:latest.key,counts}
}
export function merge(records,changes){
  const bySeat=new Map(records.map(r=>[id(r),r]))
  for(const {i,seat,more} of changes){
    const k=id({i,seat}),old=bySeat.get(k)
    for(const t of more)assert.equal(t.y.win,t.y.winner===seat)
    if(old){
      assert.ok(more.every(t=>t.stream==='pivot-forks'))
      bySeat.set(k,combine(old,more))
    }else{
      assert.ok(more.length&&more.every(t=>t.stream!=='pivot-forks'))
      const base=more.find(a=>a.label==='base').y,r=indexSeat(more)
      bySeat.set(k,{i,seat,...r,original:base.win,rescued:!base.win&&!!r.frontier.length,
        improved:base.win&&r.traces.some(y=>improves(base,y))})
    }
  }
  return [...bySeat.values()]
}
function record(dir,key,map,seat,stream,page,label,y,link){
  const {one,link:proof}=verified(dir,key,map,stream!=='pivot-forks'&&label==='base'?null:seat,label)
  assert.deepEqual([terminal(one.data,seat),one.data.repairs,proof],[y,[],link])
  return {stream,page,label,y,link}
}
function extract(k,n,chain){
  const d=streams[k],page=file[k]+n,p=get(d,page),changes=[]
  function spec(dir,key){
    const t=get(dir,'plan')
    assert.deepEqual([t.split,digest(t),t.chain],['search',key,chain])
    return t
  }
  if(k==='forks'){
    const dir=join(d,'job-'+n),meta=spec(dir,p.key)
    assert.deepEqual([meta.job,p.chain,p.marks.map(m=>m.label)],[p.job,chain,meta.order.map(o=>o.arm)])
    const {i,seat}=p.job,index=Math.floor(i/36),stamp=get(grid,'batch-'+index)
    const set=get(join(grid,''+index,stamp.grid),'plan')
    assert.deepEqual([set.config.split,digest(set)],['search',stamp.grid])
    const map=set.maps.find(t=>t.i===i)
    const more=p.marks.map(t=>record(dir,p.key,map,seat,'pivot-forks',page,t.label,t.y,t.link))
    if(more.length)changes.push({i,seat,more})
  }else{
    function add(dir,map,key,rows,stream){
      assert.ok(map.config.seed>0&&map.config.seed<0x80000000)
      assert.deepEqual(rows.map(t=>t.seat),map.seats)
      for(const {seat,results,links} of rows){
        const more=Object.entries(results).map(([a,y])=>record(dir,key,map,seat,stream,page,a,y,links[a]))
        changes.push({i:map.i,seat,more})
      }
    }
    if(k==='replica'){
      const dir=join(d,''+p.i),{map}=spec(dir,p.key),rows=get(dir,'rows')
      assert.deepEqual([map.i,p.j,p.chain,digest(rows)],[p.i,n-1,chain,p.hash])
      add(dir,map,p.key,rows,'prospect-replica')
    }else{
      const dir=join(d,'pair-'+n),t=spec(dir,p.key)
      assert.equal(t.pair.length,2)
      t.pair.forEach((i,j)=>{
        const folder=join(dir,''+i),spec=get(folder,'plan'),closed=get(folder,'closed')
        assert.deepEqual([digest(spec),spec.parent,spec.split,spec.map.i,digest(closed)],
          [closed.key,p.key,'search',i,p.pages[j]])
        add(folder,spec.map,closed.key,closed.rows,'pivot-pairs')
      })
    }
  }
  return {chain:digest(p),changes}
}
function collect(counts,cache){
  const seals={},data=[]
  for(const [k,d] of Object.entries(streams)){
    const plan=get(d,'plan'),n=counts[k]
    assert.ok(Number.isSafeInteger(n)&&n>=0)
    assert.equal(plan.split,'search')
    if(k==='forks')assert.equal(plan.snapshot,snapshot)
    const a=cache[k]??={chain:digest(plan),closed:0,changes:[]}
    assert.ok(a.closed<=n)
    while(a.closed<n){
      const t=extract(k,a.closed+1,a.chain)
      a.changes.push(...t.changes)
      a.chain=t.chain
      a.closed++
    }
    data.push(...a.changes)
    seals[k]=a.chain
  }
  return {data,seals}
}
export function read(key){
  valid(key)
  const dir=join(root,key),plan=get(dir,'plan'),summary=get(dir,'summary')
  const {data,seals}=collect(plan.counts,{})
  assert.deepEqual([digest(plan),plan.revision,plan.split,seals,digest(data)],
    [key,revision,'search',plan.seals,plan.changes])
  const records=merge(before(plan.source),data)
  const pending=records.filter(t=>!t.frontier.length).map(t=>[t.i,t.seat])
  assert.deepEqual(pending,get(dir,'pending'))
  assert.deepEqual(summary,{key,records:digest(records),pending:digest(pending),stats:summarize(records)})
  return records
}
export function build({source,counts}=now(),cache={}){
  const {data,seals}=collect(counts,cache)
  const plan={revision,source,counts,seals,split:'search',usage:'offline-only',changes:digest(data)}
  const key=digest(plan),dir=join(root,key)
  const records=merge(before(source),data)
  const pending=records.filter(t=>!t.frontier.length).map(t=>[t.i,t.seat])
  const summary={key,records:digest(records),pending:digest(pending),stats:summarize(records)}
  save(dir,'plan',plan)
  save(dir,'pending',pending)
  save(dir,'summary',summary)
  return {...summary,source,counts}
}
async function follow(){
  const release=lock(root),cache={}
  try{
    let last=''
    console.log(root)
    for(;;){
      const state=now(),{forks:f,pairs:p,replica:r}=state.counts
      const done=!Object.values(streams).some(d=>alive(d))
      const marker=[state.source,Math.floor(f/24),p,Math.floor(r/4),r===95,done].join('/')
      if(marker!==last){
        const summary=build(state,cache)
        save(root,'checkpoint-'+summary.key,summary)
        console.log(JSON.stringify(summary))
        last=marker
      }
      if(done)return
      await wait(30000)
    }
  }finally{release()}
}
if(import.meta.main){
  const key=process.argv[2]
  if(key==='--follow')await follow()
  else if(key)console.log(JSON.stringify(summarize(read(key))))
  else console.log(JSON.stringify(build()))
}
