// Only sealed SEARCH maps 0..47. Rebuild same-parent single-intervention
// labels, including primary attacks which Ladder had kept to itself.
// No rollout, no write to a source archive, no access to later maps.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {digest,get,home,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {read,initial} from './mistvale-evolution-inlet-ladder-source.mjs'
import {root as ladder} from './mistvale-evolution-inlet-ladder-loop.mjs'
import {firstAt} from './mistvale-evolution-inlet-ladder-play.mjs'
import {root as lab} from './mistvale-evolution-inlet-splice-lab.mjs'
import {root as teacher} from './mistvale-evolution-inlet-splice-teach.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {action} from './mistvale-evolution-inlet-watchtower-policy.mjs'
import {verifyPrefix} from './mistvale-evolution-inlet-watchtower-trial.mjs'
import {sample,fit,choose} from './mistvale-evolution-inlet-splice-learn.mjs'

const revision=version([...sources('mistvale-evolution-inlet-chance-merge.mjs')].sort())
export const root=join(home,'chance-merge',revision)
const eq=assert.deepEqual
const checkpoint='a6313a1c0849709f37060f79edb5d6d51650ced6a91deb2868ee21d60a697f7a'
const keyOf=({i,seat})=>i+'/'+seat
const id=t=>t.offset+'/'+t.k
const total=rows=>rows.reduce((n,t)=>n+t.samples.length,0)
const labels=data=>data.map(({r,samples})=>({i:r.i,seat:r.seat,samples}))

// Identity includes the parent trajectory, the seat, the exact offset
// and the (already canonicalized) menu choice. Keep all source links.
function add(item,move,y,source,q){
  const {r,ref,c,samples,log}=item
  const event=r.events.find(e=>e.offset===move.offset)
  const a=action(event,move.k)
  verifyPrefix(ref.one.data,q.one.data,r.seat,event,a)
  eq([q.receipt.repairs,terminal(q.one.data,r.seat)],[0,y])
  eq(q.one.orders[r.seat].map(o=>[o.stage,o.why,o.offset,o.action]),
    [['command/watchtower',move.k,event.offset,a]])
  const row=sample(c,r,move,y),dup=samples.find(t=>id(t)===id(row))
  if(dup){
    eq(dup,row)
    eq(log.find(t=>id(t)===id(row)).y,y)
  }else samples.push(row)
  log.push({offset:row.offset,k:row.k,source,link:q.link,y,duplicate:!!dup})
  return !dup
}
function seat(item){
  const {c,r,samples}=item
  return {c,r,samples:samples.slice()}
}
export function ingest(){
  const plan=get(ladder,'plan'),exp=get(lab,'plan')
  eq([plan.split,plan.source,exp.split,exp.size],['search',initial(),'search',6])
  const seen=new Set(),items=[],seats=new Map(),origins=[]
  let cursor=initial(),chain=digest(plan)
  for(let j=0;j<48;j++){
    const s=read(j,cursor),{m}=s
    assert.ok(!seen.has(m.terrain));seen.add(m.terrain)
    const dir=join(ladder,'map-'+j),seal=get(ladder,'closed-'+j),ticket=get(dir,'ticket'),rows=get(dir,'rows')
    eq([seal.j,seal.source,seal.chain,seal.ticket,seal.rows,ticket.chain,ticket.source,ticket.m],
      [j,s.source,chain,digest(ticket),digest(rows),chain,s.source,m])
    eq(rows.map(r=>r.seat),m.seats)
    for(const r of s.rows){
      const e=rows[r.seat],key=keyOf(r)
      eq([e.i,e.b,e.terrain,e.first],[r.i,r.b,r.terrain,firstAt(ticket.model,m.config,r.events)])
      assert.ok(!seats.has(key))
      const t={c:{...m.config,seed:0},m,r,ref:s.ref,samples:[],log:[],j}
      for(const {t:trial,q} of s.traces[r.seat]){
        assert.ok(add(t,trial,trial.y,'teacher',q))
      }
      if(e.first){
        const {ordinal,k}=e.first,offset=r.events[ordinal].offset
        const match=s.traces[r.seat].find(x=>x.t.ordinal===ordinal&&x.t.k===k)
        eq(!!match,e.reused)
        const q=match?.q??verified(dir,seal.ticket,m,r.seat,'primary')
        eq(q.link,e.priorLink)
        t.extra={offset,k,y:e.previous,q}
      }else eq([e.previous,e.priorLink],[r.b,r.baseline])
      items.push(t);seats.set(key,t)
    }
    cursor=s.source;chain=digest(seal)
  }
  eq([seen.size,items.length],[48,144])
  const primaryCount=total(items),base=fit(items),legacy=join(teacher,checkpoint),oldReceipt=get(legacy,'receipt')
  eq([digest(oldReceipt),oldReceipt.source,oldReceipt.lab,oldReceipt.count,oldReceipt.prior,oldReceipt.extra.length],
    [checkpoint,cursor,digest(exp),primaryCount,digest(base),2])
  let prior=digest(exp),completed=0
  for(const j of [0,6]){
    const dir=join(lab,'block-'+j),seal=get(lab,'closed-'+(j+5)),ticket=get(dir,'ticket'),rows=get(dir,'rows')
    eq([seal.first,seal.chain,seal.ticket,seal.rows,ticket.chain,ticket.first,rows.length],
      [j,prior,digest(ticket),digest(rows),prior,j,ticket.jobs.length])
    for(const [idx,row] of rows.entries()){
      const [i,job]=ticket.jobs[idx],item=seats.get(keyOf(row))
      assert.ok(item&&item.j>=j&&item.j<j+6)
      const f=join(dir,i+'-'+job.seat),meta=get(f,'ticket')
      eq([row.i,row.seat,row.b,row.mode,meta.job,meta.m,meta.chain,row.key,get(f,'row')],
        [i,job.seat,job.b,job.mode,job,item.m,seal.ticket,digest(meta),row])
      if(!job.plan.length){
        eq([job.b,job.link],[item.r.b,item.ref.link])
        for(const t of row.attempts){
          if(!t.y)continue
          const q=verified(f,row.key,item.m,row.seat,t.arm)
          eq(q.link,t.link)
          assert.ok(add(item,t.pick.edit,t.y,'lab',q))
        }
      }
      if(++completed===2){
        eq([digest(labels(items)),digest(fit(items))],[oldReceipt.labels,oldReceipt.model])
        eq(digest(get(legacy,'student')),oldReceipt.model)
      }
    }
    prior=digest(seal);origins.push(prior)
  }
  const oldData=items.map(seat),single=total(oldData)-primaryCount
  for(const item of items){
    const x=item.extra
    if(x)add(item,x,x.y,'ladder',x.q)
  }
  const data=items.map(seat)
  const provenance=items.map(({r,log})=>({i:r.i,seat:r.seat,baseline:r.baseline,log}))
  return {data,oldData,provenance,source:{checkpoint,selfplay:cursor,ladder:chain,lab:origins,
    maps:seen.size,seats:items.length,teacher:primaryCount,completedLabSeats:completed,single,extra:total(data)-total(oldData)}}
}

// For the matched-size control, replace the last existing observation in
// that seat's original order. The choice never depends on its outcome.
function matched(item,old){
  if(item.samples.length===old.samples.length)return old
  assert.ok(old.samples.length>0&&item.samples.length===old.samples.length+1)
  return {...old,samples:old.samples.slice(0,-1).concat(item.samples.at(-1))}
}
function decisions(data,models){
  return data.map(({c,r,samples})=>{
    const out={i:r.i,seat:r.seat,knownRescue:samples.some(t=>t.delta===1)}
    for(const [name,model] of Object.entries(models)){
      const p=choose(model,c,r.events)
      const match=p&&samples.find(t=>id(t)===id(p))
      out[name]={choice:p,status:!p?'unchanged':!match?'unknown':match.delta>0?'saved':match.delta<0?'lost':'same'}
    }
    return out
  })
}
function report(rows){
  const out={seats:rows.length,knownRescue:rows.filter(t=>t.knownRescue).length}
  for(const k of ['legacy','old','matched','model']){
    if(!rows[0][k])continue
    const v=out[k]={saved:0,lost:0,same:0,unknown:0,unchanged:0,differsFromOld:0}
    for(const t of rows){
      v[t[k].status]++
      v.differsFromOld+=+(JSON.stringify(t[k].choice)!==JSON.stringify(t.old.choice))
    }
  }
  return out
}
export function build(verify=false){
  const {source,data,oldData,provenance}=ingest()
  const balanced=data.map((r,j)=>matched(r,oldData[j]))
  eq(total(balanced),total(oldData))
  const legacy=get(join(teacher,checkpoint),'student')
  const models={legacy,old:fit(oldData),matched:fit(balanced),model:fit(data)}
  const inSample=decisions(data,models),past=[]
  // Whole maps only. Historical ordering diagnostic, not a new match.
  // Fit all three variants from preceding maps only. The archived
  // 48-map model is never used to label this historical prefix check.
  for(let first=12;first<48;first+=6){
    const positions=[...new Set(data.map(t=>t.r.i))]
    const before=new Set(positions.slice(0,first)),block=new Set(positions.slice(first,first+6))
    const train=xs=>fit(xs.filter(t=>before.has(t.r.i)))
    const old=train(oldData)
    const rows=decisions(data.filter(t=>block.has(t.r.i)),{old,matched:train(balanced),model:train(data)})
    past.push(...rows)
  }
  const newLabels=provenance.flatMap(({i,seat,log})=>log.filter(t=>t.source==='ladder'&&!t.duplicate)
    .map(t=>({i,seat,offset:t.offset,k:t.k})))
  const additions=data.flatMap((t,j)=>t.samples.slice(oldData[j].samples.length))
  const saved=additions.filter(t=>t.delta>0).length,lost=additions.filter(t=>t.delta<0).length
  const newSeats=data.filter((t,j)=>!oldData[j].samples.some(x=>x.delta>0)&&t.samples.some(x=>x.delta>0)).length
  const retrospective=report(past)
  const outputs={data,provenance,oldData,...models,inSample,past}
  const files=Object.fromEntries(Object.entries(outputs).map(([k,x])=>[k,digest(x)]))
  const receipt={revision,source,files,split:'search',promotion:false,protocol:'0..47. Single edit only. Compare on identical observed labels. Unknown choices stay unknown.',
    samples:{old:total(oldData),matched:total(balanced),model:total(data)},
    added:{saved,lost,newSeats,newLabels},training:report(inSample),retrospective}
  for(const [k,x] of Object.entries(outputs))save(root,k,x,verify)
  save(root,'receipt',receipt,verify)
  return load()
}
export function load(){
  const receipt=get(root,'receipt')
  eq([receipt.revision,receipt.split,receipt.source.checkpoint,receipt.source.maps],[revision,'search',checkpoint,48])
  const read=k=>{
    const t=get(root,k)
    eq(receipt.files[k],digest(t))
    return t
  }
  return {key:digest(receipt),dir:root,receipt,old:read('old'),model:read('model'),
    matched:read('matched'),legacy:read('legacy'),data:read('data')}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const mode=process.argv[2]
  assert.ok(['--run','--verify'].includes(mode))
  const {key,dir,receipt}=build(mode==='--verify')
  console.log(JSON.stringify({key,dir,...receipt}))
}
