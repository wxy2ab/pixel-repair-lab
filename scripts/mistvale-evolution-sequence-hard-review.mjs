// Compare each two-sided exchange over the same parent-selected turns.
// A shifted engagement can also be compared by its own contact turn.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {inspect} from './mistvale-evolution-sentry-hard-games.mjs'
import {previous,replay} from './mistvale-evolution-crossfire-hard-source.mjs'
import {sources,key as baseline} from './mistvale-evolution-crossfire-hard-games.mjs'
import {home} from './mistvale-evolution-sequence-hard-games.mjs'
import {sealed as older,keys as oldkeys} from './mistvale-evolution-crossfire-hard-review.mjs'
export const keys={
  "equal": "752054324d8879b577b89b9a99e2098dc8c39d4f73f910617d5a041cc0d58d17",
  "first": "a97a1faff3e54c6822eef2bd8b188fe12be98363b6f761928cc1742f2b2bb59a",
  "menu": "1aa2369294f77f533d153e4d76992ab2847f12be763740d41ccb5681faacbce7",
  "hold": "faae86850fc41abcf312677cb6441fb46ae76d0672e8a2d20a0a0eba7361b918",
  "lane": "9f645f1ac376b2cbce4628df9e948a4b88e0fbb017bfc8989c1ddca137d61f92",
  "wave": "f9be245b0f23d2c2a6c455734675bce1f33d89e13b536d05a7a0b26e8c930d4a",
  "curtain": "07a45d3d795477c08079787e6ba939956312532227041fa62a874c30ce27891f",
  "breach": "e2496d9a5d6a7c9de44124c20e4b831371ca9f0bd2671316939144a838756085",
  "press": "e507ab09e1ab32ebdf7e6e2ea9813a275b833b7a2b2d55cb194e27d363b5ba30"
}
const revision=version([import.meta.url,...['games','menu','wave','policy','press','breach','phase'].map(t=>'mistvale-evolution-sequence-hard-'+t+'.mjs')])
export function delta(t,start){
  const turns=t.rows.filter(u=>u.r>=start&&u.r<start+3)
  const sum=k=>turns.reduce((n,t)=>n+t[k],0)
  return {n:turns.length,out:sum('outgoing'),incoming:sum('incoming'),kills:sum('kills'),lost:sum('dead'),
    net:sum('kills')-sum('dead'),damage:sum('dmgOut')-sum('dmgIn')}
}
export function sealed(group,roots){
  const key=keys[group],dir=join(home,key)
  const plan=read(join(dir,'plan.json')),rows=read(join(dir,'rows.json')),summary=read(join(dir,'summary.json'))
  assert.equal(key,digest(plan));assert.equal(plan.driver.previous,previous)
  assert.equal(plan.driver.key,baseline)
  assert.equal(digest(rows),summary.hash)
  assert.equal(summary.key,key);assert.equal(summary.n,plan.targets.length)
  assert.equal(summary.n,rows.length)
  const games=plan.targets.map((task,i)=>{
    const {arm,id}=task,src=roots[id],job=src.job
    assert.equal(task.parent,src.link)
    assert.deepEqual(task.controller,src.controller)
    const file=join(dir,arm,id+'.json.gz'),sample=packed(file)
    const t={job,task,file,key:digest([key,task])}
    const row=inspect({roots},t)
    assert.deepEqual(rows[i],row)
    assert.deepEqual(src.data.trace.slice(0,task.prefix.n),sample.data.trace.slice(0,task.prefix.n))
    const proof=join(dir,'proof-'+arm+'-'+id+'.json')
    if(row.actual.result.win)assert.deepEqual(read(proof),{link:row.link,key:t.key})
    return {kind:group,row,sample,src,proof,job,file}
  })
  return {games,summary}
}

// Compare dates and ordered actions separately from command counts.
export function orders(trace,seat,start,span){
  const actions=trace.filter(([k,r])=>k===seat&&r>=start&&r<start+span)
  const names=['recruit','hireHero','economy']
  const trade=actions.filter(([,r,a])=>names.includes(a.kind)).map(([,r,a])=>[r,a])
  const kinds=trade.map(([r,a])=>[r,a.kind])
  const count=name=>actions.filter(([,,a])=>a.kind===name).length
  return {totals:names.map(count),attacks:count('attack'),orders:count('order'),trade,
    sequence:digest(kinds),full:digest(trade)}
}
export function relation(a,b){
  return {equalCounts:digest(a.totals)===digest(b.totals),equalKinds:a.sequence===b.sequence,equalActions:a.full===b.full}
}
export function difference(x,y){
  const idx=x.findIndex((a,i)=>JSON.stringify(a)!==JSON.stringify(y[i]))
  if(idx<0&&x.length===y.length)return null
  const n=idx<0?x.length:idx
  return {offset:n,round:(x[n]??y[n])[1],old:x[n]??null,next:y[n]??null}
}
function summarize(arm,job,data,actual,log,first,prior){
  const {seat}=job.proof.row
  const timing=orders(data.trace,seat,first,3)
  return {arm,id:job.id,seat,first,hash:data.hash,win:actual.result.win,rank:actual.rank,
    survived:actual.survived,ending:data.result,timing,...relation(prior,timing),
    log:log.length,follow:log.filter(t=>t.reason!=='menu'&&t.reason!=='substitute').length}
}
export function run({verify=false,play=false}={}){
  const {roots,first}=sources()
  const plan={revision,previous,baseline,keys,gate:oldkeys.gate}
  const key=digest(plan),dir=join(home,'review',key)
  write(dir,'plan',plan,verify)
  const rows=[],games=new Map(),parents=new Map(),stats=[]
  const name=(id,arm)=>id+'-'+arm
  const M=runtime(),undo=installKnownForts(M)
  try{
    for(const [id,{job,data,actual}]of Object.entries(roots)){
      const t=orders(data.trace,job.proof.row.seat,first[id],3)
      parents.set(id,t)
      rows.push(summarize('root',job,data,actual,[],first[id],t))
    }
    for(const group of ['gate',...Object.keys(keys)]){
      const list=group==='gate'?older(group,roots):sealed(group,roots)
      const batch=[]
      for(const {job,sample,row} of list.games){
        const {id,arm,actual,link,split,start,spec}=row
        const entry=summarize(arm,job,sample.data,actual,sample.log,first[id],parents.get(id))
        Object.assign(entry,{group,start,changed:!!split,link,events:row.counts})
        let p
        if(group==='press')p='wave-2'
        if(group==='breach')p=id==='1-125'?'hold-7':'hold-5'
        if(group==='wave')p=id==='6-39'?'menu':'hold-7'
        if(p){
          const old=games.get(name(id,p))
          assert.ok(old)
          const since=start+(group==='wave'?spec.waves[1][0]:spec.delay)
          const diff=difference(old.data.trace,sample.data.trace)
          const cut=old.data.trace.findIndex(([s,r])=>s===entry.seat&&r===since)
          assert.ok(cut>0&&(!diff||diff.offset>=cut))
          Object.assign(entry,{predecessor:p,since,cut,diff})
        }
        const tag=name(id,arm)
        games.set(tag,sample)
        // Detailed read-only engine replays for the major continuations.
        if(group==='press'||group==='breach'||(id==='6-39'&&['menu','wave-2'].includes(arm))||
          (id==='1-20'&&['menu','gate'].includes(group))||arm==='hold-7'||entry.win){
          if(!verify||play)write(dir,tag,replay(M,{job,...sample}),verify)
          const trace=read(join(dir,tag+'.json'))
          assert.equal(trace.link,link)
          assert.deepEqual(trace.result,entry.ending)
          entry.replay={tag,hash:digest(trace),first:trace.first,combat:delta(trace,first[id]),
            lords:trace.hits.filter(t=>t.actor===entry.seat&&t.unit==='leader')
              .map(t=>[t.round,t.enemy,t.id,t.target,t.hp,t.after])}
        }
        rows.push(entry);batch.push(entry)
      }
      const n=fn=>batch.filter(fn).length
      stats.push({group,n:batch.length,changed:n(t=>t.changed),
        changedAgain:n(t=>!!t.diff),distinct:new Set(batch.map(t=>t.hash)).size,
        equalCounts:n(t=>t.equalCounts),equalKinds:n(t=>t.equalKinds),equalActions:n(t=>t.equalActions),
        later:n(t=>t.survived>roots[t.id].actual.survived),wins:n(t=>t.win)})
    }
  }finally{undo()}
  const revised=rows.filter(t=>keys[t.group])
  const old=new Set(rows.filter(t=>!keys[t.group]).map(t=>t.hash))
  const summary={key,previous,n:revised.length,hash:digest(rows),stats,
    unique:new Set(revised.map(t=>t.hash)).size,
    fresh:new Set(revised.filter(t=>!old.has(t.hash)).map(t=>t.hash)).size,
    wins:revised.filter(t=>t.win).map(t=>[t.id,t.arm,t.link])}
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify(summary))
  return {dir,rows,summary}
}
if(import.meta.main)run({verify:process.argv.includes('--verify'),play:process.argv.includes('--play')})
