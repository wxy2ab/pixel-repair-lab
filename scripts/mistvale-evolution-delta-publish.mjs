// Compact index over every previous attempt and the subsequent mutations.
// The complete trial receipts remain in their original immutable directories.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync,existsSync} from 'node:fs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {home} from './mistvale-evolution-delta-games.mjs'
import {combine} from './mistvale-evolution-delta-archive.mjs'
import {setup} from './mistvale-evolution-delta-loop.mjs'
const revision=version([import.meta.url,'mistvale-evolution-delta-loop.mjs','mistvale-evolution-delta-archive.mjs'])
const id=t=>t.i+'/'+t.seat
export function publish(verify=false){
  const next=setup(),s=get(next.dir,'summary'),loops=get(next.dir,'rows')
  assert.deepEqual([next.key,digest(loops),loops.map(id)],[s.key,s.hash,next.plan.inputs.map(id)])
  const base=join(home,'complete',next.plan.source),b=get(base,'summary'),before=get(base,'rows')
  const code=readFileSync(join(base,'all.csv'),'utf8')
  assert.equal(digest(code),b.records)
  const all=code.trimEnd().split(/\r?\n/).map(v=>v.split(','))
  const prior=Map.groupBy(all.slice(1),v=>v[1]+'/'+v[2])
  const plan={revision,split:'search',base:b.key,source:b.records,loop:next.key,history:s.hash}
  const key=digest(plan),dir=join(home,'latest',key)
  const closed=verify||existsSync(join(dir,'summary.json'))
  write(dir,'plan',plan,closed)
  const wins=[['batch','map','seat','players','stage','name','rounds','losses','fastest','safest','pareto','hash','link']]
  const seats=[['batch','map','seat','players','attempts','different','wins','raid_paths','guard_paths','fastest','safest']]
  const rows=before.map(t=>{
    const prefix=[t.index,t.i,t.seat,t.players]
    let v=t
    const run=loops.find(a=>id(a)===id(t))
    if(run){
      assert.equal(t.wins.length,0)
      const old=prior.get(id(t)),entries=old.map(c=>({name:c[5],stage:c[4],link:c[11],
        score:{hash:c[10],win:c[6]==='1',timeout:c[7]==='1',rounds:+c[8],losses:+c[9]}}))
      assert.equal(new Set(entries.map(e=>e.score.hash)).size,t.distinct)
      const seen=new Set(entries.map(e=>e.score.hash))
      const fresh=new Map()
      for(const {n,result:r,link} of run.paid){
        if(fresh.has(r.hash))assert.deepEqual(fresh.get(r.hash),r)
        fresh.set(r.hash,r)
        if(seen.has(r.hash))assert.equal(r.win,false)
        const name='mutation-'+(n+1)
        all.push([...prefix,'loop',name,+r.win,+r.timeout,r.rounds,r.losses,r.hash,link])
      }
      const a=run.paid.map(u=>({stage:'loop',name:'mutation-'+(u.n+1),score:u.result,link:u.link}))
      const out=combine(t,a)
      v={...out,attempts:t.attempts+a.length,distinct:new Set([...seen,...fresh.keys()]).size}
      assert.equal(!!v.wins.length,!!run.best)
    }
    for(const {score:r,sources} of v.wins)for(const {stage,name,link} of sources)
      wins.push([...prefix,stage,name,r.rounds,r.losses,+(v.fastest===r.hash),+(v.safest===r.hash),+v.front.includes(r.hash),r.hash,link])
    seats.push([...prefix,v.attempts,v.distinct,v.wins.length,...v.paths,v.fastest??'',v.safest??''])
    return v
  })
  const pending=rows.filter(t=>!t.wins.length).map(id)
  assert.equal(digest(pending),s.pending)
  const maps=[...Map.groupBy(rows,t=>t.i).values()]
  const sum=f=>rows.reduce((z,t)=>z+Number(f(t)),0)
  const summary={key,hash:digest(rows),pending:digest(pending),solved:sum(t=>!!t.wins.length),
    allSeats:maps.filter(g=>g.every(t=>t.wins.length)).length,maps:maps.length,
    noSeat:maps.filter(g=>!g.some(t=>t.wins.length)).length,
    attempts:sum(t=>t.attempts),distinct:sum(t=>t.distinct),wins:sum(t=>t.wins.length),
    several:sum(t=>t.wins.length>1),tradeoffs:sum(t=>t.fastest!==t.safest),repairs:b.repairs+s.repairs,
    records:table(dir,'all',all,closed),seatCsv:table(dir,'seats',seats,closed),winsCsv:table(dir,'wins',wins,closed)}
  assert.equal(summary.attempts,all.length-1)
  assert.equal(summary.attempts,b.attempts+s.n)
  for(const [k,v] of Object.entries({rows,pending,summary}))write(dir,k,v,closed)
  console.log(JSON.stringify({summary,pending}))
}
if(import.meta.main)publish(process.argv.includes('--verify'))
