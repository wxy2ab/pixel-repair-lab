import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {book as offers} from './mistvale-evolution-ledger-games.mjs'
import {burst} from './mistvale-evolution-ledger-burst.mjs'
import {book as pause} from './mistvale-evolution-truce-games.mjs'
import {frames} from './mistvale-evolution-truce-frames.mjs'
import {id,home} from './mistvale-evolution-toll-games.mjs'
import {records,order,spend,arms} from './mistvale-evolution-toll-learn.mjs'
const revision=version([import.meta.url,...['ledger-games','ledger-burst','truce-games','truce-frames','toll-games',
  'toll-learn'].map(k=>'mistvale-evolution-'+k+'.mjs')])
function catalogue(){
  const f=frames(),sources=[[f.key,f.summary.hash]]
  const db=new Map(f.rows.map(r=>[id(r),{...r,menu:[],outcomes:{}}]))
  function consume(g,round){
    sources.push([g.key,g.summary.hash])
    for(const t of g.rows){
      const s=db.get(id(t))
      assert.deepEqual([s.terrain,s.base],[t.terrain,t.results.base])
      for(const [key,experiment] of Object.entries(t.trials)){
        if(round&&!experiment.p)continue
        const arm=key+(round??'')
        assert.ok(!s.outcomes[arm]&&arms.includes(arm))
        s.outcomes[arm]=t.results[key]
        s.menu.push({arm,round:round??t.point.round})
      }
    }
  }
  for(let n=33;n<=42;n++){consume(offers(n));consume(pause(n))}
  for(const start of [6,7])consume(burst(start),start)
  for(const t of db.values())t.menu.sort((a,b)=>arms.indexOf(a.arm)-arms.indexOf(b.arm))
  assert.equal(db.size,540)
  return {sources,seats:[...db.values()]}
}
function summarize(rows,budget){
  const key='try'+budget
  const all={n:rows.length,played:rows.filter(t=>t.ranked.length>0).length}
  for(const name of ['fixed','past','state']){
    const q=rows.map(t=>t[key][name]),tries=q.flatMap(v=>v.tried)
    const wins=q.filter(t=>t.success).length
    const selected=Object.groupBy(tries,t=>t.arm)
    all[name]={wins,attempts:tries.length,actions:q.reduce((v,t)=>v+t.actions,0),
      changed:tries.filter(t=>t.changed).length,selected:Object.fromEntries(Object.entries(selected)
        .map(([k,v])=>[k,[v.length,v.filter(t=>t.good).length]]))}
  }
  return all
}
export function run(verify=false){
  const {sources,seats}=catalogue()
  const plan={revision,sources,first:33,end:42,arms,budgets:[1,2],split:'previous completed batches only'}
  const key=digest(plan),dir=join(home,'learn',key)
  write(dir,'plan',plan,verify)
  const model=[],rows=[],batches=[]
  for(let n=33;n<=42;n++){
    const current=seats.filter(t=>t.index===n),start=rows.length
    assert.equal(current.length,54)
    const before=digest(model)
    if(n>33)for(const t of current){
      const {base,players}=t
      // Compute all rankings before joining outcomes or training.
      const {ranked,...policy}=order(model,t)
      const results=k=>Object.fromEntries(Object.entries(policy).map(([name,seq])=>[name,spend(seq,t,k)]))
      rows.push({id:id(t),index:n,players,base,ranked,try1:results(1),try2:results(2)})
    }
    model.push(...records(current))
    batches.push({n,before,after:digest(model),trials:model.length,stats:summarize(rows.slice(start),1)})
  }
  const summary={key,hash:digest(rows),model:digest(model),count:model.length,batches,
    budgets:plan.budgets.map(b=>({b,all:summarize(rows,b),rescue:summarize(rows.filter(t=>!t.base.win),b),
      improve:summarize(rows.filter(t=>t.base.win),b),byPlayers:[2,3,4].map(k=>summarize(rows.filter(t=>t.players===k),b))}))}
  for(const [k,v] of Object.entries({rows,model,summary}))write(dir,k,v,verify)
  console.log(key,summary.count)
  for(const g of summary.budgets)for(const name of ['all','rescue','improve']){
    const t=g[name]
    console.log(g.b,name,t.n,t.played,...['fixed','past','state'].map(k=>[t[k].wins,t[k].attempts,t[k].actions]))
  }
  return {dir,summary,rows}
}
if(import.meta.main)run(process.argv.includes('--verify'))
