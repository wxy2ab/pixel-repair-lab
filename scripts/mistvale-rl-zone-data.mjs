// Link the last move by each unit to its real combat window until its
// seat is active again. The outcome side never enters the player module.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,save,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {source,control} from './mistvale-evolution-inlet-lance-control.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {runtime,release} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {fields,formation} from './mistvale-rl-zone.mjs'

const eq=assert.deepEqual
export const spec={split:'search',engine:environment(),release,fields,
  labels:['fire','kill','target','fall','dealt','taken'],window:'last landing to next seat activation, ordinary attacks including counters',
  revision:version(['mistvale-rl-zone-data.mjs','mistvale-rl-zone.mjs','mistvale-evolution-inlet-ladder-arena-game.mjs'])}
export const root=join(home,'../rl','zone-data-'+digest(spec).slice(0,18))
export function resolve(pending,tick,a,events){
  if(a.kind!=='attack')return
  const current=id=>{
    const b=pending.get(id)
    return b&&b.until>tick?b:null
  }
  const p=current(a.id),q=current(a.target)
  if(p)p.y[0]=1
  if(q)q.y[2]=1
  for(const t of events){
    if(t.kind!=='strike'||!(t.id===a.id&&t.target===a.target||t.id===a.target&&t.target===a.id))continue
    const u=current(t.id),v=current(t.target)
    if(u){u.y[4]+=t.damage;if(t.hp===0)u.y[1]=1}
    if(v){v.y[5]+=t.damage;if(t.hp===0)v.y[3]=1}
  }
}
export function scan({M,mask},m,data){
  const g=open(m.config),pending=new Map(),rows=[]
  let n=0,repeat=0,orphan,prev
  try{
    g.s.rng=g.s.rng>>>0
    eq([traceHash(data.trace),data.combat,digest(M.mapOf(g.view()).tiles),data.repairs],[data.hash,g.s.rng,m.terrain,[]])
    for(const [i,[k,r,a]] of data.trace.entries()){
      eq([g.side,g.s.round,g.s.phase],[k,r,'playing'])
      const tick=m.players*r+k
      if(tick!==prev){prev=tick;orphan=false}
      if(!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader'&&u.hp>0)){
        orphan=true;g.remnantTurns[k]++
      }
      if(a.kind==='move'){
        n++
        const old=pending.get(a.id)
        if(old?.until>tick){old.repeated=true;repeat++}
        pending.delete(a.id)
        if(!orphan){
          const view=g.view()
          view.config.seed=0
          const x=mask.wrap(v=>({next:()=>formation(M,v,a.id)?.(a)}))(view).next(view)
          if(x){
            const t={i,k,r,id:a.id,until:tick+m.players,x,y:[0,0,0,0,0,0]}
            pending.set(a.id,t)
            rows.push(t)
          }
        }
      }
      const events=g.act(a)
      assert.ok(events)
      resolve(pending,tick,a,events)
    }
    eq(g.result(),data.result)
    return {n,repeat,rows:rows.filter(t=>!t.repeated)}
  }finally{g.dispose()}
}
export function run(limit){
  assert.ok(Number.isSafeInteger(limit)&&limit>0&&limit<=180)
  const unlock=lock(root)
  let rt
  try{
    console.log(root)
    save(root,'plan',spec)
    let prev=digest(spec),all=0,n=0
    const seen=new Set()
    rt=runtime()
    for(let j=0;j<limit;j++){
      if(existsSync(join(root,'STOP')))return
      const src=source(j),{m}=src,{data}=control(src)
      assert.ok(!seen.has(m.terrain));seen.add(m.terrain)
      const meta={j,prev,source:src.stamp,terrain:m.terrain,trace:data.hash}
      const key='case-'+j
      const item=existsSync(join(root,key+'.json'))?get(root,key):{meta,...scan(rt,m,data)}
      eq(item.meta,meta)
      save(root,key,item)
      prev=digest(item)
      all+=item.n;n+=item.rows.length
      if((j+1)%6===0||j+1===limit){
        const seal={through:j+1,all,n,prev}
        save(root,'through-'+(j+1),seal)
        console.log(JSON.stringify(seal))
      }
    }
  }finally{rt?.close();unlock()}
}
if(import.meta.main)run(Number(process.argv[2]))
