// Measure paired effects on all other restricted-town, duel, leader SEARCH
// games. The diagnostic batches are excluded as a whole. No DEV recording.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,digest,save,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {runOne,validate,opponent} from './mistvale-evolution-tideline-base.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {root as source} from './mistvale-evolution-inlet-contact-series.mjs'
import {root as budget} from './mistvale-evolution-inlet-ford-budget.mjs'
import {context} from './mistvale-evolution-inlet-ford-native.mjs'
import {session} from './mistvale-evolution-inlet-ferry-game.mjs'
import {turns,position} from './mistvale-evolution-inlet-ferry-position.mjs'
import {actions,gates,execute} from './mistvale-evolution-inlet-ferry-actors.mjs'
const revision=version([...sources('mistvale-evolution-inlet-ferry-panel.mjs')])
export const root=join(home,'ferry-panel',revision)
const eq=assert.deepEqual
export function setup(){
  const all=get(budget,'rows'),maps=[]
  eq(digest(all),get(budget,'summary').rows)
  for(const t of all.filter(t=>t.players===2&&t.seat===0)){
    const {job,split}=get(join(source,String(t.i)),'plan'),m=job.map
    eq([m.i,m.terrain,m.config.victory,split],[t.i,t.terrain,'leaders','search'])
    if(m.index>=201&&m.index<=204)continue
    maps.push(m)
  }
  // Stratify by game type. Within strata the order depends on terrain hashes
  // only. It does not depend on length, outcome or previous interventions.
  maps.sort((a,b)=>b.config.mode.localeCompare(a.config.mode)||a.terrain.localeCompare(b.terrain))
  validate(maps,'search')
  eq(maps.length,84)
  return {revision,opponent,engine:environment(),split:'search',history:digest(all),maps,gates,actions}
}
export function observe(M,mask,map,base){
  const g=open(map.config),positions=map.seats.map(()=>({})),offsets=map.seats.map(()=>({}))
  try{
    eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles)],[base.combat,map.terrain])
    for(const [j,[k,r,a]] of base.trace.entries()){
      eq([g.side,g.s.round],[k,r])
      if(gates.includes(r)&&!(r in offsets[k])){
        const v=g.view()
        v.config.seed=0
        mask.wrap(s=>({next(){positions[k][r]=position(M,s)}}))(v).next(v)
        eq(positions[k][r].second,+!!k)
        offsets[k][r]=j
      }
      assert.ok(g.act(a))
      if(offsets.every(t=>gates.every(n=>n in t)))break
    }
    for(const t of offsets)eq(Object.keys(t).map(Number),gates)
    return {positions,offsets}
  }finally{g.dispose()}
}
export function run(mode,limit=84){
  assert.ok(['run','audit','verify'].includes(mode))
  assert.ok(Number.isInteger(limit)&&limit>0&&limit<=84)
  const verify=mode!=='run',again=mode==='verify',plan=setup(),key=digest(plan)
  const unlock=verify?()=>{}:lock(root)
  let mask,undo
  try{
    console.log(root)
    save(root,'plan',plan,verify)
    const M=native()
    undo=installKnownForts(M)
    mask=protectedView(M)
    const rows=[]
    for(const [j,map] of plan.maps.slice(0,limit).entries()){
      const {i,seats}=map,dir=join(root,String(i)),label='map-'+j
      const sealed=existsSync(join(root,label+'.json')),check=verify||sealed
      const ctx=seats.map(k=>context(i,k))
      ctx.forEach(t=>{eq(t.map,map);eq(t.base.hash,ctx[0].base.hash)})
      const {positions,offsets}=observe(M,mask,map,ctx[0].base)
      const info={key,j,i,positions,offsets}
      save(dir,'opening',info,check)
      const batch=[]
      for(const seat of seats){
        const {base,link}=ctx[seat],b=terminal(base,seat),trials={}
        const job=session(M,mask,ctx[seat],seat,turns,dir,key,sealed&&!verify?'audit':mode)
        try{
          for(const spec of actions){
            if(!verify&&existsSync(join(root,'STOP')))return
            const {name,start}=spec,driver=execute(spec)
            if(start===1){
              const item=runOne(M,mask,map,seat,name,dir,key,driver,check,again)
              const {one}=item
              eq(one.data.combat,base.combat)
              const y=terminal(one.data,seat)
              trials[name]={y,seal:item.link,commands:one.orders[seat].length}
            }else{
              const t=job.branch(name,spec,driver,false)
              eq([t.offset,t.b],[offsets[seat][start],b])
              trials[name]={y:t.y,seal:t.seal,commands:t.commands}
            }
            if(!check)console.log(j,i,seat,name)
          }
        }finally{job.close()}
        const row={i,seat,terrain:map.terrain,b,link,x:positions[seat],offset:offsets[seat],trials}
        save(dir,'seat-'+seat,row,check)
        batch.push(row)
      }
      rows.push(...batch)
      save(root,label,{key,j,i,opening:digest(info),rows:digest(batch)},check)
    }
    if(limit===plan.maps.length){
      save(root,'rows',rows,verify)
      save(root,'summary',{key,rows:digest(rows),count:rows.length,games:rows.length*actions.length},verify)
    }
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)run(process.argv[2]?.replace(/^--/,''),Number(process.argv[3]??84))
