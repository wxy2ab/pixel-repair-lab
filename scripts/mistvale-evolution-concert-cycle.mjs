// Rebuild a coupled training snapshot from signed training games.
// Development games, hard-case forks and the live player's private future
// are excluded even when they happen to contain a stronger continuation.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {load} from './mistvale-evolution-adapt-economy.mjs'
import {run as evidence} from './mistvale-evolution-adapt-stats.mjs'
import {update} from './mistvale-evolution-adapt-memory.mjs'
import {attach,trial} from './mistvale-evolution-concert-budget.mjs'
import {sample,choose,search,options,context} from './mistvale-evolution-concert-rank.mjs'
import {home,run as form,setup,book} from './mistvale-evolution-concert-games.mjs'
import {run as alarm,setup as source,book as alerts} from './mistvale-evolution-concert-alarm.mjs'
import {fit,run as watch,setup as schedule,book as played} from './mistvale-evolution-concert-watch.mjs'

const revision=version([import.meta.url,...['concert-rank','concert-budget','concert-games','concert-alarm',
  'concert-watch','adapt-stats','adapt-memory','adapt-economy','sequence-learn'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const names=[...options,'watch']
const id=t=>t.i+'/'+t.seat
const indexed=rows=>new Map(rows.map(t=>[id(t),t]))
function count(out,decisions,t){
  for(const [k,r] of Object.entries(decisions)){
    const x=out[k]??={rescued:0,polished:0,spent:0,complete:0,partial:0,duplicates:0}
    if(r.best!=='base')x[t.results.base.win?'polished':'rescued']++
    x.spent+=r.spent
    x.complete+=r.used.length
    x.partial+=+!!r.partial
    x.duplicates+=r.used.length+1-new Set(['base',...r.used].map(a=>t.results[a].hash)).size
  }
}
function compare(totals){
  const {old,originalPool,paired,withoutWatch}=totals
  const fixed=Object.entries(totals).filter(([k])=>k.includes('-')).sort((a,b)=>
    b[1].rescued-a[1].rescued||b[1].polished-a[1].polished||a[1].spent-b[1].spent)[0]
  return {paired,old,originalPool,withoutWatch,fixed}
}
export async function cycle(end=42,verify=false,threads=2){
  assert.ok(Number.isInteger(end)&&end>=34&&end<=42)
  const db=evidence(end,verify),eco=load(),bySeat=indexed(eco.rows)
  if(!existsSync(join(source().dir,'summary.json'))){assert.ok(!verify);alarm()}
  const data=alerts(),timeline=indexed(data.rows)
  const memory=[],old={},history=[],observed=[],schedules=[],groups=[],rows=[]
  const totals={full:{},limited:{}},maps=new Set()
  for(let n=33;n<=end;n++){
    const before=digest(memory),player=fit(observed)
    const block=db.rows.filter(t=>t.index===n)
    assert.equal(block.length,54)
    for(const m of new Set(block.map(t=>t.terrain))){assert.ok(!maps.has(m));maps.add(m)}
    if(!existsSync(join(setup(n).dir,'summary.json'))){assert.ok(!verify);await form(n,false,threads)}
    const a=book(n),moves=indexed(a.rows)
    let b=null
    if(n>33){
      const design=schedule(n)
      assert.deepEqual(design.plan.model,player)
      if(!existsSync(join(design.dir,'summary.json'))){assert.ok(!verify);await watch(n,false,threads)}
      b=played(n)
    }
    const tests=indexed(b?.rows??[]),tasks=[]
    const stats={full:{},limited:{}}
    for(const row of block){
      const k=id(row),alert=timeline.get(k)
      assert.deepEqual([alert.terrain,alert.baseline],[row.terrain,row.results.base])
      const t=attach(row,bySeat.get(k),moves.get(k))
      // Availability is determined by public rules and the prior schedule,
      // never by whether a future execution will change an order.
      const active=!!player.start[alert.town]
      if(b){
        const test=tests.get(k)
        assert.equal(!!test.trials.watch,active)
        assert.deepEqual(test.results.base,row.results.base)
        t.results.watch=test.results.watch
      }
      t.available.watch=active
      tasks.push(t)
      if(!b)continue
      const choices={}
      for(const [mode,cap] of [['limited',1000*t.players],['full',Infinity]]){
        const decisions=trial(t,names,memory,old,history,cap,true)
        const x=context(t)
        decisions.withoutWatch=search(x,(left,p)=>choose(memory,x,options,left,p),
          (a,left)=>t.results[a].actions<=left?t.results[a]:null,cap)
        count(stats[mode],decisions,t)
        count(totals[mode],decisions,t)
        choices[mode]=decisions
      }
      rows.push({n,i:t.i,seat:t.seat,players:t.players,base:t.results.base.win,choices})
    }
    assert.equal(digest(memory),before)
    memory.push(...tasks.map(t=>sample(t,names)))
    history.push(...tasks)
    update(old,tasks)
    observed.push(...block.map(t=>timeline.get(id(t))))
    schedules.push({n,source:a.key,watch:b?.key??null,player:digest(player),before,after:digest(memory)})
    groups.push({n,stats})
  }
  const model={strategies:names,memory,player:fit(observed)}
  const plan={revision,end,schedules,source:db.key,economy:eco.key,alarm:data.key,cap:1000}
  const key=digest(plan),dir=join(home,'cycle',key)
  const metrics={limited:compare(totals.limited),full:compare(totals.full)}
  const summary={key,model:digest(model),hash:digest(rows),seats:rows.length,
    defeats:rows.filter(t=>!t.base).length,metrics,totals,groups}
  for(const [k,value] of Object.entries({plan,model,rows,summary}))write(dir,k,value,verify)
  console.log(JSON.stringify({key,metrics,player:model.player.start}))
  return summary
}
if(import.meta.main)await cycle(Number(process.argv[2]??42),process.argv.includes('--verify'),Number(process.env.CONCERT_WORKERS||2))
