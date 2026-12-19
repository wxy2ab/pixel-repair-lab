// SEARCH-only diagnostics. A trial is paid in full before any of its log
// can be used. Enemy orders, inventories, identities and RNG are omitted.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {root as grid,alive} from './mistvale-evolution-inlet-grid.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'

const revision=version([...sources('mistvale-evolution-inlet-film.mjs')])
export const root=join(home,'film',revision)
export function signals(trace,result,seat){
  const own={first:0,last:0,active:0,shots:0,peak:0,early:0,burst:0,focus:0,hitters:0,
    recruits:0,heroes:0,build:0,trade:0,boost:0,horns:0,orders:0,raised:0,wards:0,
    quick:0,train:0,unused:0,bodies:result.survivors[seat],leader:result.lordHP[seat],
    fallen:result.outAt[seat]??0}
  const byUnit=new Set(),rounds=new Set(),targets=new Map(),attackers=new Map()
  for(const [side,r,a] of trace){
    if(side!==seat)continue
    own.active=r
    if(a.kind==='attack'){
      own.first||=r
      own.last=r
      own.shots++
      if(r<=8)own.early++
      rounds.add(r)
      byUnit.add(a.id)
      const add=(m,id)=>{
        const key=r+'/'+id
        m.set(key,(m.get(key)??0)+1)
        return m.get(key)
      }
      own.focus=Math.max(own.focus,add(targets,a.target))
      own.burst=Math.max(own.burst,add(attackers,a.id))
      own.peak=Math.max(own.peak,add(attackers,'round'))
    }else if(a.kind==='use'){
      if(a.item==='elixir')own.boost++
      if(a.item==='skyhorn')own.horns++
    }else if(a.kind==='order'){
      own.orders++
      if(a.order==='ward')own.wards++
    }else if(a.kind==='recruit'||a.kind==='hireHero'){
      if(a.kind==='recruit')own.recruits++
      else own.heroes++
      if(r<=5)own.quick++
    }else if(a.kind==='promote')own.raised++
    else if(a.kind==='economy'){
      if(a.op==='build')own.build++
      if(a.op==='train')own.train++
      if(['sell','buy'].includes(a.op))own.trade++
    }
  }
  own.hitters=byUnit.size
  own.unused=own.active-rounds.size
  assert.ok(Object.values(own).every(Number.isFinite))
  return own
}
export function read(index){
  const stamp=get(grid,'batch-'+index),dir=join(grid,String(index),stamp.grid)
  const plan=get(dir,'plan'),panel=get(dir,'rows')
  assert.deepEqual([stamp.index,plan.index,digest(plan),plan.config.split,digest(panel),panel.length],
    [index,index,stamp.grid,'search',stamp.hash,108])
  const stage={dir,grid:stamp.grid,plan}
  const rows=panel.map((t,j)=>{
    const {i,seat,group}=t,cache=new Map(),arms={}
    for(const [arm,link] of Object.entries(t.links)){
      if(!cache.has(link)){
        const v=artifact(stage,j,arm),{data}=v.one
        assert.deepEqual([v.link,data.combat,data.repairs,terminal(data,seat)],[link,t.combat,[],t.results[arm]])
        cache.set(link,signals(data.trace,data.result,seat))
      }
      arms[arm]=cache.get(link)
    }
    return {i,seat,group,arms}
  })
  return {revision,index,stamp,rows,hash:digest(rows)}
}
export async function extract(through,mode){
  assert.ok(Number.isInteger(through)&&through>=184&&through<=210)
  assert.ok(['run','follow','verify'].includes(mode))
  const verify=mode==='verify',done=verify?()=>{}:lock(root)
  try{
    console.log(JSON.stringify({revision,mode,through}))
    for(let index=184;index<=through;index++){
      const name='batch-'+index,file=join(grid,name+'.json')
      while(mode==='follow'&&!existsSync(file)&&alive(grid))await wait(20000)
      if(mode==='follow'&&!existsSync(file))break
      const t=!verify&&existsSync(join(root,name+'.json'))?get(root,name):read(index)
      assert.deepEqual([t.index,t.revision,t.stamp,t.hash],[index,revision,get(grid,name),digest(t.rows)])
      write(root,name,t,verify)
      console.log(JSON.stringify({index,hash:t.hash}))
    }
  }finally{done()}
}
if(import.meta.main)await extract(Number(process.argv[2]??210),process.argv[3]?.replace(/^--/,'')??'run')
