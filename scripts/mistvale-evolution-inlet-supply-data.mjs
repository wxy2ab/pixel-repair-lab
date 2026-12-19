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
import {root as previous} from './mistvale-evolution-inlet-pivot-data.mjs'
import {root as purchases} from './mistvale-evolution-inlet-pivot-audit.mjs'
import {preview,routes} from './mistvale-evolution-inlet-supply-view.mjs'

const revision=version([...sources('mistvale-evolution-inlet-supply-data.mjs')])
export const root=join(home,'supply-data',revision)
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
        const offers=mask.wrap(live=>({next:()=>preview(M,live)}))(v).next(v)
        for(const k of routes){
          const run=offers[k]
          if(!run.metrics.failed)assert.deepEqual(run.orders[0]??null,t.preview[k])
        }
        out[s]=offers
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
export function stats(data,audit){
  const report={n:data.length}
  for(const k of routes){
    const totals={failed:0,none:0,one:0,two:0,purchased:0,sameFirst:0,exactCount:0}
    for(const [j,v] of data.entries()){
      const q=v[k],m=q.metrics,t=audit[j][k],field=k==='guild'?'heroes':'units'
      const actual=t[field].filter(([r])=>r===5)
      const ordered=q.orders.filter(a=>['recruit','hireHero'].includes(a.kind))
      assert.equal(m.bodies,ordered.length)
      totals.failed+=m.failed
      totals[['none','one','two'][m.bodies]]++
      totals.purchased+=Number(actual.length>0)
      totals.sameFirst+=Number(!!actual.length&&actual[0][1]===(ordered[0]?.hero??ordered[0]?.type))
      totals.exactCount+=Number(m.bodies===actual.length)
    }
    report[k]=totals
  }
  return report
}
export function run(last,verify){
  assert.ok(Number.isSafeInteger(last)&&last>=184&&last<=210)
  const release=verify?()=>{}:lock(root),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const a=get(previous,'summary'),b=get(purchases,'summary'),pages=[]
    assert.equal(get(previous,'plan').split,'search')
    const spec={revision,split:'search',source:digest(a),audit:digest(b)}
    save(root,'plan',spec,verify)
    console.log(root)
    for(let index=184;index<=last;index++){
      const name='batch-'+index,incoming=get(previous,name),receipt=get(purchases,name)
      assert.deepEqual([digest(incoming),digest(receipt)],[a.pages[index-184],b.pages[index-184]])
      assert.deepEqual(incoming.rows.map(t=>[t.i,t.seat]),receipt.data.map(t=>[t.i,t.seat]))
      const closed=existsSync(join(root,name+'.json'))
      const offers=closed&&!verify?get(root,name).offers:batch(M,mask,incoming.rows,index)
      const report=stats(offers,receipt.data)
      const page={index,source:digest(incoming),offers,report}
      save(root,name,page,closed||verify)
      pages.push(digest(page))
      console.log(JSON.stringify({index,report}))
    }
    if(last===210)save(root,'summary',{plan:digest(spec),pages},verify)
  }finally{mask.close();undo();release()}
}
if(import.meta.main)run(Number(process.argv[2]??210),process.argv.includes('--verify'))
