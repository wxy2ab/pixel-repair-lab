// Separate 2-player population. Reuse the same public extraction and
// whole-map chronology, without touching the multiplayer archive.
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {root as reference,replay} from './mistvale-evolution-inlet-early-threat-data.mjs'

const parent=get(reference,'plan')
const revision=digest([parent,readFileSync(new URL(import.meta.url),'utf8')])
export const root=join(reference,'duel',revision)
export function extract(verify=false){
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const plan={...parent,revision,players:2},pages=[]
    save(root,'plan',plan,verify)
    console.log(JSON.stringify(plan))
    for(const stage of stages(plan.first,plan.last)){
      const {index}=stage,name='batch-'+index
      const maps=stage.plan.maps.filter(m=>m.players===2&&m.config.victory==='leaders'&&m.config.townLimits?.actions)
      assert.equal(maps.length,4)
      const closed=existsSync(join(root,name+'.json'))
      const rows=!verify&&closed?get(root,name).rows:maps.map(m=>{
        const j=stage.rows.findIndex(r=>r.i===m.i),{one,link}=artifact(stage,j,'base')
        for(const seat of m.seats){
          const row=stage.rows[j+seat]
          assert.deepEqual([row.i,row.seat,row.links.base,row.results.base],[m.i,seat,link,terminal(one.data,seat)])
        }
        return {i:m.i,terrain:m.terrain,players:m.players,link,observations:replay(M,mask,m,one.data)}
      })
      const page={revision,index,source:stage.grid,rows,hash:digest(rows)}
      save(root,name,page,closed||verify)
      pages.push(digest(page))
      const all=rows.flatMap(t=>t.observations)
      console.log(JSON.stringify({index,n:all.length,lost:all.filter(t=>t.lost).length}))
    }
    save(root,'complete',{plan:digest(plan),pages},verify)
  }finally{mask.close();undo()}
}
if(import.meta.main)extract(process.argv[2]==='--verify')
