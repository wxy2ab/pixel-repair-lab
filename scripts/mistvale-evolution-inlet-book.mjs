import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {get,path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {book,id,root,original} from './mistvale-evolution-inlet-retry.mjs'

const parent=join(root,'..')
export const initial='dfb39e0665ea2071a7e70323f525ad8f9cbcb73e489b3979a2c2a7c9f46f7dfa'
export function record(t,task,trial,source,phase){
  const {key,arm,result,link}=trial,{map,seat,combat}=task
  assert.deepEqual([t.i,t.seat,t.players,t.index],[map.i,seat,map.players,map.index])
  const dir=join(parent,source,key),{one,receipt,link:saved}=verified(dir,key,map,seat,arm)
  const r=terminal(one.data,seat)
  assert.deepEqual([one.data.repairs,one.data.combat,saved,r,r.win,receipt.hash,receipt.n],
    [[],combat,link,result,true,r.hash,r.actions])
  const file=relative(parent,path(dir,map,seat,arm)).replaceAll('\\','/')
  if(!t.won.some(x=>x.hash===r.hash))
    t.won.push({phase,arm,file,link,hash:r.hash,rounds:r.rounds,losses:r.losses})
}
export function ledger(){
  const {tasks,source}=original(),dir=join(root,'index',initial)
  const p=get(dir,'plan'),s=get(dir,'summary'),next=get(dir,'rows')
  const old=join(parent,'tideline/book',book),rows=get(old,'rows'),before=get(old,'summary')
  assert.deepEqual([digest(p),p.book,p.source,p.split,p.engine],[initial,book,source,'search',environment()])
  assert.deepEqual([digest(next),p.parent,s.rows],[s.rows,s.rows,'fbbcd5d50de1298c6d23ecddd2dbfaa7b642d2830c1a90502a6c661031148991'])
  assert.deepEqual([digest(rows),rows.length,new Set(rows.map(id)).size],[before.hash,540,540])
  const pending=rows.filter(t=>!t.won.length)
  assert.deepEqual(next.map(id),pending.map(id))
  assert.equal(next.length,tasks.length)
  for(const [j,t] of next.entries()){
    assert.equal(t.i,tasks[j].map.i)
    assert.equal(t.seat,tasks[j].seat)
    for(const a of t.paid)if(a.result.win)record(pending[j],tasks[j],a,'inlet-retry','retry')
  }
  return {rows,tasks,plan:{book,priorHash:before.hash,initial,addedHash:p.parent,split:'search',
    revision:version([...sources('mistvale-evolution-inlet-book.mjs')]),engine:environment()}}
}
export function coverage(rows){
  const maps=[...Map.groupBy(rows,x=>x.i).values()]
  for(const g of maps){
    assert.equal(g.length,g[0].players)
    assert.deepEqual(g.map(t=>t.seat).sort(),g.map((_,j)=>j))
    assert.ok(g.every(t=>t.players===g.length))
  }
  return {maps:maps.length,seats:rows.length,won:rows.filter(t=>t.won.length).length,
    complete:maps.filter(g=>g.every(t=>t.won.length)).length,none:maps.filter(g=>g.every(t=>!t.won.length)).length}
}
export function saveBook({plan,rows},verify=false){
  const key=digest(plan),dir=join(home,'book',key)
  write(dir,'plan',plan,verify)
  const csv=[['batch','map','seat','players','fog','uniqueWins','source','branch','rounds','losses','trace','file']]
  for(const t of rows){
    const best=t.won.sort((a,b)=>a.losses-b.losses||a.rounds-b.rounds)[0]
    csv.push([t.index,t.i,t.seat,t.players,t.fog,t.won.length,best?.phase??'',best?.arm??'',
      best?.rounds??'',best?.losses??'',best?.hash??'',best?.file??''])
  }
  const summary={key,hash:digest(rows),...coverage(rows),pending:rows.filter(t=>!t.won.length).length,
    byPlayers:Object.fromEntries([2,3,4].map(k=>[k,coverage(rows.filter(t=>t.players===k))])),
    different:rows.flatMap(t=>t.won).length,seatCSV:table(dir,'seats',csv,verify),
    pendingCSV:table(dir,'pending',csv.filter((r,j)=>!j||!r[5]),verify)}
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  return summary
}
if(import.meta.main)console.log(JSON.stringify(saveBook(ledger(),process.argv.includes('--verify'))))
