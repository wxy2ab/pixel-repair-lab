// Verify the append-only prefix and index each retained alternative once.
// Compare both timings on the same seats before any stopping decisions.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {setup,suggestion} from './mistvale-evolution-estuary-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {improves} from './mistvale-evolution-estuary-learn.mjs'

const name=t=>t.i+'/'+t.seat
const n=(xs,f)=>xs.filter(f).length
export function stages(max,verify=false){
  const {dir,key,plan,before}=setup()
  const read=k=>{
    const d=join(dir,'budget-'+k),rows=get(d,'rows'),s=get(d,'summary')
    assert.deepEqual([s.key,s.hash,s.max,rows.length],[key,digest(rows),k,plan.tasks.length])
    return rows
  }
  const rows=read(max),initial=read(4)
  const source={key,max,revision:version([import.meta.url]),rows:digest(rows),initial:digest(initial)}
  const id=digest(source),out=join(dir,'audit',id)
  write(out,'plan',source,verify)
  const best=[['batch','map','seat','players','first','best','tempo','wins','rounds','losses','file','hash']]
  let commands=0,refined=0
  for(const [j,t] of rows.entries()){
    const {map,seat,base,seen}=plan.tasks[j],known=new Set(seen)
    assert.deepEqual([t.i,t.seat,t.paid.slice(0,4)],[map.i,seat,initial[j].paid])
    let pick=0,first=0,combat
    for(const [k,a] of t.paid.entries()){
      const {one,link,receipt}=verified(dir,key,map,seat,a.arm)
      combat??=one.data.combat
      assert.deepEqual([a.q,a.n,a.result,a.link,a.duplicate,combat,one.data.repairs],
        [suggestion(base,t.paid.slice(0,k)),k+1,terminal(one.data,seat),link,known.has(a.result.hash),one.data.combat,[]])
      known.add(a.result.hash)
      commands+=receipt.n
      if(a.result.win){
        first||=k+1
        if(!pick||improves(t.paid[pick-1].result,a.result))pick=k+1
      }
    }
    assert.deepEqual([first,pick],[t.first,t.best])
    const selected=t.paid[pick-1]
    if(pick>first)refined++
    best.push([t.index,t.i,seat,t.players,first,pick,selected?.q.tempo??'',n(t.paid,a=>a.result.win),
      selected?.result.rounds??'',selected?.result.losses??'',pick?[t.i,seat,selected.arm].join('-')+'.json.gz':'',
      selected?.result.hash??''])
  }
  const remaining=new Set(rows.filter(t=>!t.best).map(name))
  const seats=[...Map.groupBy(before,t=>t.i).values()]
  const coverage=Object.fromEntries([...Map.groupBy(before,t=>t.players)].map(([p,x])=>[p,{
    n:x.length,old:n(x,t=>t.log.exhaust.best.win),new:n(x,t=>!remaining.has(name(t)))}]))
  const timings={}
  for(const k of ['rush','cover']){
    const pairs=initial.map(t=>t.paid.filter(a=>a.q.tempo===k))
    assert.ok(pairs.every(t=>t.length===2))
    timings[k]={first:n(pairs,t=>t[0].result.win),second:n(pairs,t=>t[1].result.win),
      both:n(pairs,t=>t.every(a=>a.result.win)),onlySecond:n(pairs,t=>!t[0].result.win&&t[1].result.win),
      either:n(pairs,t=>t.some(a=>a.result.win)),different:n(pairs,t=>t[0].result.hash!==t[1].result.hash)}
  }
  const summary={id,commands,refined,coverage,timings,complete:n(seats,x=>x.every(t=>!remaining.has(name(t)))),
    pending:remaining.size,solved:before.length-remaining.size,attempts:rows.flatMap(t=>t.paid).length,
    first:Array.from({length:max},(_,i)=>n(rows,t=>t.first===i+1)),best:table(out,'best',best,verify)}
  write(out,'summary',summary,verify)
  console.log(JSON.stringify(summary))
}
if(import.meta.main)stages(+process.argv[2],process.argv.includes('--verify'))
