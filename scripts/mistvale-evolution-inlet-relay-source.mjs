// Fixed upstream identity. No input path or split can be supplied by the CLI.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {get,home,grid,paired,digest,stage} from './mistvale-evolution-inlet-purse-data.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {terms,predict} from './mistvale-evolution-inlet-purse-frozen.mjs'
import {menu,observe,validateMaps} from './mistvale-evolution-inlet-relay-model.mjs'

const purseKey='57c769399ac429ab8e7f6b81e570ce58b18c06b965f3233fc45408e8ca0d8428'
const variety='07bb9bea9c3973cd3d12dfb277e82bef8cc7b6458ba53d017a187b72ca11c1dc'
const queueKey='a4cd740172463ff7d3617e9d158724dd3191932350a8332f4c955869c66ed732'
const source=join(home,'purse',purseKey),raw=join(home,'variety',variety)
const exists=(d,k)=>existsSync(join(d,k+'.json'))
export function through(){
  let n=183
  while(n<210&&[grid,paired,source].every(d=>exists(d,'batch-'+(n+1)))&&exists(source,'ready-'+(n+2)))n++
  return n
}
function ready(index,chain){
  const receipt=get(source,'ready-'+index),dir=join(source,String(index),receipt.key)
  const plan=get(dir,'plan'),heads=get(dir,'heads')
  assert.deepEqual([digest(plan),plan.revision,plan.index,plan.chain,plan.model,plan.split,plan.primary,receipt],
    [receipt.key,purseKey,index,chain,digest(heads),'search','mixed',{key:receipt.key,model:plan.model,chain}])
  const {quota,army}=heads.models
  return {heads:{quota,army},receipt,dir}
}
function seed(end,header){
  const history=[],maps=[]
  let chain=purseKey,prior=ready(184,chain)
  for(let index=184;index<=end;index++){
    const {data,seal,stamp,config,maps:byId}=stage(index)
    const b=get(source,'batch-'+index),ts=get(prior.dir,'rows')
    assert.deepEqual([b.index,b.key,b.hash,b.seal,b.stamp,ts.length,byId.size,config.engine,config.opponent],
      [index,prior.receipt.key,digest(ts),seal,stamp,72,36,header.config.engine,header.config.opponent])
    if(index<=197)assert.deepEqual(header.old[index-184],stamp)
    const src=join(grid,String(index),stamp.grid)
    const rows=get(src,'rows'),plan=get(src,'plan')
    assert.deepEqual([digest(plan),digest(rows),rows.map(t=>[t.i,t.seat,t.group])],
      [stamp.grid,stamp.hash,plan.tasks.map(t=>[t.i,t.seat,t.group])])
    let limited=0
    for(const [i,rs] of Map.groupBy(rows,t=>t.i)){
      const m=byId.get(i),x=terms(m.config)
      maps.push(m)
      const choices=rs.map(({index:batch,group,players,seat,results})=>{
        assert.deepEqual([batch,group,players],[index,domain(m.config),m.players])
        if(!x.actions)return null // No primary label. Open training uses the full panel.
        const t=ts[limited],pair=data[limited++]
        const choice=predict(prior.heads,x,m.config.victory,m.config.races[seat])
        assert.deepEqual([t.i,t.seat,t.results,t.a.mixed,pair.i,pair.seat],[i,seat,results,choice,i,seat])
        for(const k of Object.keys(x))assert.equal(x[k],t.invest[k])
        return choice
      })
      history.push(observe(m,rs,index,choices))
    }
    assert.equal(limited,72)
    chain=digest(b)
    prior=ready(index+1,chain)
  }
  assert.equal(history.length,36*(end-183))
  return {history,maps,heads:prior.heads,receipt:prior.receipt}
}
export function inputs(end=210){
  assert.ok(Number.isInteger(end)&&end>=197&&end<=210&&through()>=end)
  const q=get(join(home,'..','inlet-variety-bank'),'manifest')
  const bank=get(join(home,'..','inlet-continuation-bank'),'manifest'),header=get(raw,'plan')
  assert.deepEqual([digest(q),digest(bank),q.split,bank.split,header.bank,header.split,header.revision,header.old.length],
    [queueKey,q.source,'search','search',queueKey,'search',variety,14])
  const pending=new Map(bank.maps.map(m=>[m.i,m]))
  const queue=q.queue.map(({i,index})=>{
    const m=pending.get(i)
    assert.ok(m&&m.index===index&&index>=211&&index<=240)
    pending.delete(i)
    return m
  })
  const limited=queue.filter(m=>m.config.townLimits?.actions)
  const count=ms=>ms.reduce((n,m)=>n+m.seats.length,0)
  assert.deepEqual([pending.size,bank.maps.length,queue.length,count(queue),limited.length,count(limited)],
    [0,1080,1080,3240,720,2160])
  const {history,maps,heads,receipt}=seed(end,header)
  validateMaps([...maps,...queue])
  const provenance={end,receipt,queueKey,upstream:digest(header),variety,split:'search'}
  return {queue,history,heads,provenance,
    started:j=>existsSync(join(raw,String(queue[j].i)))||exists(raw,'map-'+(j+1)),
    sealed:j=>exists(raw,'map-'+(j+1)),
    read(j,chain){
      const m=queue[j],dir=join(raw,String(m.i)),s=get(raw,'map-'+(j+1))
      const plan=get(dir,'plan'),rows=get(dir,'rows'),g=domain(m.config)
      assert.deepEqual([s.j,s.i,s.chain,digest(plan),digest(rows),plan.chain,plan.split,plan.map,plan.group],
        [j,m.i,chain,s.key,s.hash,chain,'search',m,g])
      assert.deepEqual([...plan.model.order].sort(),menu(g).sort())
      assert.equal(plan.model.player,plan.model.order[0])
      return {rows,original:plan.model.player,upstream:digest(s)}
    }}
}
