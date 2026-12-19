// Read only. Rebuild decisions in issue order, before looking at that
// map's candidate outcomes. This checks archived traces, not game rules.
// For a native audit, also run scout-feed --verify N, scout-fit --replay N
// and scout-audit --replay. The first 72 maps are replayed by scout-audit.
import assert from 'node:assert/strict'
import {join,basename} from 'node:path'
import {constants,setPriority} from 'node:os'
import {digest,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {names,vote} from './mistvale-evolution-inlet-scout-live.mjs'
import {prepare,planFor,result,summary} from './mistvale-evolution-inlet-scout-learn.mjs'
import {defense,offense} from './mistvale-evolution-inlet-refuge-all-live.mjs'
import {options} from './mistvale-evolution-inlet-refuge-vanguard.mjs'
import * as retry from './mistvale-evolution-inlet-refuge-retry-learn.mjs'

const eq=assert.deepEqual
const same=(a,b,label)=>assert.equal(digest(a),digest(b),label)
const dir=(lane,j)=>join(lane.root,'map-'+j)
const closed=(lane,k)=>get(lane.root,'closed-'+k)
const sealed=(d,file,hash)=>{
  const x=get(d,file)
  assert.equal(digest(x),hash,'Wrong digest for '+join(d,file))
  return x
}
export function prefix(worker,count,read=get){
  assert.ok(Number.isSafeInteger(count)&&count>0)
  const {root}=worker,plan=read(root,'plan')
  eq([plan.split,plan.revision],['search',basename(root)])
  let chain=digest(plan)
  const records=[]
  for(let i=0;i<count;i++){
    const s=read(root,'closed-'+i)
    eq(s.chain,chain,basename(root)+' broken chain at '+i)
    chain=digest(s)
    records.push(s)
  }
  return {plan,records,root,chain}
}
// The baseline result is allowed for offline search ordering only. Its
// rows must be sealed and describe the same original game for every seat.
export function checkOrigin(m,src,rows,link,terminalFor){
  eq(digest(rows),src.rows,'Original rows are not the ones committed')
  eq(m.seats,Array.from({length:m.players},(_,i)=>i))
  eq(rows.map(r=>[r.seat,r.i,r.terrain,r.baseline,r.b]),
    m.seats.map(seat=>[seat,m.i,m.terrain,link,terminalFor(seat)]))
}
export function decisionsFor(history,m,views,rows){
  eq(views.length,m.players)
  for(const view of views){
    eq(Object.keys(view).sort(),['late','opening','v'])
    for(const [round,s] of [[4,view.opening],[5,view.late]])if(s!==null){
      eq(s.round,round)
      eq(Object.keys(s.quotes),s.visible?(round===4?['v0','v1','v2']:['v3','v4','v5']):[])
    }
  }
  const past=history.slice(-768),model=prepare(past,m.players)
  const choices=views.map((view,seat)=>planFor(model,m.players,view,rows[seat].b.win))
  const modelRetry=retry.learn(past)
  const jobs=views.map(({v},seat)=>{
    const {b}=rows[seat]
    return {seat,b,v,live:retry.select(modelRetry,v),order:retry.queue(modelRetry,v,b)}
  })
  return {model,choices,modelRetry,jobs}
}
export function checkObservations(m,seat,view,policy,choice,one){
  const {opening,late,v}=view,expected=[]
  let selected='wait'
  for(const [round,s] of [[4,opening],[5,late]]){
    if(selected!=='wait'||!s)continue
    eq(s.round,round)
    const offset=one.data.trace.findIndex(([k,r])=>k===seat&&r===round)
    assert.ok(offset>=0,'Missing acting turn')
    const k=vote(policy,m.players,v,s,round)
    expected.push({offset,value:{round,k,s,v}})
    selected=k
  }
  eq(choice.first,opening?expected[0].value.k:'wait')
  eq(choice.selected,selected==='wait'?'base':selected)
  same(one.observations,expected,'Wrong live observation, acting offset or conditional decision')
}
function gameRecord(verified,d,key,m,seat,arm){
  const q=verified(d,key,m,seat,arm),{one,receipt}=q
  eq([one.data.repairs,receipt.repairs,receipt.hash],[[],0,one.data.hash])
  eq(one.calls,m.seats.map(()=>null))
  eq(one.orders.length,m.players)
  for(const i of m.seats)if(i!==seat)eq(one.orders[i],[])
  return q
}
export function checkArm(q,seat,arm,base,terminal){
  assert.ok(names.includes(arm))
  const {one:{data,orders,observations}}=q,events=orders[seat]
  eq([data.combat,observations],[base.combat,[]])
  if(!events.length)same(data,base,'Changed game with no military commands')
  else same(data.trace.slice(0,events[0].offset),base.trace.slice(0,events[0].offset),'Changed prefix')
  let previous=-1
  for(const e of events){
    assert.ok(Number.isSafeInteger(e.offset)&&e.offset>previous)
    previous=e.offset
    eq(data.trace[e.offset],[seat,e.round,e.action])
    if(defense.includes(arm)){
      eq(e.why,arm)
      assert.ok(e.round>=5&&e.round<=10)
    }else if(offense.includes(arm)){
      eq(e.style,arm)
      assert.ok(e.round>=4&&e.round<=6)
    }else{
      const index=retry.extra.indexOf(arm),start=options[index].start
      eq(e.index,index)
      assert.ok(e.round===start||e.round===start+1)
    }
  }
  const y=terminal(data,seat),count=events.length,link=q.link
  return retry.extra.includes(arm)?{link,y,count,shots:events.filter(e=>e.why==='strike')}:
    {y,link,count,first:events[0]??null}
}
function batch(lane,j,key,check,m){
  const d=dir(lane,j),ticket=sealed(d,'ticket',key),rows=sealed(d,'rows',check)
  eq([ticket.j,ticket.m,rows.map(r=>r.seat)],[j,m,m.seats])
  for(const r of rows)eq(get(d,'seat-'+r.seat),r)
  return {d,ticket,key,rows}
}
function verifyCandidates({verified,terminal},m,seat,base,groups,record){
  let chosen=[]
  for(const [arms,page] of groups){
    for(const arm of arms){
      const q=gameRecord(verified,page.d,page.key,m,seat,arm)
      const value=checkArm(q,seat,arm,base,terminal)
      eq(page.rows[seat].arms[arm],value)
      eq(record.arms[arm],value)
      if(record.selected===arm)chosen=q.one.orders[seat]
    }
  }
  return chosen
}
export async function integrity(n=72){
  assert.ok(Number.isSafeInteger(n)&&n>=72&&n<=360,'Expected a sealed SEARCH prefix of 72..360 maps')
  const load=name=>import('./mistvale-evolution-inlet-'+name+'.mjs')
  const {verified}=await import('./mistvale-evolution-cairn-arena.mjs')
  const {terminal}=await import('./mistvale-evolution-fork-play.mjs')
  const fit=prefix(await load('scout-fit'),n),audit=prefix(await load('scout-audit'),72)
  const self=await load('selfplay-loop'),origin=prefix(self,n),feed=prefix(await load('scout-feed'),n)
  const guard=prefix(await load('refuge-run'),n),combined=prefix(await load('refuge-all'),n)
  const trials=await load('refuge-retry'),labels=prefix(trials,n)
  const order=trials.series(360),source=digest(origin.plan)
  eq(origin.plan,self.header())
  eq([guard.plan.source,combined.plan.source,feed.plan.source],[source,source,source])
  eq([labels.plan.source,labels.plan.order,labels.plan.options],[digest(combined.plan),order,options])
  eq([fit.plan.observed,fit.plan.trials,fit.plan.pilot,fit.plan.forward,fit.plan.limit],
    [digest(feed.plan),digest(labels.plan),72,84,360])
  eq([audit.plan.trainer,audit.plan.pilot],[digest(fit.plan),digest(fit.records[71])])
  const history=[],pilot=[],overlap=[],forward=[],seen=new Set()
  const stats={maps:0,seats:0,won:0,base:0,saved:0,lost:0,actions:0,repairs:0}
  let observations=0
  for(const [k,j] of order.slice(0,n).entries()){
    try{
      const src=origin.records[j],frame=feed.records[j],def=guard.records[j],all=combined.records[j]
      const label=labels.records[k],commit=fit.records[k],auditSeal=audit.records[k]
      const d=dir(origin,j),header=sealed(d,'ticket',src.ticket),{m}=header
      eq([src.j,header.j,header.chain,frame.j,frame.source,frame.terrain],[j,j,src.chain,j,digest(src),m.terrain])
      assert.ok(m.config.seed>0&&m.config.seed<0x80000000&&!seen.has(m.terrain))
      seen.add(m.terrain)
      eq([def.j,def.source,all.j,all.source],[j,digest(src),j,digest(src)])
      eq([label.k,label.j,label.source,commit.k,commit.j,commit.stamp],[k,j,digest(all),k,j,digest(label)])
      const ref=gameRecord(verified,d,src.ticket,m,null,'base')
      eq(ref.one.observations,[])
      const base=ref.one.data,rows=get(d,'rows')
      checkOrigin(m,src,rows,ref.link,seat=>terminal(base,seat))
      const eligible=m.config.victory==='leaders'&&!m.config.townLimits?.actions
      const records=[],traces=[]
      if(!eligible){
        eq(frame.views,[])
        eq([def.link,all.link,label.key,commit.key],[null,null,null,null])
        for(const s of [def,all,label,commit])eq(s.rows,digest([]))
      }else{
        const {views}=frame
        const {model,choices,modelRetry,jobs}=decisionsFor(history,m,views,rows)
        const ticket={j,k,m,chain:commit.chain,seen:history.length,input:digest(frame),model,choices}
        eq(digest(ticket),commit.key,'Scout model, public inputs or queue changed')
        eq(sealed(dir(fit,j),'ticket',commit.key).choices,choices)
        const a=batch(guard,j,def.link,def.rows,m),b=batch(combined,j,all.link,all.rows,m)
        const c=batch(labels,j,label.key,label.rows,m)
        eq([a.ticket.chain,a.ticket.base,b.ticket.chain,b.ticket.base,b.ticket.defense],
          [def.chain,digest(src),all.chain,digest(src),digest(def)])
        same(c.ticket,{k,j,m,model:modelRetry,chain:label.chain,jobs,upstream:digest(all)},'Retry model or queue changed')
        const fitted=sealed(dir(fit,j),'rows',commit.rows)
        if(k<72)stats.maps++
        for(const seat of m.seats){
          const r=c.rows[seat],job=jobs[seat],choice=choices[seat]
          eq(r,{i:m.i,n:m.players,...job,arms:r.arms})
          eq(Object.keys(r.arms).sort(),[...names].sort())
          eq([a.rows[seat].b,b.rows[seat].b,b.rows[seat].v],[job.b,job.b,job.v])
          for(const arm of defense)eq(a.rows[seat].arms[arm],b.rows[seat].arms[arm])
          const record={...r,...views[seat],...choice}
          eq(fitted[seat],record)
          const commands=verifyCandidates({verified,terminal},m,seat,base,
            [[defense,a],[offense,b],[retry.extra,c]],record)
          const probe=k<72?[dir(audit,j),digest([auditSeal.chain,commit.key]),'audit']:[dir(fit,j),commit.key,'scout']
          const q=gameRecord(verified,probe[0],probe[1],m,seat,probe[2])
          checkObservations(m,seat,views[seat],model.policy,choice,q.one)
          observations+=q.one.observations.length
          const y=terminal(q.one.data,seat)
          eq([q.one.data.combat,y,q.one.orders[seat]],[base.combat,result(record,choice.selected),commands])
          if(k<72){
            stats.seats++;stats.won+=+y.win;stats.base+=+job.b.win;stats.actions+=y.actions
            stats.saved+=+(!job.b.win&&y.win);stats.lost+=+(job.b.win&&!y.win)
          }
          traces.push(k<72?{seat,link:q.link,arm:choice.selected,y}:{link:q.link,y})
          records.push(record)
        }
        eq(records,fitted)
      }
      history.push(...records)
      ;(j<72?pilot:j<84?overlap:forward).push(...records)
      eq([commit.pilot,commit.overlap,commit.forward],[summary(pilot),summary(overlap),summary(forward)])
      eq(commit.traces,k<72?[]:traces)
      if(k<72)eq(auditSeal,{k,j,prev:digest(commit),chain:auditSeal.chain,traces,stats})
    }catch(e){throw new Error('Scout SEARCH integrity failed at k='+k+', j='+j,{cause:e})}
  }
  eq(get(audit.root,'summary'),{chain:audit.chain,stats})
  if(n===fit.plan.limit){
    const policy=[2,3,4].map(i=>prepare(history.slice(-768),i).policy)
    same(get(fit.root,'summary'),{chain:fit.chain,n,policy},'Final scout summary mismatch')
  }
  for(const lane of [origin,feed,guard,combined,labels,fit,audit]){
    eq(digest(closed(lane,lane.records.length-1)),lane.chain)
  }
  return {split:'search',segments:n,eligible:new Set(history.map(r=>r.i)).size,
    seats:history.length,alternatives:history.length*names.length,live:history.length,observations,
    fit:fit.chain,audit:audit.chain}
}
if(import.meta.main){
  const [mode,count='72',...extra]=process.argv.slice(2)
  assert.ok(mode==='--verify'&&!extra.length,'Use --verify [72..360]')
  setPriority(0,constants.priority.PRIORITY_LOW)
  console.log(JSON.stringify(await integrity(Number(count))))
}
