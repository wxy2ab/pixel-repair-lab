// Read the fixed experiment, even if a later code change starts a new one.
// DEV is blinded until both the full and nested panels are complete.
import assert from 'node:assert/strict'
import {existsSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {home,alive,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {status as parent} from './mistvale-evolution-inlet-shoal-summary.mjs'

const ids={
  "match": "efed6811354bc3f99478eae642567c2a6e6b7834f252c648bae7990d822c21ac",
  "flow": "deef4a16c382581ba2e64ceb0d22246fe2904dadcdc8a08c205804214f5a7b73",
  "challenge": "cbaa22fc4bb2a82e4adde804986c667db3c51fd1a6363dba0b1eaf5ed1eabe20",
  "priority-trial": "b32b65b6c7448697bbedcb9598918a840bc234193d1b8833d28565ae5fd32915",
  "contrast": "71fc275437247edded51e5e5b286268e67b1dca9ad8121d6e8937191ebdec8b3",
  "validation": "3fcf8407ce6e51dfb5f578a9809c09825efbd0fa513724e8ef5b997bd561bb7a"
}
const dir=k=>join(home,'ford-'+k,ids[k])
const has=(d,k)=>existsSync(join(d,k+'.json'))
const count=(d,pattern)=>readdirSync(d).filter(k=>pattern.test(k)).length
const state=(d,k='summary')=>has(d,k)?'sealed':alive(d)?'running':'stopped'
const eq=assert.deepEqual
export function development(d,unblind){
  const plan=get(d,'plan'),key=digest(plan)
  eq([plan.split,plan.ids.length,new Set(plan.ids).size],['dev',120,120])
  const completed=plan.ids.filter(i=>has(d,'done-'+i)).length
  const out={completed,limit:120,state:state(d)}
  if(unblind&&out.state==='sealed'){
    const stats=get(d,'summary'),rows=get(d,'rows')
    eq([completed,stats.key,stats.rows,stats.all.games,rows.length],[120,key,digest(rows),360,360])
    out.all=stats.all
    out.players=stats.byPlayers
  }
  return out
}
function stream(k){
  const d=dir(k),shadow=k==='challenge'
  const out={state:state(d),locked:0,completed:0,limit:30}
  let chain=digest(get(d,'plan')),seats=0
  for(let b=1;b<=30;b++){
    const folder=shadow?d:join(d,'block-'+b)
    const file=name=>shadow?name+'-'+b:name
    if(!has(folder,file('ticket')))break
    const ticket=get(folder,file('ticket'))
    eq([ticket.chain,ticket.b],[chain,b])
    out.locked=b
    if(!shadow){
      out.active={player:ticket.gate.player,search:ticket.gate.search,stalled:ticket.gate.stalled}
      seats+=count(folder,/^seat-\d+\.json$/)
    }
    if(!has(d,'closed-'+b))break
    const receipt=get(d,'closed-'+b),rows=get(folder,file('rows'))
    eq([receipt.chain,receipt.b,receipt.ticket,receipt.rows,rows.length],[chain,b,digest(ticket),digest(rows),36])
    chain=digest(receipt)
    out.completed=b
    out.totals=shadow?receipt.future:receipt.totals
  }
  if(!shadow)out.seats={completed:seats,limit:1080}
  if(out.state==='sealed')eq([out.completed,get(d,'summary').chain],[30,chain])
  return out
}
export function status(){
  const dev=parent().development,d=dir('validation')
  dev.contact=development(dir('match'),dev.neural.state==='sealed'&&dev.strategy.state==='sealed')
  const fixed=get(d,'summary'),head=dir('contrast'),contrast=get(head,'summary')
  eq([digest(get(d,'rows')),digest(get(head,'rows'))],[fixed.scores,contrast.rows])
  const diagnostic={maps:fixed.results.all.maps,reference:fixed.results.all.policies.base.wins,
    frozen:contrast.metrics.moveTuned.compare.all,contrast:contrast.metrics.moveValue.compare.all,
    search:get(dir('priority-trial'),'summary').stats.search}
  const forward={state:state(d,'finished'),n:0,limit:51}
  for(let b=35;b<=36&&has(d,'batch-'+b);b++){
    const mark=get(d,'batch-'+b)
    eq([mark.tag,mark.hash],['forward',digest(get(d,'rows-'+b))])
    forward.n=mark.total.n
    forward.wins=[mark.total.policies.base.wins,mark.total.policies.moveTuned.wins]
  }
  return {development:dev,diagnostic,forward,flow:stream('flow'),challenge:stream('challenge')}
}
if(import.meta.main)console.log(JSON.stringify(status(),null,process.argv.includes('--json')?0:2))
