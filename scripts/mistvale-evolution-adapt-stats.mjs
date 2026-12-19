// Compare alternate continuations per seat, including all defeats.
// Freeze the whole map batch before admitting a single label from it.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {history} from './mistvale-evolution-sequence-cycle.mjs'
import {book} from './mistvale-evolution-sequence-games.mjs'
import {replay} from './mistvale-evolution-sequence-report.mjs'
import {routes,scene,update,commit} from './mistvale-evolution-adapt-memory.mjs'
export const home=join(root,'training/mistvale/evolution/adapt')
const revision=version([import.meta.url,...['adapt-memory','sequence-report','sequence-cycle',
  'sequence-games','sequence-learn','pivot-source'].map(k=>'mistvale-evolution-'+k+'.mjs')])
function batch(block){
  const {db}=book(block.n)
  const dir=join(home,'../detach/cycle',db.rows[0].cycle)
  const past=get(dir,'rows')
  assert.equal(digest(get(dir,'plan')),db.rows[0].cycle)
  assert.equal(digest(past),get(dir,'summary').hash)
  return block.rows.map((t,j)=>{
    const {players,seat,i,index,terrain}=t
    const a=past[j],b=db.rows[j]
    assert.deepEqual([a.players,a.seat,a.i,a.terrain,a.results.staged],[players,seat,i,terrain,t.results.base])
    assert.deepEqual([b.i,b.seat,b.cycle],[i,seat,db.rows[0].cycle])
    const {flank,pressure}=a.results
    const available={...t.available,pressure:true,flank:!!flank}
    const results={...t.results,pressure,...(flank?{flank}:{})}
    const fields=scene(b.point?.proposal,b.team,players,a.cap)
    return {index,i,seat,players,terrain,scene:fields,available,results}
  })
}
export function count(rows){
  const counts={}
  for(const t of rows){
    for(const field of ['all',...Object.entries(t.scene).map(([k,v])=>k+'='+v)]){
      const cell=counts[field]??={}
      for(const k of ['base',...routes]){
        if(k!=='base'&&!t.available[k])continue
        const c=cell[k]??={n:0,won:0,lost:0,timeout:0,flipped:0,dropped:0,changed:0}
        const a=t.results.base,b=t.results[k]
        c.n++;c.won+=+b.win;c.lost+=+(!b.win&&!b.timeout);c.timeout+=+b.timeout
        c.flipped+=+(!a.win&&b.win);c.dropped+=+(a.win&&!b.win);c.changed+=+(a.hash!==b.hash)
      }
    }
  }
  return counts
}
export function compare(rows,depth,capped){
  const out={}
  for(const t of rows){
    const seen=new Set()
    for(const k of [...routes,'empirical']){
      const fixed=[...new Set([k,...routes])].filter(a=>t.available[a])
      const order=k==='empirical'?t.order:{first:fixed[0],miss:fixed[1]??null,hit:fixed[1]??null}
      const {best,cost,used,partial}=replay({...t,x:true,order},'learned',depth,capped?1000*t.players:Number.MAX_SAFE_INTEGER)
      const a=out[k]??={rescued:0,polished:0,spent:0,attempts:0,partial:0}
      if(best!=='base')a[t.results.base.win?'polished':'rescued']++
      a.spent+=cost;a.attempts+=used.length;a.partial+=+!!partial
      seen.add(used.length)
    }
    if(!capped)assert.equal(seen.size,1)
  }
  return out
}
export function run(end=38,verify=false){
  const blocks=history(end),rows=[],model={},groups=[],maps=new Set()
  const plan={revision,end,blocks:blocks.map(t=>[t.key,digest(t.result)])}
  const key=digest(plan),dir=join(home,'evidence',key)
  write(dir,'plan',plan,verify)
  for(const block of blocks){
    const cases=batch(block)
    for(const terrain of new Set(cases.map(t=>t.terrain))){assert.ok(!maps.has(terrain));maps.add(terrain)}
    const before=digest(model)
    const frozen=cases.map(t=>({...t,order:commit(model,t)}))
    update(model,cases)
    groups.push({n:block.n,before,after:digest(model),choices:digest(frozen.map(t=>t.order))})
    rows.push(...frozen)
  }
  const forward=rows.filter(t=>t.index>33)
  const counts=count(rows)
  const metrics={one:compare(forward,1,false),two:compare(forward,2,false),limited:compare(forward,2,true)}
  const summary={key,groups,maps:maps.size,seats:rows.length,forward:forward.length,hash:digest(rows),counts,metrics}
  for(const [name,data] of Object.entries({rows,model,summary}))write(dir,name,data,verify)
  console.log(JSON.stringify({key,all:counts.all,metrics}))
  return {key,model,rows,summary}
}
if(import.meta.main)run(Number(process.argv[2]??38),process.argv.includes('--verify'))
