// Replay the first six turns of one archived base game per terrain. For
// both alternative controllers verify their common past to the decision.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {open} from './mistvale-v138-ffa.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {get,digest,save,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {look} from './mistvale-evolution-inlet-sixth-view.mjs'

const revision=version([...sources('mistvale-evolution-inlet-sixth-data.mjs')])
export const root=join(home,'..','inlet-sixth')
export const dataset=join(root,'data',revision)
const same=assert.deepEqual

export function prefix(base,alt,seat,offset){
  same([base.combat,base.terrain,alt.repairs],[alt.combat,alt.terrain,[]])
  same(alt.trace.slice(0,offset),base.trace.slice(0,offset))
  const diff=alt.trace.findIndex((a,j)=>j>=offset&&JSON.stringify(a)!==JSON.stringify(base.trace[j]))
  assert.ok(diff>=offset)
  same(alt.trace[diff].slice(0,2),[seat,6])
  const [, ,a]=alt.trace[diff]
  assert.equal(a.kind,'economy')
  return {diff,action:a.op+'/'+a.type}
}
function collect(M,mask,stage,map){
  const {i,index,seats,players}=map
  const start=stage.rows.findIndex(t=>t.i===i)
  const {one,link}=artifact(stage,start,'base'),base=one.data
  const frames=seats.map(()=>({})),g=open(map.config)
  const scan=mask.wrap(v=>({next:()=>look(M,v)}))
  try{
    same([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles),base.repairs],[base.combat,map.terrain,[]])
    for(const [offset,[seat,r,a]] of base.trace.entries()){
      if(r>6)break
      same([g.side,g.s.round],[seat,r])
      if(r>=5&&!frames[seat][r]){
        const v=g.view()
        v.config.seed=0
        const x=scan(v).next(v)
        same([x.round,x.players],[r,players])
        frames[seat][r]={x,offset,prefix:digest(base.trace.slice(0,offset))}
      }
      if(frames.every(f=>f[6]))break
      assert.ok(g.act(a))
    }
  }finally{g.dispose()}
  return seats.map(seat=>{
    const j=start+seat,row=stage.rows[j],v=frames[seat],events={}
    same([row.i,row.seat,row.links.base,row.results.base,Object.keys(v)],
      [i,seat,link,terminal(base,seat),['5','6']])
    for(const arm of ['late','relief']){
      const item=artifact(stage,j,arm),data=item.one.data
      same([item.link,terminal(data,seat)],[row.links[arm],row.results[arm]])
      events[arm]=prefix(base,data,seat,v[6].offset)
    }
    return {index,i,seat,players,frames:v,events,results:row.results,links:row.links}
  })
}
export function extract(verify=false){
  const stagesIn=stages(184,210)
  const spec={revision,split:'search',stamps:stagesIn.map(t=>t.stamp),trainEnd:200,selectEnd:204,end:210}
  save(dataset,'plan',spec,verify)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),pages=[]
  try{
    for(const stage of stagesIn){
      const {index}=stage,name='batch-'+index
      const maps=stage.plan.maps.filter(m=>m.config.victory==='eliminate'&&!m.config.townLimits?.actions)
      const expected=maps.flatMap(m=>m.seats.map(s=>[m.i,s]))
      const archived=existsSync(join(dataset,name+'.json'))
      const rows=archived&&!verify?get(dataset,name).rows:maps.flatMap(m=>collect(M,mask,stage,m))
      same([maps.length,rows.length,rows.map(t=>[t.i,t.seat])],[6,18,expected])
      const page={index,key:stage.grid,hash:digest(rows),rows}
      save(dataset,name,page,archived||verify)
      pages.push(digest(page))
      console.log(JSON.stringify({index,hash:page.hash}))
    }
    save(dataset,'summary',{plan:digest(spec),pages},verify)
  }finally{mask.close();undo()}
}
export function read(){
  const spec=get(dataset,'plan'),summary=get(dataset,'summary')
  same([spec.revision,spec.split,digest(spec),summary.pages.length],[revision,'search',summary.plan,27])
  return summary.pages.flatMap((hash,k)=>{
    const page=get(dataset,'batch-'+(184+k))
    same([page.index,digest(page),page.hash,page.key],[184+k,hash,digest(page.rows),spec.stamps[k].grid])
    return page.rows
  })
}
if(import.meta.main)extract(process.argv.includes('--verify'))
