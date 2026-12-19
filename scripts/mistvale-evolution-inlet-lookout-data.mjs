// Reconstruct each baseline once for all seats. Sample only before the
// first order of a turn. The game result is a label, never an observation.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version,compress,packed} from './mistvale-evolution-jobs.mjs'
import {sources,native} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {observe,trajectory,gates} from './mistvale-evolution-inlet-lookout-state.mjs'
const revision=version([...sources('mistvale-evolution-inlet-lookout-data.mjs')])
export const root=join(home,'lookout-data',revision)
const eq=assert.deepEqual
export function replay(M,mask,map,d,seats){
  assert.ok(map.config.seed>0&&map.config.seed<0x80000000)
  const g=open(map.config),points=map.seats.map(()=>[]),history=map.seats.map(()=>trajectory())
  try{
    eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles),d.repairs],[d.combat,map.terrain,[]])
    const remnant=new Map()
    for(const [offset,[k,r,a]] of d.trace.entries()){
      eq([g.side,g.s.round],[k,r])
      // play() normally counts orphaned turns outside the engine's act().
      if(remnant.get(k)!==r&&!g.s.units.some(u=>!u.side&&u.type==='leader')){
        g.remnantTurns[k]++
        remnant.set(k,r)
      }
      const prev=d.trace[offset-1]
      if(gates.includes(r)&&seats.includes(k)&&(!prev||prev[0]!==k||prev[1]!==r)){
        const v=g.view()
        v.config.seed=0
        eq([v.side,v.seat,v.round],[0,k,r])
        const x=mask.wrap(s=>({next:()=>observe(M,s)}))(v).next(v)
        eq(x.round,r)
        points[k].push({offset,x:history[k](x)})
      }
      assert.ok(g.act(a))
    }
    eq(g.result(),d.result)
    return points
  }finally{g.dispose()}
}
export function read(index){
  const meta=get(root,'page-'+index),blocks=packed(join(root,index+'.json.gz'))
  eq([meta.revision,meta.index,meta.hash],[revision,index,digest(blocks)])
  return blocks
}
function page(M,mask,s){
  const rows=[]
  for(const map of s.plan.maps){
    const j=s.rows.findIndex(t=>t.i===map.i)
    const {one,link}=artifact(s,j,'base'),d=one.data
    const points=replay(M,mask,map,d,map.seats)
    for(const seat of map.seats){
      const t=s.rows.find(t=>t.i===map.i&&t.seat===seat)
      eq([link,terminal(d,seat)],[t.links.base,t.results.base])
      rows.push({i:map.i,terrain:map.terrain,players:map.players,seat,y:t.results.base,link,points:points[seat]})
    }
  }
  eq(rows.length,108)
  return rows
}
export function run(mode){
  assert.ok(['run','verify','pilot'].includes(mode))
  const verify=mode==='verify',unlock=verify?()=>{}:lock(root)
  let mask,undo
  try{
    console.log(root)
    const inputs=stages(184,210),M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const plan={revision,split:'search',through:200,tune:204,last:210,gates,stamps:inputs.map(t=>t.stamp)}
    save(root,'plan',plan,verify)
    let n=0,schema
    const pages=[]
    for(const s of inputs){
      if(!verify&&existsSync(join(root,'STOP')))return
      const {index}=s,file=join(root,index+'.json.gz')
      const present=existsSync(file)
      if(verify)assert.ok(present)
      const rows=present&&!verify?packed(file):page(M,mask,s)
      if(!present)compress(file,rows)
      eq(digest(packed(file)),digest(rows))
      eq(rows.map(t=>[t.i,t.seat,t.y,t.link]),s.rows.map(t=>[t.i,t.seat,t.results.base,t.links.base]))
      for(const t of rows)for(const p of t.points){
        schema??=Object.keys(p.x)
        eq(Object.keys(p.x),schema);n++
      }
      save(root,'features',schema,verify)
      const meta={revision,index,grid:s.grid,hash:digest(rows),n,schema:digest(schema)}
      pages.push(meta);save(root,'page-'+index,meta,verify)
      console.log(index,n,schema.length)
      if(mode==='pilot')return
    }
    save(root,'summary',{plan:digest(plan),pages,n,seats:2916,maps:972},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)run(process.argv[2]?.replace(/^--/,''))
