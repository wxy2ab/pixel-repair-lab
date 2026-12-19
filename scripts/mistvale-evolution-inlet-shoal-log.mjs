// Compact checkpoints for preemptible whole-game SEARCH. This archive is
// strictly disjoint from development and test matches.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save,stage,grid} from './mistvale-evolution-inlet-purse-data.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {menu} from './mistvale-evolution-inlet-relay-model.mjs'
import {meter,scene,gates} from './mistvale-evolution-inlet-shoal-meter.mjs'
const revision=version([...sources('mistvale-evolution-inlet-shoal-log.mjs')])
export const root=join(home,'shoal-log',revision)
const eq=assert.deepEqual
export function observe(t,map,group,read){
  const {seat,results,links}=t
  const c=scene(map.config,seat)
  eq(Object.keys(results).sort(),menu(group).sort())
  const paths={}
  let combat
  for(const a of ['base',...Object.keys(results).filter(k=>k!=='base').sort()]){
    const {one,link,receipt}=read(a),d=one.data
    combat??=d.combat
    eq([link,receipt.hash,receipt.n,receipt.repairs,d.combat,terminal(d,seat)],
      [links[a],d.hash,d.trace.length,0,combat,results[a]])
    verifyTrace(d)
    const check=meter(),frames=[]
    for(const [j,[s,r,cmd]] of d.trace.entries()){
      if(s!==seat)continue
      const f=check(j+1,r,cmd)
      if(f&&f.spent<d.trace.length)frames.push(f)
    }
    paths[a]=frames
  }
  return {i:map.i,seat,terrain:map.terrain,group,c,results,paths}
}
export function build(index){
  const source=stage(index),dir=join(grid,String(index),source.stamp.grid)
  const plan=get(dir,'plan'),ts=get(dir,'rows'),rows=[]
  const ctx={dir,grid:source.stamp.grid,plan}
  eq([plan.config.split,plan.index,digest(plan),digest(ts)],['search',index,ctx.grid,source.stamp.hash])
  const base=new Map()
  for(const [j,t] of ts.entries()){
    const map=source.maps.get(t.i)
    const read=a=>{
      if(a!=='base')return artifact(ctx,j,a)
      if(!base.has(t.i))base.set(t.i,artifact(ctx,j,a))
      return base.get(t.i)
    }
    rows.push(observe(t,map,t.group,read))
  }
  eq([base.size,rows.length],[36,108])
  return {revision,index,parent:ctx.grid,rows}
}
export function data(index){
  const q=get(root,'page-'+index),page=packed(join(root,index+'.json.gz'))
  eq([page.index,page.revision,digest(page)],[index,revision,q.key])
  return page.rows
}
export function run(verify){
  const release=verify?()=>{}:lock(root)
  try{
    const plan={revision,split:'search',train:[184,200],cal:[201,204],test:[205,210],gates,
      cost:'all sides, one per executed command, starting each arm from the beginning',limit:2}
    save(root,'plan',plan,verify);console.log(root)
    const pages=[],seen=new Set()
    let n=0,calls=0,frames=0
    for(let index=184;index<=210;index++){
      if(!verify&&existsSync(join(root,'STOP')))return
      const file=join(root,index+'.json.gz'),old=existsSync(file)
      if(verify)assert.ok(old)
      const p=old&&!verify?packed(file):build(index),key=digest(p)
      if(!old)compress(file,p)
      eq([p.index,p.revision],[index,revision])
      const q={index,key,parent:p.parent}
      save(root,'page-'+index,q,verify)
      for(const [terrain,rs] of Map.groupBy(data(index),t=>t.terrain)){
        assert.ok(!seen.has(terrain));seen.add(terrain)
        eq(rs.length,rs[0].c.n)
        for(const t of rs){
          n++;calls+=Object.keys(t.paths).length
          for(const a of Object.values(t.paths))frames+=a.length
        }
      }
      pages.push(q)
      console.log(JSON.stringify({index,n,calls,frames}))
    }
    eq([seen.size,n],[972,2916])
    save(root,'summary',{plan:digest(plan),pages,n,maps:seen.size,calls,frames},verify)
  }finally{release()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
