// One complete V13.12 vs V13.12 replay per terrain. We never turn trials
// or multiple seat copies into additional independent observations.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {frame,trajectory} from './mistvale-evolution-inlet-prospect-state.mjs'

const revision=version([...sources('mistvale-evolution-inlet-prospect-data.mjs')])
export const root=join(home,'prospect-data',revision)
export function replay(M,mask,map,data){
  const g=open(map.config),history=map.seats.map(()=>trajectory())
  const rows=map.seats.map(seat=>({seat,y:terminal(data,seat),observations:[]}))
  let previous
  try{
    assert.deepEqual([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles),data.repairs],[data.combat,map.terrain,[]])
    for(const [offset,[k,r,a]] of data.trace.entries()){
      assert.equal(g.side,k)
      assert.equal(g.s.round,r)
      if(k!==previous?.k||r!==previous?.r){
        const live=g.view()
        live.config.seed=0
        const raw=mask.wrap(v=>({next:()=>frame(M,v)}))(live).next(live)
        const x=history[k](raw)
        if(x){
          assert.equal(x.round,r)
          rows[k].observations.push({offset,x})
        }
      }
      assert.ok(g.act(a))
      previous={k,r}
    }
    assert.deepEqual(g.result(),data.result)
    return rows
  }finally{g.dispose()}
}
export function extract(verify=false){
  const release=lock(root),M=native(),undo=installKnownForts(M),mask=protectedView(M),seen=new Set()
  try{
    const pages=[],inputs=stages(184,210),plan={revision,split:'search',exclude:[6661],
      trainEnd:200,calibrateEnd:204,stamps:inputs.map(t=>t.stamp)}
    save(root,'plan',plan,verify)
    console.log(root)
    for(const stage of inputs){
      const {index}=stage,name='batch-'+index
      const chosen=stage.plan.maps.filter(m=>m.config.victory==='leaders'&&m.config.townLimits?.actions)
      assert.equal(chosen.length,12)
      const maps=chosen.filter(m=>!plan.exclude.includes(m.i))
      assert.ok(maps.every(m=>!seen.has(m.terrain)&&seen.add(m.terrain)))
      const closed=existsSync(join(root,name+'.json'))
      const rows=!verify&&closed?get(root,name).rows:maps.map(m=>{
        const j=stage.rows.findIndex(r=>r.i===m.i),{one,link}=artifact(stage,j,'base')
        for(const seat of m.seats){
          const row=stage.rows[j+seat]
          assert.deepEqual([row.i,row.seat,row.links.base,row.results.base],[m.i,seat,link,terminal(one.data,seat)])
        }
        return {index,i:m.i,terrain:m.terrain,players:m.players,link,rows:replay(M,mask,m,one.data)}
      })
      assert.deepEqual(rows.map(m=>[m.i,m.terrain]),maps.map(m=>[m.i,m.terrain]))
      const page={revision,index,source:stage.grid,rows,hash:digest(rows)}
      save(root,name,page,closed||verify)
      pages.push(digest(page))
      console.log(JSON.stringify({index,maps:rows.length,turns:rows.flatMap(m=>m.rows.flatMap(s=>s.observations)).length}))
    }
    assert.equal(seen.size,323)
    save(root,'summary',{plan:digest(plan),pages},verify)
  }finally{mask.close();undo();release()}
}
if(import.meta.main)extract(process.argv.includes('--verify'))
