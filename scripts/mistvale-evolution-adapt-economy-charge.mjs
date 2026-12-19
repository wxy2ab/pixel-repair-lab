// Conditional diagnostic only. Select windows from the frozen timeline before opening games.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {baseline} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {corpus,load,unique} from './mistvale-evolution-adapt-economy.mjs'

const statsKey='1bd59d5918b26cef0d716d8dff6a7f195988437f189c92097a7cd9fb3b763d98'
const ids=xs=>[...new Set(xs.map(x=>x.id))]
export function measurements(attacks){
  function summarize(xs){
    const targets=Array.from(Map.groupBy(xs,x=>x.target),([id,group])=>({id,actors:ids(group)}))
    return {actors:ids(xs),targets,focus:Math.max(0,...targets.map(t=>t.actors.length))}
  }
  const buff=attacks.filter(x=>x.buff),direct=buff.filter(x=>x.kind==='attack')
  return {all:summarize(attacks),buff:summarize(buff),direct:summarize(direct),
    hit:summarize(direct.filter(x=>x.damage>0))}
}
function audit(M,proof,trace,seat,turns){
  const g=open(proof.row.config),rows=[]
  let current
  try{
    for(const [offset,[k,r,a]] of trace.entries()){
      assert.equal(k,g.side)
      assert.equal(r,g.s.round)
      const own=k===seat
      const match=own&&a.kind==='order'&&a.order==='charge'&&turns.find(t=>t.r===r)
      const recipients=match?M.recipients(g.s,a.id,'charge').map(u=>u.id):null
      const shot=current&&own&&(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack')
      const buff=shot&&g.s.units.find(u=>u.id===a.id).order==='charge'
      const target=shot&&g.s.units.find(u=>u.id===a.target)
      const relative=target?.side??-1
      const ev=g.act(a)
      assert.ok(ev)
      if(match){
        const actual=g.s.units.filter(u=>u.side===0&&u.order==='charge').map(u=>u.id)
        assert.deepEqual(actual,recipients)
        current={offset,r,id:a.id,recipients,attacks:[]}
      }
      if(shot){
        assert.equal(buff,current.recipients.includes(a.id))
        const damage=ev.filter(e=>e.kind==='strike'&&e.id===a.id&&e.target===a.target)
          .reduce((n,e)=>n+e.damage,0)
        current.attacks.push({offset,id:a.id,target:a.target,relative,kind:a.kind,buff,damage})
      }
      if(current&&own&&a.kind==='end'){
        const m=measurements(current.attacks)
        assert.equal(m.all.actors.length,turns.find(t=>t.r===r).uses.find(u=>u.kind==='charge').after)
        rows.push({...current,...m})
        current=null
        if(rows.length===turns.length)break
      }
    }
    assert.equal(rows.length,turns.length)
    return rows
  }finally{g.dispose()}
}
function metrics(rows){
  const turns=rows.flatMap(t=>t.events)
  const cases=fn=>{
    const g=rows.filter(t=>t.events.some(fn))
    return {events:turns.filter(fn).length,games:g.length,wins:g.filter(t=>t.win).length}
  }
  const sum=fn=>turns.reduce((s,t)=>s+fn(t),0)
  return {all:cases(()=>true),recipients:sum(t=>t.recipients.length),actors:sum(t=>t.all.actors.length),
    other:sum(t=>t.attacks.filter(a=>a.relative<=0).length),
    ...Object.fromEntries(['all','buff','direct','hit'].map(k=>[k+'Roster',{
      actors:sum(t=>t[k].actors.length),atLeast2:cases(t=>t[k].actors.length>=2),atLeast3:cases(t=>t[k].actors.length>=3),
      same2:cases(t=>t[k].focus>=2),same3:cases(t=>t[k].focus>=3)
    }]))}
}
export function run(verify=false){
  const {dir,rows,key}=load(),folder=join(dir,statsKey)
  const stats=read(join(folder,'stats.json')),timeline=read(join(folder,'timeline.json'))
  assert.equal(digest(stats),statsKey)
  assert.equal(digest(timeline),stats.auditHash)
  const tasks=new Map(corpus().batches.flatMap(b=>b.tasks).map(t=>[t.link,t]))
  const jobs=new Map(unique(rows).map(t=>[t.link,t]))
  const src=input(),M=runtime(),selected=[]
  for(const w of timeline){
    const row=jobs.get(w.link)
    if(row.players<3)continue
    const turns=w.windows.find(t=>t.round===19)?.turns.filter(t=>t.uses.some(a=>a.kind==='charge'&&a.after>=3))
    if(!turns?.length)continue
    const task=tasks.get(w.link),source=src(task),{data}=baseline(task,source)
    assert.equal(data.hash,row.hash)
    const events=audit(M,source.proof,data.trace,row.seat,turns)
    const {i,seat,players,link}=row
    selected.push({i,seat,players,link,events,win:row.label.win})
  }
  const summary=Object.fromEntries([3,4].map(n=>[n,metrics(selected.filter(t=>t.players===n))]))
  for(const n of [3,4]){
    const check=stats.players[n][19].flags.chargeBurst.yes
    assert.equal(summary[n].all.games,check.n)
    assert.equal(summary[n].all.wins,check.wins)
  }
  const report={key,statsKey,revision:version([import.meta.url]),summary,selected}
  const path=join(dir,'charge',digest(report))
  write(path,'summary',report,verify)
  return {path,summary}
}
if(import.meta.main)console.log(JSON.stringify(run(process.argv.includes('--verify'))))
