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
import {load as read} from './mistvale-evolution-inlet-avenue-data.mjs'
import {disposition} from './mistvale-evolution-inlet-avenue-intent.mjs'
import {corridor} from './mistvale-evolution-inlet-avenue-view.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'

const revision=version([...sources('mistvale-evolution-inlet-avenue-audit.mjs')])
export const root=join(home,'avenue-audit',revision)
// The labels below stay separate from the public inputs. Count the first
// ordinary attack involving this physical seat during five complete turns.
export function forecast(M,mask,map,ref,rows){
  const g=open(map.config),{data}=ref.one
  const pending=new Set(rows.filter(t=>t.enlist).map(t=>t.seat))
  const out=rows.map(()=>null),n=rows.length
  try{
    assert.deepEqual([data.combat,digest(M.mapOf(g.view()).tiles),data.repairs,n],
      [g.s.rng>>>0,map.terrain,[],map.players])
    for(const [index,[seat,r,a]] of data.trace.entries()){
      if(r>10||!pending.size)break
      assert.deepEqual([g.side,g.s.round],[seat,r])
      if(r===5&&pending.has(seat)&&!out[seat]){
        const row=rows[seat],t=row.enlist
        assert.deepEqual([index,digest(data.trace.slice(0,index)),row.i,row.terrain,row.results.base.hash],
          [t.offset,t.prefix,map.i,map.terrain,data.hash])
        const v=g.view()
        v.config.seed=0
        const {intent,zone,summary}=mask.wrap(live=>({next:()=>({
          intent:disposition(M,live),...corridor(M,live)
        })}))(v).next(v)
        // Replay values go through JSON storage (including signed zero).
        assert.equal(digest(summary),digest(row.avenue))
        out[seat]={intent,zone:zone.map(({x,y})=>({x,y})),attack:null}
      }
      if(r>=5&&a.kind==='attack'){
        const u=g.s.units.find(t=>t.id===a.id),z=g.s.units.find(t=>t.id===a.target)
        assert.ok(u&&z&&!u.side&&z.side)
        const enemy=(seat+z.side)%n
        for(const k of [seat,enemy]){
          if(!pending.has(k)||!out[k])continue
          const after=(r-5)*n+seat-k
          if(after<0||after>=5*n)continue
          const p=k===seat?u:z,{x,y}=p
          const gaps=out[k].zone.map(q=>M.distance(q,p))
          out[k].attack={round:r,index,after,x,y,defender:k===enemy,
            nearest:gaps.length?Math.min(...gaps):null,first:gaps[0]??null}
          pending.delete(k)
        }
      }
      if(!pending.size)break
      assert.ok(g.act(a))
    }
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
    const info=data[j]
    assert.equal(!!info,!!t.enlist)
    return {...t,intent:info?.intent??null,attack:info?.attack??null}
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
  return {block,seal:digest(receipt),source:source.source}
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
      console.log(JSON.stringify({index,n:data.length,contacts:data.filter(t=>t?.attack).length}))
    }
    if(last===210)save(root,'summary',{plan:digest(plan),pages},verify)
  }finally{mask.close();undo();release()}
}
if(import.meta.main)run(Number(process.argv[2]??210),process.argv.includes('--verify'))
