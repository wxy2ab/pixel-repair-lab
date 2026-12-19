import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {home,book} from './mistvale-evolution-truce-games.mjs'
import {better} from './mistvale-evolution-sequence-learn.mjs'
import {schedule,visible} from './mistvale-evolution-truce-pool.mjs'
const revision=version([import.meta.url,...['truce-games','truce-pool','sequence-learn','concert-cycle','concert-rank']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
const prior='4d527887eab2c3e1a7b27b3a530f3b1ac10cbc0862ca8ba4e9ae28cd5108b521'
function archive(path,key){
  const dir=join(home,'..',path,key),plan=get(dir,'plan'),s=get(dir,'summary'),rows=get(dir,'rows')
  assert.equal(digest(plan),key)
  assert.equal(s.key,key)
  assert.equal(digest(rows),s.hash)
  return {dir,plan,s,rows}
}
const id=t=>t.i+'/'+t.seat
const index=rows=>new Map(rows.map(t=>[id(t),t]))
function combine(t,old,form,watch,fork,strategies){
  const base=t.results.base
  assert.deepEqual([old.base,old.won,old.players],[base.actions,base.win,t.players])
  const results={...t.results,form:form.results.form,regroup:form.results.pass,watch:watch?.results.watch}
  for(const u of [form,watch,fork])if(u)assert.deepEqual([u.terrain,u.results.base],[t.terrain,base])
  const paths=[base.hash],trials={}
  function append(name,r){
    assert.ok(r?.hash&&r.actions>0)
    if(!paths.includes(r.hash))paths.push(r.hash)
    trials[name]={cost:r.actions,hit:better(base,r),path:paths.indexOf(r.hash)}
  }
  for(const name of strategies)if(old.trials[name])append(name,results[name])
  assert.deepEqual(trials,old.trials)
  const p=fork?.point?.proposal
  const scene={...old.scene,commit:p?.kind??'none',
    reserve:!p?'none':p.stored.potion?'potion':p.gold>=15?'cash':'spent',
    exposure:!p?'none':p.threat>0?'direct':p.cover>0?'guard':'other'}
  if(p){
    append('protect',fork.results.shield)
    append('defer',fork.results.wait)
  }
  return {scene,players:t.players,base:base.actions,won:base.win,trials}
}
function accumulate(out,source){
  for(const [k,v] of Object.entries(source))out[k]=(out[k]??0)+v
}
const modes=['fixed','roundRobin','allocatedTwo','allocated','originalPool']
export function experiment(end,verify=false){
  assert.ok(Number.isInteger(end)&&end>=34&&end<=42)
  const old=archive('concert/cycle',prior),m=get(old.dir,'model')
  assert.equal(digest(m),old.s.model)
  const raw=archive('adapt/evidence',old.plan.source)
  const rows=[],history=[],sources=[],totals={rescue:{},improve:{}},batches=[]
  const order=[...new Set(['wait','pressure',...m.strategies,'protect','defer'])]
  const mapped=new Set()
  for(let n=33;n<=end;n++){
    const p=old.plan.schedules.find(t=>t.n===n)
    const forms=index(archive('concert/games',p.source).rows)
    const watch=index(p.watch?archive('concert/watch',p.watch).rows:[])
    const g=book(n),fork=index(g.rows)
    const block=raw.rows.filter(t=>t.index===n)
    assert.equal(block.length,54)
    for(const hash of new Set(block.map(t=>t.terrain))){assert.ok(!mapped.has(hash));mapped.add(hash)}
    assert.equal(digest(m.memory.slice(0,history.length)),p.before)
    const current=block.map((t,j)=>{
      const key=id(t)
      assert.equal(fork.has(key),t.players>2)
      const old=m.memory[history.length+j]
      return {key,old,row:combine(t,old,forms.get(key),watch.get(key),fork.get(key),m.strategies)}
    })
    sources.push([n,g.key,g.summary.hash,digest(history)])
    if(n>33)for(const target of ['rescue','improve']){
      const group=current.filter(t=>t.row.won===(target==='improve'))
      // Order seats without using their result costs or any retry labels.
      const tickets=new Map(group.map(t=>[t.key,digest(['order-v1',t.key])]))
      group.sort((a,b)=>tickets.get(a.key).localeCompare(tickets.get(b.key)))
      const budget=group.reduce((s,t)=>s+600*t.row.players,0)
      const sums={}
      for(const mode of modes){
        const original=mode==='originalPool'
        const games=group.map(t=>original?t.old:t.row)
        const priorData=original?m.memory.slice(0,history.length):history
        const play=(j,name,left)=>{
          const r=games[j].trials[name]
          return r.cost<=left?r:null
        }
        const result=schedule(games.map(visible),priorData,budget,{
          pooled:mode!=='fixed'&&mode!=='roundRobin',depth:mode==='allocatedTwo'?2:4,
          fixed:mode==='fixed'?order:null},play)
        const {seats,totals:sum}=result
        sums[mode]=sum
        assert.ok(sum.spent<=budget)
        accumulate(totals[target][mode]??={},sum)
        for(const s of seats)rows.push({n,mode,target,key:group[s.id].key,...s})
      }
      batches.push({n,target,sums})
    }
    history.push(...current.map(t=>t.row))
  }
  const plan={revision,prior,sources,end,order,commandsPerPlayer:600,modes}
  const key=digest(plan),dir=join(home,'pool',key)
  const summary={key,totals,batches,hash:digest(rows),model:digest(history)}
  for(const [k,val] of Object.entries({plan,model:history,rows,summary}))write(dir,k,val,verify)
  console.log(JSON.stringify({key,metrics:Object.fromEntries(Object.entries(totals).map(([k,v])=>
    [k,Object.entries(v).map(([m,t])=>[m,t.hits,t.spent,t.attempted,t.duplicate])]))}))
  return {key,dir,summary}
}
if(import.meta.main)experiment(Number(process.argv[2]),process.argv.includes('--verify'))
