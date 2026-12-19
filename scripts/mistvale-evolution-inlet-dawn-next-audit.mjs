// Replay-only diagnosis. Do not feed any future positions or damage into a policy.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {home} from './mistvale-evolution-tideline-base.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
const root=join(home,'../inlet-dawn')
const keys=['ee84138673e2a2fe7a09093fa4054ce5c7a6587242948635bd01db6675225718','f878bb5628af7be4090866b25da859a6b7734f890f4cf0f92be46d49d28bc0f7']
const sources=keys.map(key=>{
  const dir=join(root,key),source=get(dir,'plan'),records=get(dir,'rows')
  const hash=digest(records)
  assert.deepEqual([digest(source),get(dir,'summary').hash,source.map.config.fog],[key,hash,'off'])
  return {key,dir,source,records,hash}
})
const plan={sources:sources.map(({key,hash})=>({key,hash})),revision:version([import.meta.url]),split:'search'}
const key=digest(plan),dir=join(root,'audit',key)
const rows=sources.flatMap(({key,dir,source,records})=>records[0].paid.map(t=>{
  const {map,seat}=source,{link,one,receipt}=verified(dir,key,map,seat,t.arm)
  assert.deepEqual([t.link,t.result.hash,t.result.actions,t.result.win,one.data.repairs],[link,receipt.hash,receipt.n,false,[]])
  const g=open(map.config),hits=[],received=[]
  try{
    for(const [k,r,a] of one.data.trace){
      g.act(a)
      if(a.kind!=='attack')continue
      const hp=g.view().units.find(u=>u.id===a.target)?.hp??0
      if(k===seat&&a.target===6)hits.push({round:r,id:a.id,hp})
      if(a.target===t.report.lord)received.push({round:r,id:a.id,hp,seat:k})
    }
  }finally{g.dispose()}
  assert.deepEqual(received,t.report.incoming.map(e=>({round:e.round,id:e.attacker,hp:e.left,seat:e.actor})))
  assert.equal(received.at(-1).hp,0)
  return {key,arm:t.arm,link,hash:receipt.hash,n:receipt.n,hits,received,
    intercepted:hits.some(a=>!a.hp),first:received[0].id,last:received.at(-1).id,death:received.at(-1).round}
}))
assert.equal(new Set(rows.map(t=>t.hash)).size,16)
const dist=k=>Object.fromEntries(Object.entries(Object.groupBy(rows,t=>t[k])).map(([id,xs])=>[id,xs.length]))
const summary={key,hash:digest(rows),trials:rows.length,commands:rows.reduce((n,t)=>n+t.n,0),
  attempted:rows.filter(t=>t.hits.length).length,intercepted:rows.filter(t=>t.intercepted).length,
  first:dist('first'),last:dist('last'),death:dist('death')}
for(const [k,v] of Object.entries({plan,rows,summary}))write(dir,k,v,process.argv.includes('--verify'))
console.log(JSON.stringify(summary))
