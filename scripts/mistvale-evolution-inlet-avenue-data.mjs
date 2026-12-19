import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {grid,home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {read} from './mistvale-evolution-inlet-supply-fit.mjs'
import {corridor} from './mistvale-evolution-inlet-avenue-view.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'

const revision=version([...sources('mistvale-evolution-inlet-avenue-data.mjs')])
export const root=join(home,'avenue-data',revision)
export function forecast(M,mask,map,ref,rows){
  const g=open(map.config),{data}=ref.one,bySeat=new Map(),out=rows.map(()=>null)
  try{
    assert.deepEqual([data.combat,digest(M.mapOf(g.view()).tiles),data.repairs],
      [g.s.rng>>>0,map.terrain,[]])
    for(const [j,t] of rows.entries()){
      assert.deepEqual([j,map.i,map.terrain,data.hash],[t.seat,t.i,t.terrain,t.results.base.hash])
      if(t.enlist)bySeat.set(j,t.enlist)
    }
    for(const [index,[s,r,a]] of data.trace.entries()){
      if(r>5||!bySeat.size)break
      assert.deepEqual([g.side,g.s.round],[s,r])
      if(r===5&&bySeat.has(s)){
        const t=bySeat.get(s)
        assert.deepEqual([index,digest(data.trace.slice(0,index))],[t.offset,t.prefix])
        const v=g.view()
        v.config.seed=0
        const {summary}=mask.wrap(live=>({next:()=>corridor(M,live)}))(v).next(v)
        assert.equal(!!summary.visible,!!t.stats.enemyPower)
        out[s]=summary
        bySeat.delete(s)
      }
      assert.ok(g.act(a))
    }
    assert.equal(bySeat.size,0)
    return out
  }finally{g.dispose()}
}
function batch(M,mask,rows,index){
  const stamp=get(grid,'batch-'+index),dir=join(grid,''+index,stamp.grid)
  const plan=get(dir,'plan'),source=get(dir,'rows'),s={dir,plan,grid:stamp.grid}
  assert.deepEqual([digest(plan),digest(source),plan.config.split],[stamp.grid,stamp.hash,'search'])
  const out=[]
  for(const [i,rs] of Map.groupBy(rows,t=>t.i)){
    const m=plan.maps.find(t=>t.i===i),j=source.findIndex(t=>t.i===i)
    const ref=artifact(s,j,'base')
    assert.equal(ref.link,source[j].links.base)
    out.push(...forecast(M,mask,m,ref,rs))
  }
  return out
}
export function fromStream(M,mask,stream,jobs,rows){
  const raw=join(home,'variety',stream.provenance.variety),by=Map.groupBy(rows,t=>t.i)
  return jobs.flatMap(j=>{
    const m=stream.queue[j],dir=join(raw,String(m.i)),stamp=get(raw,'map-'+(j+1))
    const plan=get(dir,'plan')
    assert.deepEqual([plan.split,plan.map,digest(plan),stamp.j],['search',m,stamp.key,j])
    return forecast(M,mask,m,verified(dir,stamp.key,m,null,'base'),by.get(m.i))
  })
}
export function attach(rows,data){
  assert.equal(rows.length,data.length)
  return rows.map((t,j)=>{
    const avenue=data[j]
    assert.equal(!!avenue,!!t.enlist)
    return {...t,avenue}
  })
}
export function load(){
  const source=read(),plan=get(root,'plan'),receipt=get(root,'summary')
  assert.deepEqual([plan.split,plan.source,receipt.plan,receipt.pages.length],
    ['search',source.seal,digest(plan),27])
  function block(first,last){
    const rows=[]
    for(let index=first;index<=last;index++){
      const q=get(root,'batch-'+index),ts=source.block(index,index)
      assert.deepEqual([q.index,q.source,digest(q)],[index,digest(ts),receipt.pages[index-184]])
      rows.push(...attach(ts,q.data))
    }
    return rows
  }
  return {block,seal:digest(receipt),source:source.seal}
}
export function run(last,verify){
  assert.ok(Number.isInteger(last)&&last>=184&&last<=210)
  const release=verify?()=>{}:lock(root),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const source=read(),pages=[]
    const plan={revision,split:'search',source:source.seal,first:184,last:210}
    save(root,'plan',plan,verify)
    console.log(root)
    for(let index=184;index<=last;index++){
      const name='batch-'+index,rows=source.block(index,index)
      const closed=existsSync(join(root,name+'.json'))
      const data=closed&&!verify?get(root,name).data:batch(M,mask,rows,index)
      const page={index,source:digest(rows),data}
      attach(rows,data)
      save(root,name,page,closed||verify)
      pages.push(digest(page))
      console.log(JSON.stringify({index,n:data.length,zones:data.filter(t=>t?.found).length}))
    }
    if(last===210)save(root,'summary',{plan:digest(plan),pages},verify)
  }finally{mask.close();undo();release()}
}
if(import.meta.main)run(Number(process.argv[2]??210),process.argv.includes('--verify'))
