// Merge only verified solutions on the original fixed training maps.
// Different random batches, opponents and random streams remain separate.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {existsSync,writeFileSync,readFileSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {summary} from './mistvale-evolution-beacon-atlas.mjs'
import {better} from './mistvale-evolution-beacon-search.mjs'
import {home,get} from './mistvale-evolution-pivot-source.mjs'
import {design,ledger,book} from './mistvale-evolution-pivot-division.mjs'
const revision=version([import.meta.url,...['pivot-division','pivot-route-layer-archive','beacon-atlas',
 'sentry-atlas','beacon-search','detach-index'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const route='pivot-route/432c9cd93cca724bcc3b764bff652b16fe9bb355062320669c7197e56dfe1039/archive/d7193ff1eb41953bb73cc75911379e50580fd1428b237bd9ecaa01031f981396'
const id=t=>t.i+'/'+t.seat
export function run(verify=false){
  const old=book(ledger),updates=book(route),multi=design(.5)
  const trial=get(multi.dir,'summary'),attempts=get(multi.dir,'rows')
  assert.equal(trial.key,multi.key)
  assert.equal(digest(attempts),trial.hash)
  assert.deepEqual(get(multi.dir,'plan'),multi.plan)
  assert.deepEqual(attempts.map(t=>t.id),multi.tasks.map(id))
  const list=old.rows.map(t=>({...t,previous:t.score})),table=new Map(list.map(t=>[id(t),t]))
  assert.equal(table.size,648)
  const fetch=input(),gained=[]
  for(const {id:label,...w} of [...updates.summary.added,...attempts.filter(t=>t.win).map(t=>({id:t.id,...t.win}))]){
    const t=table.get(label),{proof}=fetch(t)
    assert.ok(better(t.score,w.score))
    const file=join(root,w.witnessed.path),record=packed(file)
    assert.equal(record.link,w.witnessed.link)
    assert.equal(digest(proof),w.witnessed.proof)
    assert.deepEqual(evidence(t,proof,w.arm,file,record.link,record.game.data,w.score),w)
    gained.push({id:label,...w})
    Object.assign(t,w)
  }
  for(const [j,t] of list.entries()){
    const was=old.rows[j]
    if(was.score.win)assert.deepEqual(was.score,t.score)
    if(t.score.win)assert.ok(existsSync(join(root,t.witnessed.path)))
  }
  const dist=[2,3,4].map(players=>{
    const rows=list.filter(t=>t.players===players)
    return {players,n:rows.length,won:rows.filter(t=>t.score.win).length}
  })
  const plan={revision,parent:digest(old.summary),route:digest(updates.summary),division:digest(trial)}
  const key=digest(plan),dir=join(home,'index',key)
  const result={...summary(list),key,hash:digest(list),gained,distribution:dist}
  assert.equal(result.won,old.summary.won+gained.length)
  const csv=['map,seat,players,winning_route,rounds,losses,trace_hash,proof_path',...list.map(t=>[t.i,t.seat,t.players,
    ...(t.score.win?[t.arm,t.score.rounds,t.score.losses,t.score.hash,t.witnessed.path]:['','','','',''])].join(','))].join('\r\n')+'\r\n'
  write(dir,'plan',plan,verify)
  write(dir,'rows',list,verify)
  write(dir,'summary',result,verify)
  const file=join(dir,'seats.csv')
  if(verify||existsSync(file))assert.equal(readFileSync(file,'utf8'),csv)
  else writeFileSync(file,csv,{flag:'wx'})
  const {n,won,none,complete}=result
  console.log(JSON.stringify({key,file:relative(root,file),n,won,none,complete,dist,added:gained.map(t=>t.id)}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
