// Reconstruct both comparisons from the frozen receipts. Selected
// failure strata stay separate from unselected, complete board rotations.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {evaluate} from './mistvale-evolution-tideline-rank.mjs'
import {home} from './mistvale-evolution-tideline-base.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'

const cycle='72ca5ed9e26bee499364e4e0c2335fa36e1e9f4d8c1eb70cadaa8151766118b2'
const initial='1d6909d325f7e239ad8388ac909bdbfeb5cb0ee862389115cb34abca705e3aed'
const unlock='da136dba7c54318a7f8d6a9c00a3c4a989c2ae191cf39927864978d654714c05'
const follow='87f2b7e9ca3aae1c29912db8ff80dcaf8f7262cf8ca057711789794f879cd1e0'
const names=['base','guild','line']
const count=(ts,f)=>ts.filter(f).length
function read(source,k){
  const d=join(home,source,k),p=get(d,'plan'),rows=get(d,'rows'),s=get(d,'summary')
  assert.deepEqual([digest(p),p.split,s.key,s.hash],[k,'search',k,digest(rows)])
  return {d,p,rows}
}
function comparison(xs){
  const rows=xs.map(t=>({i:t.i,players:t.players,seat:t.seat,
    results:Object.fromEntries(['fixed','learned'].map(k=>[k,{win:t[k].gain,hash:t[k].best.hash,timeout:false}]))}))
  return report(rows,['fixed','learned']).all.pairs.learnedVsFixed
}
function ranking(){
  const {d,p,rows}=read('cycle',cycle),first=get(d,'validation')
  assert.equal(digest(first),p.validation)
  for(const [ts,name] of [[first,'initial'],[rows,'model']]){
    const model=get(d,name)
    assert.equal(digest(model),p[name])
    assert.ok(Math.max(...model.data.map(t=>t.index))<Math.min(...ts.map(t=>t.index)))
    for(const row of ts)for(const k of ['fixed','learned']){
      const r=evaluate(model,row,a=>row.results[a],k==='learned')
      assert.deepEqual(r,row[k])
    }
  }
  return {validation:comparison(first),fresh:comparison(rows),pooled:comparison([...first,...rows])}
}
function economic(csv){
  const a=read('compare',initial),b=read('unlock',unlock),c=read('compare',follow)
  assert.equal(b.p.parent,initial)
  assert.equal(c.p.ref,a.p.ref)
  const seen=new Set(a.p.maps.map(m=>m.terrain))
  assert.ok(c.p.maps.every(m=>!seen.has(m.terrain)))
  const paired=[]
  for(const t of c.rows){
    const map=c.p.maps.find(m=>m.i===t.i)
    const r={...t,activated:null,interventions:{}}
    for(const arm of names.slice(1)){
      const {one,link}=verified(c.d,follow,map,t.seat,arm)
      assert.equal(link,t.links[arm])
      const trigger=one.observations.find(e=>e.value.round===5&&'activate' in e.value)
      const active=trigger?.value.activate??false
      if(r.activated===null)r.activated=active
      assert.equal(r.activated,active)
      const orders=one.orders[t.seat]
      if(!active)assert.deepEqual(t.results[arm],t.results.base)
      r.interventions[arm]={cleared:count(orders,x=>x.stage==='command/clear'),hired:count(orders,x=>['hireHero','recruit'].includes(x.action.kind))}
    }
    paired.push(r)
  }
  const resumed=a.rows.map(t=>{
    const results={...t.results}
    for(const row of b.rows.filter(x=>x.i===t.i&&x.seat===t.seat)){
      assert.deepEqual(results[row.arm],row.base)
      results[row.arm]=row.result
    }
    return {...t,results}
  })
  const blocked=paired.filter(t=>t.activated)
  for(const t of paired){
    const {base,guild,line}=t.results
    csv.push([t.index,t.i,t.seat,t.mode,+t.activated,+base.win,+guild.win,+line.win,
      ...['guild','line'].flatMap(a=>[t.interventions[a].cleared,t.interventions[a].hired,+t.results[a].timeout])])
  }
  return {discoveryBranchOnly:report(resumed,names).all,replication:report(paired,names).all,
    activated:blocked.length,coverage:count(paired,r=>names.some(a=>r.results[a].win)),
    subset:Object.fromEntries(names.map(a=>[a,{wins:count(blocked,r=>r.results[a].win),
      changed:count(blocked,r=>r.results[a].hash!==r.results.base.hash),
      hires:count(blocked,r=>r.interventions[a]?.hired),cleared:count(blocked,r=>r.interventions[a]?.cleared)}]))}
}
if(import.meta.main){
  const verify=process.argv.includes('--verify')
  const plan={cycle,initial,unlock,follow,revision:version([...sources('mistvale-evolution-tideline-review.mjs')])}
  const key=digest(plan),dir=join(home,'review',key)
  const csv=[['batch','map','seat','mode','blocked','base','guild','line','guildMoves','heroes','guildTimeout','lineMoves','recruits','lineTimeout']]
  const improvement=ranking(),purchase=economic(csv)
  write(dir,'plan',plan,verify)
  const summary={key,improvement,purchase,csv:table(dir,'replication',csv,verify)}
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify({key,improvement:improvement.fresh,activated:purchase.activated,summary:purchase.subset,coverage:purchase.coverage}))
}
