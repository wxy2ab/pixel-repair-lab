// Post-hoc cost and execution diagnostics only. Never feed these fixed
// arm summaries back into the stored deployment or the earlier forecasts.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {get,save,home,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {arms} from './mistvale-evolution-inlet-tide-ground-policy.mjs'
import {data,root as fit} from './mistvale-evolution-inlet-tide-ground-fit.mjs'

const source='fee779ed84c66bb7543b36bc1ad719ca04cb05eaa6eea2d4ce9462ed9471f19d'
const previous=join(home,'../inlet-ground-transfer/series',source)
const count=(xs,f)=>xs.filter(f).length
export function compare(rows,a,b){
  const wins=(t,k)=>t.outcomes[k].win
  const ids=xs=>xs.map(t=>[t.i,t.seat])
  const same=rows.filter(t=>digest(t.commands[a].command)===digest(t.commands[b].command))
  const first=t=>wins(t,a)&&!wins(t,b)
  const second=t=>wins(t,b)&&!wins(t,a)
  return {a,b,n:rows.length,sameFirst:same.length,flipAfterSame:count(same,t=>first(t)||second(t)),
    onlyFirst:ids(rows.filter(first)),onlySecond:ids(rows.filter(second))}
}
function group(rows,archive){
  const summary={}
  for(const a of ['base',...arms]){
    const z=rows.map(t=>archive.get(t.i).rows.find(u=>u.arm===a))
    summary[a]={wins:count(z,t=>t.y.win),timeout:count(z,t=>t.y.timeout),
      gained:count(rows,t=>!t.outcomes.base.win&&t.outcomes[a].win),lost:count(rows,t=>t.outcomes.base.win&&!t.outcomes[a].win),
      purchased:count(z,t=>t.purchases.length>0),screened:count(z,t=>t.screen>0),
      ordersRejected:z.reduce((n,t)=>n+t.reservations,0)}
  }
  return {n:rows.length,summary,guild:compare(rows,'guild-picket','guild-release'),
    line:compare(rows,'line-picket','line-release'),release:compare(rows,'line-release','guild-release'),
    spaceBlocked:count(rows,t=>!t.x.slots),exposed:count(rows,t=>t.x.exposed),nearbyFoes:count(rows,t=>t.x.threats),
    contact:count(rows,t=>t.x.contact),interrupted:count(rows,t=>t.outcomes.base.timeout)}
}
export function run(verify=false){
  const rows=data(),summary=get(fit,'summary'),forward=get(fit,'forward'),archive=new Map()
  assert.equal(summary.picks.forward,digest(forward))
  let chain=source
  for(const t of rows){
    const seal=get(previous,'sealed-'+t.n),q=seal.page
    assert.deepEqual([q.i,q.seat,q.chain],[t.i,t.seat,chain])
    for(const a of q.rows)assert.deepEqual(a.y,t.outcomes[a.arm])
    archive.set(t.i,q)
    chain=digest(seal)
  }
  assert.equal(chain,get(previous,'summary').chain)
  const calls=rows.flatMap((t,j)=>{
    const q=forward[j],k=q.routes.guarded.live
    assert.deepEqual([t.i,t.seat],[q.i,q.seat])
    if(k==='base')return []
    return [{i:t.i,seat:t.seat,group:t.group,arm:k,baseline:t.outcomes.base.win,chosen:t.outcomes[k].win}]
  })
  const spec={usage:'retrospective only',split:'search',chain,fit:digest(summary),
    revision:digest(readFileSync(new URL(import.meta.url),'utf8').replaceAll('\r\n','\n'))}
  const folder=join(home,'../inlet-tide-ground','contrast',digest(spec))
  const report={spec,calls,open:group(rows.filter(t=>!t.x.limited),archive),limited:group(rows.filter(t=>t.x.limited),archive)}
  save(folder,'summary',report,verify)
  console.log(folder,digest(report))
}
if(import.meta.main)run(process.argv.includes('--verify'))
