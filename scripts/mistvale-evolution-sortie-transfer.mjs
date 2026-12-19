// Attribute win changes to an actual trigger. Compare the complete prefix
// with the same physical seat and combat stream in the all-baseline game.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read,save} from './mistvale-v13-auto-jobs.mjs'
import {packed,root,version} from './mistvale-evolution-jobs.mjs'
import {schedule} from './mistvale-evolution-arena.mjs'
import {choiceAt} from './mistvale-evolution-sortie-rules.mjs'
import {runSortieArena} from './mistvale-evolution-sortie-arena.mjs'
const game=(dir,n)=>packed(join(dir,'games',String(n).padStart(7,'0')+'.json.gz')).row
const total=()=>({games:0,wins:0,base:0,gained:0,lost:0,timeouts:0,baseTimeouts:0,changed:0})

export function contrast(ref,game,params){
  const {orders,trigger,job:{seat}}=game
  assert.equal(ref.job.seat,-1)
  assert.equal(ref.terrain,game.terrain)
  assert.equal(ref.combat,game.combat)
  assert.ok(!ref.trigger)
  let start=orders.length
  if(trigger){
    assert.equal(trigger.mode,choiceAt(trigger.frame,params))
    start=orders.findIndex(([k,r])=>k===seat&&r===trigger.round)
    assert.ok(start>=0)
  }
  const changed=digest(ref.orders)!==digest(orders)
  const sameBefore=trigger?digest(ref.orders.slice(0,start))===digest(orders.slice(0,start)):!changed
  const win=game.result.winner===seat,base=ref.result.winner===seat
  return {seat,changed,sameBefore,win,base,gained:win&&!base,lost:base&&!win,
    timeout:game.result.reason==='timeout',oldTimeout:ref.result.reason==='timeout'}
}

export async function transfer(name,verify=false){
  const book=await runSortieArena({name,verify:true})
  const dir=join(root,'training/mistvale/evolution-arena',name)
  const cfg=read(join(dir,'frozen.json'))
  const groups={},changes=[]
  let ref
  const hashes=[]
  for(const [index,job] of schedule(book.settings).entries()){
    const row=game(dir,index)
    hashes.push(digest(row))
    if(job.seat<0){ref=row;continue}
    const t=contrast(ref,row,cfg.candidate.sortie)
    for(const k of ['all',row.trigger?'triggered':'dormant',t.sameBefore?'samePrefix':'otherPrefix',
      'sides-'+job.config.sides+(row.trigger?'-on':'-off')]){
      const g=groups[k]??=total()
      g.games++
      for(const [field,value] of Object.entries({wins:t.win,base:t.base,gained:t.gained,lost:t.lost,
        timeouts:t.timeout,baseTimeouts:t.oldTimeout,changed:t.changed}))g[field]+=Number(value)
    }
    if(row.trigger||t.changed)changes.push({i:job.i,sides:job.config.sides,stream:job.stream,
      ...t,trigger:row.trigger})
  }
  assert.equal(book.records,digest(hashes))
  assert.equal(groups.all.wins,book.all.candidate.wins)
  assert.equal(groups.all.base,book.all.base.wins)
  const report={source:version([import.meta.url]),panel:digest(book),groups,changes}
  const file=join(dir,'transfer.json')
  if(verify||existsSync(file))assert.equal(digest(read(file)),digest(report))
  else save(file,report)
  return report
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{name:{type:'string'},verify:{type:'boolean'}}})
  console.log(JSON.stringify((await transfer(v.name,v.verify)).groups))
}
