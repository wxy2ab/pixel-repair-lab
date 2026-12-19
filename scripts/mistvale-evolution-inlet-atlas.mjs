// Training-only coverage by seat and complete command hash. The same
// winning game can never be counted twice because of a policy alias.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {native,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {root as grid,source} from './mistvale-evolution-inlet-grid.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
const revision=version([...sources('mistvale-evolution-inlet-atlas.mjs')])
const inputs=[
  ['inlet-harbor-rescue','55b77f9e722c796ed3aeb9f6534601fc703294c79ba4ca285832ce89a22cbe39'],
  ['inlet-return-rescue','5ba80d7bc857b4a2326c9b3abae93e210454874eefd8bee89105206bb7740ca0']
]
const id=t=>t.i+'/'+t.seat
const count=(ts,f)=>ts.filter(f).length
export function atlas(verify){
  const m=native(),stamps=[],table=new Map(),maps=new Map()
  for(let index=184;index<=191;index++){
    const s=get(grid,'batch-'+index),dir=join(grid,String(index),s.grid)
    const plan=get(dir,'plan'),rows=get(dir,'rows')
    assert.deepEqual([digest(plan),plan.config.split,plan.index,digest(rows),rows.length],[s.grid,'search',index,s.hash,108])
    stamps.push(s)
    for(const map of plan.maps)maps.set(map.i,map)
    for(const [j,t] of rows.entries()){
      assert.equal(t.index,index)
      assert.ok(!table.has(id(t)))
      const r={index,i:t.i,seat:t.seat,group:t.group,combat:t.combat,wins:[],probes:[],traces:[]}
      for(const {arm,from,link} of plan.tasks[j].items){
        const result=t.results[arm]
        if(r.traces.includes(result.hash))continue
        r.traces.push(result.hash)
        if(!result.win)continue
        const key=link?plan.stamp.key:s.grid,folder=link?join(source,String(index),key):dir
        const {one,link:original}=verified(folder,key,maps.get(t.i),from==='base'?null:t.seat,from)
        assert.deepEqual([original,one.data.combat,one.data.repairs,terminal(one.data,t.seat)],
          [t.links[arm],r.combat,[],result])
        r.wins.push({arm,from,key,link:original,result})
      }
      r.original=r.wins.length>0
      table.set(id(t),r)
    }
  }
  const specs=[]
  for(const [family,key] of inputs){
    const dir=join(home,'..',family,key),p=get(dir,'plan'),s=get(dir,'summary'),xs=get(dir,'rows')
    assert.deepEqual([digest(p),s.key,s.hash],[key,key,digest(xs)])
    specs.push({family,key,hash:s.hash})
    for(const t of xs){
      const r=table.get(id(t)),map=maps.get(t.i)
      assert.deepEqual([r.index,r.group,r.original,r.probes.length],[t.index,t.group,false,0])
      const {one,link,receipt}=verified(dir,key,map,t.seat,t.arm)
      assert.deepEqual([link,terminal(one.data,t.seat),one.data.combat,one.data.repairs,
        check(m,map,one,t.seat)],[t.link,t.result,r.combat,[],receipt])
      const novel=!r.traces.includes(t.result.hash)
      const item={family,key,arm:t.arm,link,result:t.result,novel}
      r.probes.push(item)
      if(novel)r.traces.push(t.result.hash)
      if(t.result.win&&novel)r.wins.push(item)
    }
  }
  const plan={revision,split:'search',stamps,specs},key=digest(plan)
  const rows=[...table.values()],pending=rows.filter(t=>!t.wins.length)
  const summary=ts=>({seats:ts.length,before:count(ts,t=>t.original),probed:count(ts,t=>t.probes.length),
    novel:count(ts,t=>t.probes.some(v=>v.novel)),after:count(ts,t=>t.wins.length),
    added:ts.filter(t=>!t.original&&t.wins.length).map(id)})
  const totals=summary(rows)
  assert.deepEqual([maps.size,rows.length],[288,864])
  const report={key,hash:digest(rows),pending:pending.length,totals,
    groups:Object.fromEntries(Array.from(Map.groupBy(rows,t=>t.group),([k,ts])=>[k,summary(ts)]))}
  const dir=join(home,'atlas',key)
  for(const [name,value] of Object.entries({plan,rows,pending,summary:report}))write(dir,name,value,verify)
  return {key,totals,pending:pending.length}
}
if(import.meta.main)console.log(JSON.stringify(atlas(process.argv.includes('--verify'))))
