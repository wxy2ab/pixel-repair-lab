// Benchmark frozen retry decisions against the same incumbent per seat.
// The capped comparison charges even the unfinished prefix of a costly
// trial. Its result is not observed and cannot trigger the next query.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {home} from './mistvale-evolution-sequence-source.mjs'
import {history} from './mistvale-evolution-sequence-cycle.mjs'
import {better} from './mistvale-evolution-sequence-learn.mjs'

const revision=version([import.meta.url,'mistvale-evolution-sequence-learn.mjs',
  'mistvale-evolution-sequence-cycle.mjs','mistvale-evolution-campaign-stats.mjs'])
const fixed={team:['team','solo'],solo:['solo','team'],wait:['wait','hunt'],hunt:['hunt','wait']}
const names=[...Object.keys(fixed),'learned']
export function replay(t,name,depth,limit){
  const {results:r,available,order}=t
  const ranking=fixed[name]&&[...new Set([...fixed[name],'hunt','wait','team','solo','pass'])].filter(k=>available[k])
  const used=[]
  let remaining=limit,best='base',partial=null
  let query=!t.x?null:name==='learned'?order.first:ranking[0]
  for(let j=0;j<depth&&query&&remaining>0;j++){
    assert.ok(available[query]&&!used.includes(query))
    const cost=r[query].actions
    assert.ok(Number.isSafeInteger(cost)&&cost>0)
    if(cost>remaining){partial=query;remaining=0;break}
    remaining-=cost
    used.push(query)
    if(better(r[best],r[query]))best=query
    if(!j)query=name==='learned'?(best==='base'?order.miss:order.hit):ranking[1]
  }
  return {best,used,partial,cost:limit-remaining}
}
function search(rows,depth,capped){
  const totals=Object.fromEntries(names.map(k=>[k,{trials:0,partial:0,spent:0,solved:0,polished:0,active:0}]))
  const attempts=rows.map(t=>{
    const results={base:t.results.base}
    const evidence={}
    for(const k of names){
      const q=replay(t,k,depth,capped?1000*t.players:Number.MAX_SAFE_INTEGER)
      evidence[k]=q
      const a=totals[k],win=t.results[q.best]
      results[k]=win
      a.trials+=q.used.length
      a.partial+=Number(!!q.partial)
      a.spent+=q.cost
      a.active+=Number(!!q.cost)
      if(!results.base.win&&win.win)a.solved++
      if(results.base.win&&q.best!=='base')a.polished++
    }
    return {i:t.i,seat:t.seat,players:t.players,results,evidence}
  })
  if(!capped)assert.equal(new Set(Object.values(totals).map(t=>t.trials)).size,1)
  const pairs=report(attempts,['base',...names])
  return {depth,capped,totals,pairs,attempts}
}
export function run(n,verify=false){
  assert.ok(Number.isSafeInteger(n)&&n>=33&&n<=42)
  const data=history(n)
  const plan={revision,n,blocks:data.map(t=>[t.key,digest(t.result)])}
  const key=digest(plan),dir=join(home,'report',key)
  write(dir,'plan',plan,verify)
  const all=data.flatMap(t=>t.rows),arms=['base','hunt','wait','solo','team','learned']
  const summary={key,all:report(all,arms),forward:null,search:[]}
  if(n>33){
    const forward=all.filter(t=>t.index>33)
    summary.forward=report(forward,arms)
    // The secondary panel measures seats where both old and new
    // two-route portfolios have all their preferred actions available.
    const eligible=forward.filter(t=>t.x&&t.available.wait&&t.available.hunt)
    const rest=forward.filter(t=>!eligible.includes(t))
    summary.matched=eligible.length
    summary.remaining=rest.length
    for(const [mode,rows] of [['all',forward],['matched',eligible]]){
      if(!rows.length)continue
      for(const [depth,capped] of [[1,false],[2,false],[2,true]]){
        const matched=mode==='matched'
        // Never drop seats from map resampling. On the restricted panel
        // all policies leave nonmatching seats unchanged.
        const panel=matched?forward.map(t=>eligible.includes(t)?t:{...t,available:{},order:{first:null}}):forward
        const r=search(panel,depth,capped)
        const name=mode+'-'+depth+(capped?'-limited':'-full')
        write(dir,name,r.attempts,verify)
        summary.search.push({mode,name,depth,capped:r.capped,totals:r.totals,pairs:r.pairs,hash:digest(r.attempts)})
      }
    }
  }
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify({key,n,arms:summary.all.all.arms,forward:summary.forward?.all.arms,
    summaries:summary.search.map(t=>[t.name,t.totals.learned])}))
  return summary
}
if(import.meta.main)run(Number(process.argv[2]),process.argv.includes('--verify'))
