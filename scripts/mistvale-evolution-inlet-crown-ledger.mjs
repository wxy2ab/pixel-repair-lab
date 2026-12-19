// Retrospective SEARCH only. Dry policy observations and post-intervention
// labels are acquired in separate passes. All registered routes are retained.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {read as panel} from './mistvale-evolution-inlet-ford-feed.mjs'
import {context} from './mistvale-evolution-inlet-ford-native.mjs'
import {reserve} from './mistvale-evolution-inlet-crown-window.mjs'

const revision=version([...sources('mistvale-evolution-inlet-crown-ledger.mjs')])
export const root=join(home,'crown-ledger',revision)
const eq=assert.deepEqual
const has=(d,k)=>existsSync(join(d,k+'.json'))
const id=(s,k)=>s.units.find(t=>t.type==='leader'&&t.side===k)?.id
// Keep the actual deaths distinct from a vanished unit under fog.
// This function only creates offline labels.
export function label(g,data,j,seat){
  const before=g.result(),lord=id(g.s,0)
  const enemy=new Set(g.s.units.filter(u=>u.side&&u.type==='leader').map(u=>u.id))
  const seen=new Set(),fire=new Set()
  const out={attacks:0,guns:0,repeat:0,march:0,surge:0,horn:0,mobility:0,shopping:0,killed:0,down:0,loss:0}
  for(;j<data.trace.length;j++){
    const [k,r,a]=data.trace[j]
    if(k!==seat)break
    eq([g.side,g.s.round],[k,r])
    if(a.kind==='attack'&&enemy.has(a.target)){
      out.attacks++
      fire.add(a.id)
      if(seen.has(a.id))out.repeat++
      seen.add(a.id)
    }
    if(a.kind==='order'&&a.order==='march')out.march++
    if(a.kind==='order'&&a.order==='charge')out.surge++
    if(a.kind==='use'&&['skyhorn','hourglass'].includes(a.item))out.horn++
    if(a.kind==='use'&&['elixir','tailwind'].includes(a.item))out.mobility++
    if(a.kind==='economy')out.shopping++
    assert.ok(g.act(a))
    if(a.kind==='end'){j++;break}
  }
  out.guns=fire.size
  out.killed=[...enemy].filter(id=>!g.s.units.some(t=>t.id===id)).length
  for(;j<data.trace.length;j++){
    const [k,r,a]=data.trace[j]
    if(k===seat)break
    eq([g.side,g.s.round],[k,r])
    assert.ok(g.act(a))
  }
  out.down=+!g.s.units.some(t=>t.id===lord)
  out.loss=g.result().losses[seat]-before.losses[seat]
  return out
}
export function enrich(M,mask,rows){
  const {map,base,link}=context(rows[0].i,0),g=open(map.config)
  try{
    eq(rows.map(t=>t.seat),map.seats)
    eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles)],[base.combat,map.terrain])
    const points=new Map(),out=[]
    for(const t of rows){
      eq([t.links.base,t.results.base.hash,t.terrain],[link,base.hash,map.terrain])
      if(t.x)points.set(t.offset,t)
    }
    const bySeat=new Map()
    for(const [j,[k,r,a]] of base.trace.entries()){
      if(!points.size)break
      const t=points.get(j)
      if(t){
        eq([k,r,g.side,g.s.round],[t.seat,t.x.round,k,r])
        const v=g.view()
        v.config.seed=0
        const x=mask.wrap(s=>({next:()=>reserve(M,s)}))(v).next(v)
        bySeat.set(t.seat,{x,point:g.snapshot()})
        points.delete(j)
      }
      assert.ok(g.act(a))
    }
    eq(points.size,0)
    for(const t of rows){
      const {seat,offset,i}=t
      if(!t.x){out.push({i,seat,offset,x:null,labels:null});continue}
      const {x,point}=bySeat.get(seat),labels={},load=context(i,seat)
      for(const k of ['base','focus','paired','early']){
        if(t.alias[k])labels[k]=labels[t.alias[k]]
        else{
          const data=k==='base'?base:load.check(k)
          eq([data.hash,data.combat],[t.results[k].hash,base.combat])
          eq(data.trace.slice(0,offset),base.trace.slice(0,offset))
          g.restore(point)
          labels[k]=label(g,data,offset,seat)
        }
        assert.ok(labels[k])
      }
      out.push({i,seat,offset,x,labels})
    }
    return out
  }finally{g.dispose()}
}
export function read(b){
  const r=panel(b),rows=get(root,'rows-'+b),stamp=get(root,'page-'+b)
  eq([stamp.b,stamp.source,stamp.rows,rows.length],[b,digest(r),digest(rows),r.length])
  return r.map((t,j)=>{
    const u=rows[j]
    eq([t.i,t.seat,t.offset,!!t.x],[u.i,u.seat,u.offset,!!u.x])
    return {...t,reserve:u.x,labels:u.labels}
  })
}
export function run(last,verify){
  assert.ok(Number.isInteger(last)&&last>0&&last<=33)
  const unlock=verify?()=>{}:lock(root)
  let mask,undo
  try{
    console.log(root)
    const plan={revision,split:'search',history:33,protocol:'Pre-contact public resources. Turn outcomes and reply casualties as training labels only.'}
    save(root,'plan',plan,verify)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    let chain=digest(plan)
    for(let b=1;b<=last;b++){
      if(!verify&&existsSync(join(root,'STOP')))return
      const batch=panel(b),done=has(root,'page-'+b)
      const rows=done&&!verify?get(root,'rows-'+b):[...Map.groupBy(batch,t=>t.i).values()].flatMap(rs=>enrich(M,mask,rs))
      const stamp={b,chain,source:digest(batch),rows:digest(rows)}
      save(root,'rows-'+b,rows,done||verify)
      save(root,'page-'+b,stamp,done||verify)
      eq(read(b).length,27)
      chain=digest(stamp)
      console.log(JSON.stringify({b,chain,active:rows.filter(t=>t.x).length}))
    }
    if(last===33)save(root,'summary',{plan:digest(plan),chain},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)run(Number(process.argv[2]),process.argv.includes('--verify'))
