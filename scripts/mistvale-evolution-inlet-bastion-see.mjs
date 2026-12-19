import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {home,get,grid,stage,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {relations} from './mistvale-evolution-inlet-bastion-field.mjs'
const revision=version([...sources('mistvale-evolution-inlet-bastion-see.mjs')])
export const root=join(home,'bastion-see',revision)
export function extract(M,mask,map,data){
  const game=open(map.config)
  const rows=map.seats.map(seat=>({i:map.i,seat,start:null,draft:null}))
  try{
    assert.deepEqual([game.s.rng>>>0,digest(M.mapOf(game.view()).tiles),data.repairs],[data.combat,map.terrain,[]])
    const seen=new Set()
    for(const [offset,[k,r,a]] of data.trace.entries()){
      if(r>5)break
      assert.deepEqual([game.side,game.s.round],[k,r])
      const tag=r+'/'+k
      if((r===1||r===5)&&!seen.has(tag)){
        seen.add(tag)
        const v=game.view()
        v.config.seed=0
        const obs=mask.wrap(live=>({next:()=>relations(M,live)}))(v).next(v)
        if(r===1){assert.ok(obs);rows[k].start=obs}
        else rows[k].draft={x:obs,offset,prefix:digest(data.trace.slice(0,offset))}
        if(seen.size===map.players*2)break
      }
      assert.ok(game.act(a))
    }
    return rows
  }finally{game.dispose()}
}
function batch(index,M,mask,input){
  const dir=join(grid,String(index),input.stamp.grid)
  const current={plan:get(dir,'plan'),rows:get(dir,'rows'),dir,grid:input.stamp.grid}
  const out=[]
  for(const [i,group] of Map.groupBy(input.data,t=>t.i)){
    const map=input.maps.get(i),j=current.rows.findIndex(t=>t.i===i)
    const item=artifact(current,j,'base')
    for(const t of group)assert.deepEqual(t.results.base,terminal(item.one.data,t.seat))
    out.push(...extract(M,mask,map,item.one.data))
  }
  assert.equal(out.length,72)
  return out
}
export function run(last,verify){
  assert.ok(Number.isInteger(last)&&last>=184&&last<=210)
  const release=lock(root),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const plan={revision,split:'search',from:184,to:210,trainEnd:200,selectEnd:204}
    save(root,'plan',plan,verify)
    const pages=[]
    console.log(root)
    for(let index=184;index<=last;index++){
      const name='batch-'+index,input=stage(index),done=existsSync(join(root,name+'.json'))
      const rows=done&&!verify?get(root,name).rows:batch(index,M,mask,input)
      const page={revision,index,grid:input.stamp,paired:input.seal,hash:digest(rows),rows}
      save(root,name,page,done||verify)
      pages.push(digest(page))
      console.log(JSON.stringify({index,n:rows.length,draft:rows.filter(t=>t.draft?.x).length}))
    }
    if(last===210)save(root,'summary',{plan:digest(plan),pages},verify)
  }finally{mask.close();undo();release()}
}
if(import.meta.main)run(Number(process.argv[2]??210),process.argv[3]==='--verify')
