// Consolidate trials from the commander repositioning study into a new immutable index.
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
import {setup} from './mistvale-evolution-delta-evade.mjs'
const revision=version([import.meta.url,'mistvale-evolution-delta-evade.mjs','mistvale-evolution-delta-archive.mjs'])
const id=t=>t.i+'/'+t.seat
export function close(verify=false){
  const next=setup(),s=get(next.dir,'summary'),trials=get(next.dir,'rows')
  assert.deepEqual([next.key,digest(trials)],[s.key,s.hash])
  const b=get(next.src,'summary')
  const input=(name,hash)=>{
    const text=readFileSync(join(next.src,name+'.csv'),'utf8')
    assert.equal(digest(text),hash)
    return text.trimEnd().split(/\r?\n/).map(t=>t.split(','))
  }
  const all=input('all',b.records),prior=Map.groupBy(all.slice(1),v=>v[1]+'/'+v[2])
  const wins=input('wins',b.winsCsv)
  const plan={revision,split:'search',base:b.key,prior:b.records,study:next.key,results:s.hash}
  const key=digest(plan),dir=join(home,'outcomes',key)
  const closed=verify||existsSync(join(dir,'summary.json'))
  write(dir,'plan',plan,closed)
  const seats=[['batch','map','seat','players','attempts','different','wins','raid_paths','guard_paths','fastest','safest']]
  const added=[]
  const rows=next.before.map(t=>{
    const prefix=[t.index,t.i,t.seat,t.players],newer=trials.filter(a=>id(a.j)===id(t))
    let v=t
    if(newer.length){
      assert.equal(t.wins.length,0)
      const old=prior.get(id(t)),seen=new Set(old.map(c=>c[10]))
      assert.equal(seen.size,t.distinct)
      const a=newer.map(({j,result:r,link,purchases})=>{
        assert.ok(old.some(c=>c[11]===j.base&&c[10]===j.before))
        const name=[j.arm,j.mode,j.start,j.role,j.lane,j.n].join('-')
        all.push([...prefix,'evade',name,+r.win,+r.timeout,r.rounds,r.losses,r.hash,link])
        if(r.win)assert.ok(!seen.has(r.hash))
        return {stage:'evade',name,score:r,link}
      })
      const out=combine(t,a)
      v={...out,attempts:t.attempts+a.length,distinct:new Set([...seen,...newer.map(t=>t.result.hash)]).size}
      if(out.wins.length)added.push(id(t))
      for(const {score:r,sources} of v.wins)for(const {stage,name,link} of sources)
        wins.push([...prefix,stage,name,r.rounds,r.losses,+(v.fastest===r.hash),+(v.safest===r.hash),+v.front.includes(r.hash),r.hash,link])
    }
    seats.push([...prefix,v.attempts,v.distinct,v.wins.length,...v.paths,v.fastest??'',v.safest??''])
    return v
  })
  const pending=rows.filter(t=>!t.wins.length).map(id)
  const maps=[...Map.groupBy(rows,t=>t.i).values()]
  const sum=f=>rows.reduce((z,t)=>z+Number(f(t)),0)
  const summary={key,added,hash:digest(rows),pending:digest(pending),solved:sum(t=>!!t.wins.length),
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
if(import.meta.main)close(process.argv.includes('--verify'))
