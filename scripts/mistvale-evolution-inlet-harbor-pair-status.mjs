// A read-only checkpoint. Never open individual DEV receipts, orders,
// assignments or rows until the entire panel has been sealed.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {home,get,alive,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {summary} from './mistvale-evolution-inlet-harbor-pair-loop.mjs'
const eq=assert.deepEqual
const has=(d,k)=>existsSync(join(d,k+'.json'))
const dir=(k,key)=>join(home,'harbor-pair-'+k,key)
const jobs={
  match:['fe8bea07b74e504a4c4c2d4df21797f079c6a30ddad9b200bebec4092f80d448',360],
  fresh:['f2d22711d654adc13b8ec7ea4ccbcb03b7a6f5e6b167a41f39905d227587b365',360],
  bridge:['5d117437da37503d384e932b94b20cabe535ae4454292846e457917d34034bd0',120]
}
const stream=dir('flow','43f05029d23b3ea0aab3bccd864931a9c5bb8dac3042845ce6ef6dca63eacb95')
function health(d,finished){
  return finished?'sealed':existsSync(join(d,'STOP'))?'stop requested':alive(d)?'running':'interrupted'
}
export function panel(d,n){
  if(!has(d,'plan'))return {state:'not started'}
  const p=get(d,'plan'),key=digest(p)
  eq(p.split,'dev')
  const ids=p.ids??Array.from({length:n},(_,i)=>i)
  eq(new Set(ids).size,n)
  const maps=ids.filter(j=>has(d,'done-'+j)).length,sealed=has(d,'summary')
  const view={state:health(d,sealed),maps,total:n}
  if(!sealed)return view
  const s=get(d,'summary'),r=get(d,'rows')
  eq([s.key,s.hash??s.rows,maps,r.length,new Set(r.map(t=>t.i)).size],[key,digest(r),n,n*3,n])
  return {...view,arms:s.all.arms,pairs:s.all.pairs,byPlayers:Object.fromEntries(
    Object.entries(s.byPlayers).map(([k,v])=>[k,v.arms]))}
}
function compact(t){
  return {seats:t.n,maps:t.maps,miss:t.miss,harm:t.harm,
    play:Object.fromEntries(Object.entries(t.live).map(([k,v])=>[k,[v.win,v.timeout]])),
    search:Object.fromEntries(Object.entries(t.search).map(([k,v])=>[k,[v.hit,v.rescue,v.polish,v.spent]]))}
}
export function train(d){
  const p=get(d,'plan')
  eq([p.split,p.lag],['search',2])
  let parent=digest(p),chain=parent,tickets=0,closed=0
  const chains=[chain],history={historical:[],forward:[]}
  for(let b=1;b<=30;b++){
    const dir=join(d,'block-'+b)
    if(!has(dir,'tag'))break
    const ticket=get(d,'ticket-'+b),tag=get(dir,'tag'),key=digest(ticket),last=Math.max(0,b-2)
    eq([tag.ticket,ticket.b,ticket.parent,ticket.last,ticket.chain,ticket.model],
      [key,b,parent,last,chains[last],digest(get(dir,'state'))])
    assert.ok(Object.hasOwn(history,tag.phase))
    parent=key;tickets++
    if(!has(d,'closed-'+b))continue
    const seal=get(d,'closed-'+b),rows=get(dir,'rows')
    eq([b,seal.b,seal.chain,seal.ticket,seal.tag,seal.phase,seal.hash,rows.length],
      [closed+1,b,chain,key,digest(tag),tag.phase,digest(rows),108])
    eq(summary(rows),seal.now)
    history[tag.phase].push(...rows)
    eq(summary(history[tag.phase]),seal.all)
    chain=digest(seal);chains.push(chain);closed++
  }
  const state=health(d,has(d,'summary'))
  if(state==='sealed')eq([closed,get(d,'summary').chain],[30,chain])
  const phases=Object.entries(history).filter(([,v])=>v.length).map(([k,v])=>[k,compact(summary(v))])
  return {state,tickets,closed,total:30,...Object.fromEntries(phases)}
}
export function status(){
  const r={flow:train(stream)}
  const search=dir('deadline','309a13a6dde9332d444517baa3ed28e41059243ecbf8c3a872de4fd1a59a3543')
  const data=dir('polish','577beb188aca509476b4302aec071faf917a1cf43aebba0b3f603e5e727ef3fb')
  const stages={}
  let ready=0,last=digest(get(search,'seed'))
  while(ready<30&&has(data,'totals-'+(ready+1))){
    const b=++ready,seal=get(search,'closed-'+b),page=get(data,'page-'+b),totals=get(data,'totals-'+b)
    eq([seal.chain,seal.b,seal.hash,seal.phase,totals.phase,totals.chain],
      [last,b,page.proof,page.phase,page.phase,digest(seal)])
    eq(page.hash,digest(get(join(data,String(b)),'labels')))
    last=totals.chain
    stages[page.phase]=totals.summary
  }
  r.refinement={search:health(search,has(search,'summary')),labels:health(data,has(data,'summary')),ready,...stages}
  for(const [k,[key,n]] of Object.entries(jobs))r[k]=panel(dir(k,key),n)
  return r
}
if(import.meta.main)console.log(JSON.stringify(status(),null,2))
