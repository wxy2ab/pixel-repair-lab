// Paired, precommitted prefix test. Keep the frozen Shoal actors intact on
// every other seat. The policy has no access to the reference trajectory.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {get,save,digest,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {runtime,release,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {launch} from './mistvale-evolution-inlet-shoal-web-policy.mjs'
import {source,control} from './mistvale-evolution-inlet-lance-control.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {policy} from './mistvale-rl-muster-worker.mjs'
import {mapAt,check} from './mistvale-rl-arena.mjs'
import {network} from './mistvale-rl-actor.mjs'

const eq=assert.deepEqual
const epoch=join(home,'../rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/tempo-ppo-a9955d3b32140432219d')
export const weights=()=>{
  const w=get(join(epoch,'5/trial-0'),'policy')
  eq(digest(w),'5b5a9bb280bef03c5a84027dc5449b286f71fa2c4e785ddabccb8ddef94a83a1')
  return w
}
export function mixedGame({M,mask,weights},m,k,build){
  assert.ok(m.seats.includes(k))
  eq(digest(weights),release)
  const g=open(m.config),trace=[],calls=[]
  try{
    const combat=g.s.rng=g.s.rng>>>0,view=g.view
    eq(digest(M.mapOf(view()).tiles),m.terrain)
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const players=m.seats.map(i=>{
      const rival={...M.v1312Model,memory:{}},base=v=>M.v1312Turn(v,rival)
      const ctx={fallback:base,notify:()=>{}}
      const shoal=()=>launch(M,ctx,base,()=>{},weights,domain(m.config))
      const start=k===i?build({M,base,shoal,log:e=>calls.push({i:trace.length,...e})}):shoal()
      return mask.wrap(checked(M,ctx,start,()=>assert.fail('Illegal command')))
    })
    const result=play(g,players,undefined,(v,seat,a)=>{
      eq([v.config.seed,v.side,v.seat],[0,0,seat])
      trace.push([seat,v.round,a])
    })
    eq(digest(weights),release)
    return {data:{terrain:m.terrain,combat,trace,hash:traceHash(trace),result,repairs:[]},calls}
  }finally{g.dispose()}
}
export function startFive(net,seed){
  return ({M,base,log})=>{
    const early=policy(M,net,seed,null,r=>log({kind:'limit',r}))
    return v=>{
      log({kind:v.round<=5?'opening':'continuation',r:v.round})
      return v.round<=5?early(v):base(v)
    }
  }
}
export function totals(rows){
  const sum=f=>rows.reduce((n,t)=>n+Number(f(t)),0)
  return {n:rows.length,wins:sum(t=>t.win),baseline:sum(t=>t.base),saved:sum(t=>!t.base&&t.win),
    dropped:sum(t=>t.base&&!t.win),timeout:sum(t=>t.timeout),oldTimeout:sum(t=>t.oldTimeout),
    limits:sum(t=>t.limits),changed:sum(t=>t.offset!==null)}
}
export function run(verify=false){
  const model=weights(),net=network(model)
  const spec={split:'search',release,engine:environment(),model:digest(model),
    revision:version(['mistvale-rl-mixed.mjs','mistvale-evolution-inlet-shoal-web-policy.mjs',
      ...['muster-worker','muster','tempo','menu','arena','actor','field','town','observe'].map(t=>'mistvale-rl-'+t+'.mjs')]),
    protocol:'All seats 0..11. First five rounds of staggered RL, then v13.12. Others always Shoal. No updates.',
    seed:681926,maps:Array.from({length:12},(_,j)=>j)}
  const out=join(home,'../rl','mixed-'+digest(spec).slice(0,20))
  console.log(out)
  const unlock=lock(out),rt=runtime()
  try{
    const seen=new Set([84,85,86].map(j=>mapAt(j).terrain))
    for(let i=0;i<6;i++)for(const t of get(join(epoch,String(i)),'result').games)seen.add(t.terrain)
    const maps=spec.maps.map(j=>{
      const src=source(j),m=src.m
      eq(m,mapAt(j))
      assert.ok(!seen.has(m.terrain))
      seen.add(m.terrain)
      return {j,map:digest(m),stamp:src.stamp}
    })
    save(out,'plan',{...spec,boards:maps},verify)
    const rows=[]
    for(const {j,stamp} of maps){
      const src=source(j),m=src.m,ref=control(src).data
      eq(src.stamp,stamp)
      check(rt,m,ref)
      for(const k of m.seats){
        if(existsSync(join(out,'STOP')))return
        const key=j+'-'+k,seed=(spec.seed+j+Math.imul(k+1,0x9e3779b9))>>>0
        const path=join(out,key+'.json')
        const meta={j,k,seed,plan:digest(spec),source:stamp,control:ref.hash}
        let item
        if(existsSync(path))item=get(out,key)
        else{
          assert.ok(!verify,'Missing match')
          const one=mixedGame(rt,m,k,startFive(net,seed))
          item={meta,one,receipt:digest([meta,one])}
        }
        const {one}=item,{data,calls}=one
        eq(item.meta,meta)
        eq(item.receipt,digest([meta,one]))
        check(rt,m,data)
        for(const c of calls.filter(t=>t.kind!=='limit')){
          eq(data.trace[c.i].slice(0,2),[k,c.r])
          eq(c.kind,c.r<=5?'opening':'continuation')
        }
        const row={j,k,players:m.players,win:data.result.winner===k,base:ref.result.winner===k,
          offset:divergence(ref,data,k),timeout:data.result.reason==='timeout',oldTimeout:ref.result.reason==='timeout',
          limits:calls.filter(t=>t.kind==='limit').length,receipt:item.receipt}
        save(out,key,item,verify)
        rows.push(row)
        console.log(key,JSON.stringify(totals(rows)))
      }
      save(out,'through-'+(j+1),{rows:rows.slice(),total:totals(rows)},verify)
    }
    eq(rows.length,36)
    save(out,'summary',{rows,total:totals(rows),bySize:[2,3,4].map(n=>totals(rows.filter(t=>t.players===n)))},verify)
  }finally{rt.close();unlock()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
