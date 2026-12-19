// Training-only budget replay. The recorded cost of a branch includes
// every command from turn one. The online player never sees this table.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,setup,ledger} from './mistvale-evolution-compass-games.mjs'
import {readGames} from './mistvale-evolution-circuit-games.mjs'
import {available} from './mistvale-evolution-compass-muster-games.mjs'
import {sequence,location} from './mistvale-evolution-compass-muster-series.mjs'

const revision=version([import.meta.url,...['compass-muster-series','compass-muster-games','circuit-games',
  'compass-games','compass-repertoire'].map(n=>'mistvale-evolution-'+n+'.mjs')])
export const folder=join(home,'options',revision)
const arms=['safer','march','group','muster']
export function merge(r,early,late,deploy,log){
  assert.equal(early.prior,r.link)
  for(const t of [early,late,deploy]){
    assert.equal(r.i,t.i);assert.equal(r.seat,t.seat);assert.equal(r.terrain,t.terrain)
  }
  const base=r.results.staged
  for(const a of [early.results.staged,late.results.keep,deploy.before])assert.deepEqual(a,base)
  const seen=available(log)
  const pivot=log.find(t=>available([t]))
  const options=arms.filter(k=>k==='safer'?early.decision:k==='muster'?seen:late.decision)
  const results={safer:early.results.safer,march:late.results.march,group:late.results.group,muster:deploy.after}
  for(const k of arms)if(!options.includes(k))assert.deepEqual(results[k],base)
  const start={id:r.i+'/'+r.seat,players:r.players,turn:pivot?.round??0,pressure:pivot?.teams[0].press??0,
    cost:base.actions,options}
  return {terrain:r.terrain,players:r.players,start:base.win?null:start,base,results}
}
export function coverage(rows){
  const hit=(r,keys)=>keys.some(k=>r.results[k].win)
  const n=f=>rows.filter(f).length
  const rescued=n(t=>!t.base.win&&hit(t,arms))
  const base=n(t=>t.base.win)
  return {n:rows.length,base,rescued,withAll:base+rescued,unique:Object.fromEntries(arms.map(k=>[
    k,n(t=>!t.base.win&&t.results[k].win&&!hit(t,arms.filter(a=>a!==k)))]))}
}
function book(index){
  const first=join(location,String(index)),s=read(join(first,'summary.json'))
  assert.equal(digest(s),read(join(first,'seal.json')).key)
  const file=join(home,'muster',s.key),a=read(join(file,'summary.json')),moves=read(join(file,'rows.json'))
  assert.equal(digest(a),s.source)
  assert.equal(digest(moves),a.hash)
  const early=readGames(index),db=setup(index),late=ledger(db)
  const rows=db.tasks.map(({r,t},j)=>{
    const {link,log}=packed(t.file)
    assert.equal(link,r.link)
    return merge(r,early.rows[j],late.rows[j],moves[j],log)
  })
  return {key:digest([s,early.summary,late.summary,rows]),rows}
}
export function learn(rows){
  const groups={}
  for(const r of rows)if(r.start)for(const k of r.start.options){
    for(const key of [k,k+'/'+r.players]){
      const t=groups[key]??={n:0,wins:0,actions:0}
      t.n++
      t.wins+=Number(r.results[k].win)
      t.actions+=r.results[k].actions
    }
  }
  return groups
}
export function rate(model,k,n){
  const all=model[k]??{n:0,wins:0,actions:0}
  const group=model[k+'/'+n]??{wins:0,actions:0}
  const global=(all.wins+1)/(all.actions+8000)
  return (group.wins+12000*global)/(group.actions+12000)
}
export function schedule(starts,model,mode,budget,execute){
  assert.ok(['short','previous','all'].includes(mode))
  assert.ok(Number.isSafeInteger(budget)&&budget>0)
  const done=new Set(),tried=new Set(),queue=[]
  for(const {id,players,cost,options} of starts){
    assert.ok(!tried.has(id))
    tried.add(id)
    for(const arm of options){
      if(mode==='previous'&&arm==='muster')continue
      const value=mode==='short'?1/cost:rate(model,arm,players)
      queue.push({id,arm,value,cost})
    }
  }
  tried.clear()
  let used=0
  const log=[]
  for(const q of queue.sort((a,b)=>b.value-a.value||a.cost-b.cost)){
    if(used===budget)break
    if(done.has(q.id))continue
    const {actions,win,finished}=execute(q,budget-used)
    assert.ok(Number.isSafeInteger(actions)&&actions>0&&actions<=budget-used)
    used+=actions
    assert.ok(typeof win==='boolean'&&typeof finished==='boolean'&&(finished||!win&&used===budget))
    if(win)done.add(q.id)
    log.push({...q,actions,win,used,finished,retry:tried.has(q.id)})
    tried.add(q.id)
  }
  return {mode,budget,used,wins:done.size,attempts:log.filter(t=>t.finished).length,
    retries:log.filter(t=>t.finished&&t.retry).length,log}
}
export function compare(rows,model){
  const todo=rows.filter(t=>t.start)
  const responses=new Map(todo.map(t=>[t.start.id,t.results]))
  const answer=({id,arm},left)=>{
    const {actions,win}=responses.get(id)[arm]
    return actions>left?{actions:left,finished:false,win:false}:{actions,finished:true,win}
  }
  return [10000,25000,50000].flatMap(n=>['short','previous','all'].map(k=>
    schedule(todo.map(t=>t.start),model,k,n,answer)))
}
export async function run({count=2,verify=false,follow=false}={}){
  assert.ok(Number.isInteger(count)&&count>0&&count<=sequence.length)
  const previous=[],history=[],end=Date.now()+86400000
  for(const index of sequence.slice(0,count)){
    const dir=join(folder,String(index)),locked=verify||existsSync(join(dir,'seal.json'))
    const model=learn(previous),plan={index,revision,history:history.slice(),model}
    write(dir,'plan',plan,locked)
    while(!existsSync(join(location,String(index),'seal.json'))){
      assert.ok(!locked&&follow&&Date.now()<end,'Wait for native outcome verification')
      await delay(30000)
    }
    const {key,rows}=book(index)
    const terrains=new Set(previous.map(t=>t.terrain))
    assert.ok(rows.every(t=>!terrains.has(t.terrain)))
    const runs=history.length?compare(rows,model):[]
    const sample=rows.map(t=>({id:t.start?.id??null,players:t.players,terrain:t.terrain,
      base:t.base.win,successful:t.start?.options.filter(k=>t.results[k].win)??[]}))
    history.push(key)
    previous.push(...rows)
    const summary={index,source:key,plan:digest(plan),traces:digest(runs),sample:digest(sample),
      batch:coverage(rows),all:coverage(previous),byPlayers:Object.fromEntries([2,3,4].map(n=>[
        n,coverage(rows.filter(t=>t.players===n))])),budget:runs.map(({log,...t})=>t)}
    write(dir,'runs',runs,locked)
    write(dir,'rows',sample,locked)
    write(dir,'summary',summary,locked)
    write(dir,'seal',{key:digest(summary)},locked)
    console.log(JSON.stringify({dir,index,batch:summary.batch,all:summary.all,wins:runs.map(t=>t.wins)}))
  }
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{count:{type:'string'},follow:{type:'boolean'},verify:{type:'boolean'}}})
  await run({...v,count:Number(v.count??2)})
}
