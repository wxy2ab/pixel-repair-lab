// Independent outcome audit for the frozen two-turn intervention.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {M} from './mistvale-free-for-all.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {home,setup} from './mistvale-evolution-tideline-base.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {panel} from './mistvale-evolution-inlet-sweep-repeat.mjs'
import {readout,summary} from './mistvale-evolution-inlet-sweep-audit.mjs'
import {raid} from './mistvale-evolution-inlet-sweep-raid.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'

const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-inlet-sweep-repeat-index.mjs')])
const tag='inlet-sweep-repeat/'+revision
const old='5e683087432aa421b325b62b0bf17ab06ef8fe0fe482eae604a3747c781f1bd3'
const ref='459b7499dc0b229f773a58d4c3db9cefe26cc634e2bda7ccd3d7f0a89ed4defe'
const first=join(home,'../inlet-sweep',old)
const base=join(home,'base',ref)
const count=(ts,f)=>ts.filter(f).length
const by=(xs,f,g)=>Object.fromEntries([...Map.groupBy(xs,f)].map(([k,vs])=>[k,g(vs)]))
const paired=t=>[t.results.base.win,t.results.raid.win]
export function results(ts){
  const wins=arm=>count(ts,t=>t.results[arm].win)
  const net=xs=>xs.reduce((n,x)=>n+Number(x.results.raid.win)-Number(x.results.base.win),0)
  const maps=Object.values(by(ts,t=>t.i,net))
  return {n:ts.length,base:wins('base'),raid:wins('raid'),gained:count(ts,t=>!paired(t)[0]&&paired(t)[1]),
    lost:count(ts,t=>paired(t)[0]&&!paired(t)[1]),net:net(ts),maps:maps.length,
    better:count(maps,n=>n>0),equal:count(maps,n=>!n),worse:count(maps,n=>n<0)}
}
if(!isMainThread&&workerData===tag){
  installKnownForts(M)
  batch(url,tag,null,({map,key,pairs})=>{
    const refRun=verified(base,ref,map,null,'base'),original=readout(map,refRun.one,'base',null)
    const dir=join(home,'compare',key)
    let commands=refRun.receipt.n
    const rows=map.seats.map(seat=>{
      const pair=pairs[seat],run=verified(dir,key,map,seat,'raid')
      assert.deepEqual([pair.seat,pair.i,run.one.data.combat,pair.links.base,pair.links.raid],
        [seat,map.i,refRun.one.data.combat,refRun.link,run.link])
      assert.deepEqual(pair.results,{base:terminal(refRun.one.data,seat),raid:terminal(run.one.data,seat)})
      const [raid]=readout(map,run.one,'raid',seat),base=original[seat]
      const at=run.one.data.trace.findIndex((q,j)=>JSON.stringify(q)!==JSON.stringify(refRun.one.data.trace[j]))
      const first=run.one.data.trace[at]
      if(first)assert.ok(first[0]===seat&&[5,6].includes(first[1]))
      assert.ok(run.one.orders[seat].every(q=>q.round>=5&&q.round<=6))
      commands+=run.receipt.n
      return {...pair,at,first:first?.[1]??null,base,raid}
    })
    return {rows,commands}
  })
}
export async function inspect(key,verify=false){
  assert.match(key,/^[a-f0-9]{64}$/)
  const maps=await panel(),dir=join(home,'compare',key),p=get(dir,'plan'),data=get(dir,'rows')
  const stats=get(dir,'summary'),src=get(base,'plan'),control=get(base,'summary')
  assert.deepEqual([setup(maps).key,digest(src),src.split,digest(p),p.split,p.ref,p.maps,p.options],
    [ref,ref,'search',key,'search',ref,maps,{raid}])
  assert.deepEqual([stats.key,stats.hash,stats.links,control.hash,control.key],
    [key,digest(data),digest(get(dir,'games')),digest(get(base,'rows')),ref])
  const earlier=get(first,'summary'),records=get(first,'rows')
  assert.deepEqual([earlier.id,earlier.hash],[old,digest(records)])
  const plan={revision,key,ref,old,source:digest(stats),prior:digest(earlier)}
  const id=digest(plan),out=join(home,'../inlet-sweep',id),closed=verify||existsSync(join(out,'summary.json'))
  const jobs=maps.map(map=>({map,key,pairs:data.filter(t=>t.i===map.i)}))
  const games=await batch(url,tag,jobs,null,3),rows=games.flatMap(t=>t.rows)
  const commands=games.reduce((n,t)=>n+t.commands,0)
  assert.equal(rows.length,108)
  const csv=[['batch','map','seat','players','fog','base','raid','change','first_lord_shot','r6_kills','kills',
    'own_lord_death','remnant','rounds','losses','base_hash','raid_hash']]
  const kills=(t,max=Infinity)=>count(t.hits,x=>x.round<=max&&!x.left)
  for(const t of rows)csv.push([t.index,t.i,t.seat,t.players,t.fog,+t.base.win,+t.raid.win,t.first??'',
    t.raid.firstLord||'',kills(t.raid,6),kills(t.raid),t.raid.died||'',t.raid.remnant,t.raid.rounds,t.raid.losses,t.base.hash,t.raid.hash])
  const earlierPairs=records.filter(t=>t.arm==='base').map(t=>({
    i:t.i,seat:t.seat,players:t.players,
    results:{base:t,raid:records.find(u=>u.i===t.i&&u.seat===t.seat&&u.arm==='raid')}
  }))
  const combined=[...earlierPairs,...rows]
  const details=xs=>({outcomes:results(xs),base:summary(xs.map(t=>t.base)),raid:summary(xs.map(t=>t.raid)),
    earlyKill:by(xs,t=>+!!kills(t.raid,6),results)})
  const pairedStats=report(rows,['base','raid'])
  assert.deepEqual(pairedStats.all,stats.all)
  write(out,'plan',plan,closed)
  write(out,'rows',rows,closed)
  const result={id,key,ref,commands,hash:digest(rows),all:details(rows),players:by(rows,t=>t.players,details),
    maps:by(rows,t=>t.i,results),byBatch:by(rows,t=>t.index,results),fog:by(rows,t=>t.fog,results),
    groups:by(rows,t=>t.players+'-'+t.fog,results),independent:pairedStats,
    pooled:report(combined,['base','raid']),csv:table(out,'attempts',csv,closed)}
  write(out,'summary',result,closed)
  console.log(JSON.stringify({key,id,commands,all:result.all.outcomes,players:by(rows,t=>t.players,results)}))
}
if(import.meta.main&&isMainThread)await inspect(process.argv[2],process.argv.includes('--verify'))
