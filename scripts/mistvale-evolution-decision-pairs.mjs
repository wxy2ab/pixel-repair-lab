// Match the decision itself, not merely the same map. Require equal
// command offsets and a different first substitute. All later moves are
// the autonomous continuations already checked by race-data.
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {load,dir} from './mistvale-evolution-decision-data.mjs'
import {setup,block} from './mistvale-evolution-horizon-games.mjs'
import {setup as forks} from './mistvale-evolution-fork-panel.mjs'

export const groups=[['once/formation','once/hero'],['line','hire'],['hold','support'],['growth','reserve']]
export function pairs(verify=false){
  const {rows,info}=load(),db=setup(true)
  const multi=Array.from({length:24},(_,j)=>block(j,db).rows).flat()
  const single=[0,1].flatMap(index=>{
    const source=forks('search-'+index,true)
    return Array.from({length:4},(_,j)=>{
      const b=read(join(source.dir,'block-'+j+'.json'))
      assert.equal(b.key,source.key)
      assert.equal(b.hash,digest(b.rows))
      return b.rows
    }).flat()
  })
  const tables=groups.map(([a,b])=>{
    let sameFirst=0
    const items=[]
    for(const [j,{id,seat,q,states,trials,terrain}] of rows.entries()){
      const left=q.options[a],right=q.options[b]
      if(!left||left.offset!==right?.offset)continue
      const {offset,round}=left
      assert.equal(round,right.round)
      const {players,original}=q
      const row=a.startsWith('once/')?single[j]:multi[j]
      assert.deepEqual([row.i,row.seat,row.original],[Number(id.slice(6)),seat,original])
      const option=arm=>{
        const result=trials[arm].result
        if(arm.startsWith('once/')){
          const name=arm.slice(5)
          const c=row.cases.find(t=>t.point.offset===offset&&t.point.options[name])
          assert.equal(c.results[name].hash,result.hash)
          const {point}=c
          return {result,original:point.original,changes:[{round,offset,action:point.options[name][0],
            features:point.features[name]}]}
        }
        const {hash,changes}=row.results[arm]
        assert.equal(hash,result.hash)
        assert.equal(changes[0].offset,offset)
        return {result,original:changes[0].original,changes}
      }
      const first=option(a),second=option(b)
      assert.deepEqual(first.original,second.original)
      if(digest(first.changes[0].action)===digest(second.changes[0].action)){
        sameFirst++
        continue
      }
      items.push({id,terrain,seat,players,round,offset,before:states[offset],
        original,[a]:first,[b]:second})
    }
    const count=(list,f)=>list.filter(t=>f(t[a].result,t[b].result,t.original)).length
    const stats=list=>({n:list.length,original:count(list,(x,y,z)=>z.win),
      first:count(list,x=>x.win),second:count(list,(x,y)=>y.win),
      onlyFirst:count(list,(x,y)=>x.win&&!y.win),onlySecond:count(list,(x,y)=>!x.win&&y.win)})
    const availableFire=stats(items.filter(t=>t.before.shots>0))
    return {a,b,sameFirst,all:stats(items),availableFire,items}
  })
  const result={source:digest(info),tables}
  write(dir,'matched',result,verify)
  console.log(JSON.stringify({dir,tables:tables.map(({items,...summary})=>summary)}))
  return result
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'}}})
  pairs(v.verify)
}
