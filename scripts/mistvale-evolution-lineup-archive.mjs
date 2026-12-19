// Link paired and held-out portfolio games back to the same immutable
// training records. A loss stays in the experiment and cannot become proof.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {check} from './mistvale-evolution-rendezvous-play.mjs'
import {history,sameAssignment} from './mistvale-evolution-entry-sector-archive.mjs'
import {checkedBook,verifyWin} from './mistvale-evolution-entry-archive.mjs'
import {combine} from './mistvale-evolution-march-recover.mjs'
import {witness} from './mistvale-evolution-joint-recover.mjs'
import {previous,file} from './mistvale-evolution-lineup-games.mjs'
import {run} from './mistvale-evolution-lineup-trial.mjs'
import {truncated} from './mistvale-evolution-lineup-prefix.mjs'

export {previous}
const revision=version([import.meta.url,...['entry-archive','entry-sector-archive','march-recover',
  'joint-recover','lineup-trial','lineup-fit','lineup-games','lineup-prefix'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const folder=key=>join(home,'recovery',key)
const load=key=>checkedBook(key,read(join(folder(key),'summary.json')))

export function integrate(prior,attempts,extra,subset,branches=[]){
  const pair=attempts.filter(t=>['lineup-hall','lineup-wing'].includes(t.mode))
  const trial=attempts.filter(t=>t.mode==='lineup-portfolio')
  const short=attempts.filter(t=>/^lineup-(hall|wing)prefix[a-z]$/.test(t.mode))
  assert.equal(attempts.length,pair.length+trial.length+short.length)
  assert.deepEqual(short.map(t=>[t.id,t.mode]),branches.map(t=>[t.id,'lineup-'+t.mode]))
  for(const [i,b] of branches.entries()){
    const parent=pair.find(t=>t.link===b.source)
    assert.ok(parent?.result.win)
    sameAssignment(parent,short[i])
  }
  assert.deepEqual(pair.map(t=>[t.id,t.mode]),prior.remaining.flatMap(id=>
    [[id,'lineup-hall'],[id,'lineup-wing']]))
  assert.deepEqual(trial.map(t=>t.id),subset)
  assert.equal(subset.length,new Set(subset).size)
  for(const key of ['file','link'])assert.equal(attempts.length,new Set(attempts.map(t=>t[key])).size)
  for(const t of attempts){
    assert.equal(prior.ids[t.j],t.id)
    assert.equal(prior.remaining[t.local],t.id)
    if(t.mode==='lineup-portfolio'){
      const earlier=pair.filter(p=>p.id===t.id)
      assert.ok(earlier.length===2&&earlier.every(p=>!p.result.win))
      sameAssignment(earlier[0],t)
    }
  }
  const wins=attempts.filter(t=>t.result.win)
  assert.equal(wins.length,extra.length)
  for(const [i,w] of extra.entries()){
    const t=wins[i]
    for(const k of ['id','mode','seat','players','terrain','combat','base','result'])
      assert.deepEqual(w[k],t[k])
    assert.equal(w.result.winner,w.seat)
    assert.equal(w.orders.length,t.orders)
    assert.equal(w.origin.source,t.link)
  }
  const union=combine(prior,extra)
  assert.deepEqual(union.improved,[])
  assert.equal(union.added.length,new Set(wins.map(w=>w.id)).size)
  return union
}
export async function archive({verify=false}={}){
  const prior=load(previous),past=history(prior,load),older=load(prior.previous)
  const third=await run({verify:true}),pair=third.learned.base
  const short=await truncated({verify:true},pair)
  assert.equal(pair.plan.previous,previous)
  assert.equal(third.plan.source,pair.key)
  const db=hard()
  assert.deepEqual(prior.ids,db.rows.map(t=>t.id))
  assert.equal(db.key,pair.plan.source)
  const byId=new Map(db.rows.map(t=>[t.id,t]))
  const audit=w=>verifyWin(byId.get(w.id),w,packed(join(root,w.file)))
  for(const w of prior.best)audit(w)
  const attempts=[],extra=[]
  for(const batch of [pair,short,third]){
    assert.equal(batch.key,digest(batch.plan))
    assert.equal(batch.rows.length,batch.plan.tasks.length)
    for(const [i,t] of batch.plan.tasks.entries()){
      const job=byId.get(t.id),r=batch.rows[i],path=file(batch.dir,t)
      const {data,link}=packed(path)
      assert.equal(digest([batch.key,t,data]),link)
      assert.equal(r.link,link)
      assert.equal(t.proof,digest(job.proof))
      assert.equal(r.control.result.hash,job.base.hash)
      assert.deepEqual(check(job,data),r.result)
      const record={id:t.id,j:prior.ids.indexOf(t.id),local:t.local,seat:t.seat,players:t.players,
        terrain:t.terrain,combat:t.combat,base:t.base,mode:'lineup-'+t.mode,link,key:batch.key,
        file:relative(root,path).replaceAll('\\','/'),first:data.events[0]?.offset??null,
        orders:data.events.length,result:r.result}
      const fixed=older.attempts.find(a=>a.id===t.id)
      assert.ok(fixed)
      sameAssignment(fixed,record)
      attempts.push(record)
      if(!r.result.win)continue
      const win=batch.wins.find(w=>w.origin.source===link)
      assert.deepEqual(win.data,data)
      assert.equal(win.mode,record.mode)
      const w=witness(job,record.mode,data,r.result,win.origin,verify)
      audit(w)
      extra.push(w)
    }
  }
  const subset=third.plan.tasks.map(t=>t.id)
  const union=integrate(prior,attempts,extra,subset,short.branches)
  const full=combine(past.baseline,[...past.extra,...extra])
  assert.deepEqual(full.best,union.best)
  assert.deepEqual(full.remaining,union.remaining)
  assert.equal(full.training.after,union.training.after)
  const cumulative={previous:prior.cumulative.previous,added:full.added,improved:full.improved,training:full.training}
  const receipts={pair:pair.summary,learning:third.learned.summary,prefix:short.summary,portfolio:third.summary}
  const body={revision,previous,ids:prior.ids,receipts,attempts,extra,...union,cumulative}
  const key=digest(body)
  const dir=extra.length?folder(key):join(root,'training/mistvale/evolution/lineup-review',key)
  write(dir,'summary',{key,...body},verify)
  history(checkedBook(key,read(join(dir,'summary.json'))),load)
  console.log(JSON.stringify({key,dir,attempts:attempts.length,added:union.added,
    remaining:union.remaining.length,training:union.training,files:extra.map(t=>t.file)}))
  return {key,dir,body}
}
if(import.meta.main)await archive(parseArgs({options:{verify:{type:'boolean'}}}).values)
