// Reconcile all immutable stages against the original 43 seats and
// report realized (not intended) expenditures and follow-up shots.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {root,original,read,book,id,stats} from './mistvale-evolution-inlet-retry.mjs'

const count=(g,f)=>g.filter(f).length
export function spending(trace,seat,report){
  const events=trace.map(([k,round,a],offset)=>({k,round,a,offset})).filter(t=>t.k===seat)
  const first=report.own[0]?.offset
  const made=events.filter(t=>t.a.op==='craft'&&t.a.type==='skyhorn')
  const used=events.filter(t=>t.a.kind==='use'&&t.a.item==='skyhorn')
  const spent=events.filter(t=>t.a.kind==='use'&&t.a.item==='tailwind')
  const purchase=made.at(0),fired=used.at(0)
  return {made:made.length,used:used.length,spent:spent.length,
    bought:purchase?.round??null,fired:fired?.round??null,prepared:!!purchase&&first!=null&&purchase.offset<first,
    step:events.filter(t=>t.a.op==='capital').at(1)?.round??null,
    hit:report.hit,kills:report.kills,alive:report.alive,early:report.early}
}
export function aggregate(g){
  return {attempts:g.length,distinct:count(g,t=>!t.duplicate),wins:count(g,t=>t.result.win),
    beforeHit:count(g,t=>t.prepared),crafted:count(g,t=>t.made),used:count(g,t=>t.used),wind:count(g,t=>t.spent),
    hit:count(g,t=>t.hit),kills:count(g,t=>t.kills),deadBy7:count(g,t=>!t.result.win&&t.alive<=7)}
}
export function comparison(rows,entries){
  const byLink=new Map(entries.map(t=>[t.link,t]))
  const pairs=[]
  for(const t of rows)for(const trial of t.paid){
    if(!trial.q.prior||trial.q.cut)continue
    const {prior,mode,...rest}=trial.q
    const control=t.paid.find(u=>u.link===prior)
    assert.deepEqual({...rest,mode:control.q.mode},control.q)
    assert.equal(mode,'gate-'+control.q.mode)
    const before=byLink.get(prior),after=byLink.get(trial.link)
    assert.equal(id(before),id(after))
    pairs.push({i:t.i,seat:t.seat,mode:control.q.mode,before,after})
  }
  const paired=Object.fromEntries(['before','after'].map(k=>{
    const g=pairs.map(p=>p[k])
    return [k,{...aggregate(g),bySix:count(g,t=>t.bought!=null&&t.bought<=6)}]
  }))
  return {pairs,paired}
}
export function audit(last,verify=false){
  const {tasks,source}=original()
  const stages=[],entries=[]
  for(let k=last;k;){
    assert.match(k,/^[0-9a-f]{64}$/)
    assert.ok(!stages.some(u=>u.s.key===k))
    const v=read(k)
    stages.unshift(v)
    k=v.p.previous
  }
  let parent=source,earlier
  for(const {p,s,rows} of stages){
    assert.deepEqual([p.parent,p.source,p.risk],[parent,source,stages[0].p.risk])
    const active=tasks.filter((t,j)=>!earlier?.[j].best)
    assert.deepEqual(p.tasks.map(t=>t.map.i+'/'+t.seat),active.map(t=>t.map.i+'/'+t.seat))
    assert.equal(rows.length,tasks.length)
    const recent=[]
    for(const [j,row] of rows.entries()){
      const {map,seat,combat,seen,ref}=tasks[j],before=earlier?.[j]
      assert.deepEqual([row.i,row.seat,row.players,row.index],[map.i,seat,map.players,map.index])
      if(before?.best){assert.deepEqual(row,before);continue}
      const prior=before?.paid??[]
      const x=p.tasks.find(t=>t.map.i===map.i&&seat===t.seat)
      const known=new Set([...seen,...prior.map(t=>t.result.hash)])
      assert.deepEqual([x.map,x.seat,x.combat,x.ref,x.seen],[map,seat,combat,ref,[...known]])
      assert.deepEqual(row.paid.slice(0,prior.length),prior)
      const paid=row.paid.slice(prior.length)
      assert.ok(paid.length&&paid.length<=x.options.length)
      if(paid.length<x.options.length)assert.ok(p.stop&&paid.at(-1).result.win)
      const names=new Set(prior.map(t=>digest(t.q)))
      for(const [i,a] of paid.entries()){
        assert.ok(!names.has(digest(a.q)))
        names.add(digest(a.q))
        assert.deepEqual([a.key,a.q,a.arm,a.i,a.seat],[s.key,x.options[i],p.stage+'-'+(i+1)+'-'+digest(a.q).slice(0,12),map.i,seat])
        const item=verified(join(root,a.key),a.key,map,seat,a.arm),d=item.one.data
        assert.deepEqual([item.link,item.receipt.hash,item.receipt.n,d.combat,d.repairs,d.hash,terminal(d,seat),known.has(d.hash)],
          [a.link,d.hash,d.trace.length,combat,[],traceHash(d.trace),a.result,a.duplicate])
        if(a.q.prior){
          const ancestor=prior.find(y=>y.link===a.q.prior)
          assert.ok(ancestor)
          if(a.q.cut){
            const old=verified(join(root,ancestor.key),ancestor.key,map,seat,ancestor.arm)
            assert.equal(a.q.cut,ancestor.report.own.find(t=>t.removed).offset+1)
            assert.deepEqual(d.trace.slice(0,a.q.cut),old.one.data.trace.slice(0,a.q.cut))
          }
        }
        assert.equal(a.file,a.key+'/games/'+[map.i,seat,a.arm].join('-')+'.json.gz')
        assert.equal(a.report.hash,a.result.hash)
        known.add(d.hash)
        entries.push({i:map.i,seat,index:map.index,players:map.players,terrain:map.terrain,ref,key:s.key,arm:a.arm,
          mode:a.q.mode,stage:p.stage,link:a.link,file:a.file,duplicate:a.duplicate,result:a.result,...spending(d.trace,seat,a.report)})
      }
      recent.push(...paid)
      const wins=row.paid.filter(a=>a.result.win)
      assert.equal(!!row.best,!!wins.length)
      if(wins.length)assert.deepEqual(row.best,wins.find(t=>t.link===row.best.link))
    }
    assert.deepEqual([stats(recent),stats(rows.flatMap(t=>t.paid))],[s.current,s.total])
    parent=s.hash
    earlier=rows
  }
  const rows=earlier
  const index=rows.map(t=>{
    const g=entries.filter(u=>id(t)===id(u))
    const best=t.best?g.find(a=>a.link===t.best.link):null
    return {i:t.i,seat:t.seat,index:t.index,players:t.players,fog:t.fog,...aggregate(g),best}
  })
  const pending=index.filter(t=>!t.best),winners=index.filter(t=>t.best)
  const plan={last,book,source,parent,split:'search',engine:environment(),revision:version([...sources('mistvale-evolution-inlet-retry-index.mjs')]),
    stages:stages.map(t=>t.s.key)}
  const key=digest(plan),dir=join(root,'index',key),closed=verify||existsSync(join(dir,'summary.json'))
  const csv=[['batch','map','seat','players','attempts','distinct','wins','best','rounds','losses','link','file']]
  for(const t of index){
    const a=t.best
    csv.push([t.index,t.i,t.seat,t.players,t.attempts,t.distinct,t.wins,a?.arm,a?.result.rounds,a?.result.losses,a?.link,a?.file])
  }
  const {pairs,paired}=comparison(rows,entries)
  write(dir,'plan',plan,closed)
  const summary={key,last,book,rows:parent,index:digest(index),entries:digest(entries),...aggregate(entries),seats:index.length,
    solved:winners.length,pending:pending.map(id),repairs:0,commands:entries.reduce((n,t)=>n+t.result.actions,0),
    pairs:digest(pairs),paired,
    stages:Object.fromEntries([...Map.groupBy(entries,t=>t.stage)].map(([k,g])=>[k,aggregate(g)])),
    csv:table(dir,'seats',csv,closed)}
  for(const [k,v] of Object.entries({rows,index,entries,pending,winners,pairs,summary}))write(dir,k,v,closed)
  console.log(JSON.stringify(summary))
  return summary
}
if(import.meta.main)audit(process.argv[2],process.argv.includes('--verify'))
