import assert from 'node:assert/strict'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {grid,home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as windowRoot} from './mistvale-evolution-inlet-supply-window.mjs'
import {condition} from './mistvale-evolution-inlet-supply-pace.mjs'
import {observe} from './mistvale-evolution-inlet-supply-signals.mjs'

const revision=version([...sources('mistvale-evolution-inlet-supply-paths.mjs')])
export const root=join(home,'supply-paths',revision)
export function load({index,i,seat,arm}){
  const stamp=get(grid,'batch-'+index),dir=join(grid,''+index,stamp.grid)
  const plan=get(dir,'plan'),rows=get(dir,'rows'),map=plan.maps.find(t=>t.i===i)
  const j=rows.findIndex(t=>t.i===i&&t.seat===seat)
  assert.deepEqual([digest(plan),digest(rows),plan.config.split],[stamp.grid,stamp.hash,'search'])
  const ref=artifact({plan,dir,grid:stamp.grid},j,arm)
  assert.deepEqual([ref.link,terminal(ref.one.data,seat),ref.one.data.repairs],
    [rows[j].links[arm],rows[j].results[arm],[]])
  return {map,ref}
}
export function replay(M,mask,job){
  const {map,ref}=load(job),g=open(map.config),{seat,arm}=job,{data}=ref.one
  const path=[]
  try{
    assert.deepEqual([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles)],[data.combat,map.terrain])
    for(const [offset,[s,round,a]] of data.trace.entries()){
      if(round>12)break
      assert.deepEqual([g.side,g.s.round],[s,round])
      if(s===seat&&round>=6&&round!==path.at(-1)?.round){
        const v=g.view()
        v.config.seed=0
        const {prior,orders,x}=mask.wrap(live=>({next:()=>({
          prior:condition(M,live).stop,...observe(M,live,arm)})}))(v).next(v)
        const actual=ref.one.orders[seat].filter(e=>e.round===round&&
          ['command/conversion','command/clear'].includes(e.stage))
        actual.forEach((t,j)=>assert.deepEqual([t.offset,data.trace[offset+j]],[offset+j,[seat,round,t.action]]))
        const end=actual.findIndex(t=>['hireHero','recruit'].includes(t.action.kind))
        const issued=actual.slice(0,end<0?actual.length:end+1).map(t=>t.action)
        assert.deepEqual(orders,issued,'Reinforcement prefix '+[job.i,seat,round])
        assert.equal(x.available??0,+(end>=0))
        path.push({round,offset,prior,x,orders})
      }
      assert.ok(g.act(a))
    }
    return {job,link:ref.link,path}
  }finally{g.dispose()}
}
export function run(verify){
  const release=verify?()=>{}:lock(root),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const input=get(windowRoot,'plan'),{jobs}=input
    assert.deepEqual([input.split,jobs.length],['search',168])
    const spec={revision,source:digest(input),split:'search'}
    save(root,'plan',spec,verify)
    console.log(root)
    const pages=[]
    for(const job of jobs){
      const row=replay(M,mask,job)
      save(root,'path-'+(pages.length+1),row,verify)
      pages.push(digest(row))
      if(pages.length%24===0)console.log(pages.length)
    }
    save(root,'summary',{spec:digest(spec),pages},verify)
  }finally{mask.close();undo();release()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
