// Label a completed SEARCH prefix only after the decision frame has been
// extracted through the same visibility boundary as the actual policy.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {version} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {sources,native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {replay} from './mistvale-evolution-inlet-selfplay-replay.mjs'
import {home,grid,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {observe} from './mistvale-evolution-inlet-rival-view.mjs'

const revision=version([...sources('mistvale-evolution-inlet-rival-data.mjs')].sort())
export const root=join(home,'rival-data',revision)
const eq=assert.deepEqual
export function labels(m,d,seat,chief,offset,round,choices){
  const hit=d.trace.slice(offset).find(([k,r,a])=>r<round+8&&k!==seat&&a.kind==='attack'&&a.target===chief)
  // -1 is the outside option: no direct strike in the window or no enemy winner.
  // -2 indicates an opponent outside the visible/known list, never a negative.
  const index=k=>k===undefined||k===null||k<0||k===seat?-1:
    choices.findIndex(t=>(seat+t.side)%m.players===k)
  const enemy=k=>index(k)===-1&&k!=null&&k>=0&&k!==seat?-2:index(k)
  return {threat:enemy(hit?.[0]),winner:enemy(d.result.winner),timeout:d.result.reason==='timeout'}
}
export function capture(M,mask,m,d){
  const frames=[]
  replay(M,mask,m,d,(_k,r,_a,start)=>start&&r===4,(v,_a,offset,seat,round)=>{
    const state=observe(M,v),chief=v.units.find(u=>!u.side&&u.type==='leader')
    if(state?.choices.length&&chief)frames.push({seat,offset,round,chief:chief.id,choices:state.choices})
    return seat===m.seats.at(-1)
  })
  const rows=frames.map(({seat,offset,round,chief,choices})=>({
    seat,offset,choices,...labels(m,d,seat,chief,offset,round,choices)}))
  return {i:m.i,n:m.players,terrain:m.terrain,rule:m.config.victory,
    limited:!!m.config.townLimits?.actions,fog:m.config.fog,hash:d.hash,rows}
}
function load(index){
  const stamp=get(grid,'batch-'+index),dir=join(grid,''+index,stamp.grid)
  const plan=get(dir,'plan'),rows=get(dir,'rows')
  eq([digest(plan),plan.config.split,plan.index,plan.maps.length,rows.length,digest(rows)],
    [stamp.grid,'search',index,36,108,stamp.hash])
  return {dir,plan,grid:stamp.grid,rows}
}
function batch(M,mask,stage){
  return stage.plan.maps.map(m=>{
    const j=stage.rows.findIndex(t=>t.i===m.i&&t.seat===0)
    const {one,link,receipt}=artifact(stage,j,'base'),d=one.data
    eq([receipt.repairs,d.terrain,d.repairs],[0,m.terrain,[]])
    for(const seat of m.seats){
      const r=stage.rows[j+seat]
      eq([r.i,r.seat,r.combat,r.links.base,r.results.base],[m.i,seat,d.combat,link,terminal(d,seat)])
    }
    return capture(M,mask,m,d)
  })
}
export function read(index,chain){
  const o=get(root,'page-'+index),stamp=get(grid,'batch-'+index)
  eq([o.index,o.chain,o.source,o.maps.length],[index,chain,stamp.grid,36])
  return o
}
export const plan={revision,split:'search',first:184,last:210,fitThrough:202,
  rule:'All 36 maps per page, V13.12 opening. At R4 predict first direct attacker on our commander before R12 and eventual opposing winner. A whole map has one vote.'}
export function run(mode,last=210){
  const verify=mode==='verify'
  assert.ok(['run','verify'].includes(mode)&&Number.isSafeInteger(last)&&last>=184&&last<=210)
  const unlock=verify?()=>{}:lock(root)
  let mask,undo
  try{
    save(root,'plan',plan,verify)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    let chain=digest(plan),total=0
    for(let index=184;index<=last;index++){
      const tag='page-'+index
      if(!verify&&existsSync(join(root,'STOP')))return
      let page
      if(!verify&&existsSync(join(root,tag+'.json')))page=read(index,chain)
      else{
        const s=load(index)
        page={index,chain,source:s.grid,maps:batch(M,mask,s)}
        save(root,tag,page,verify)
      }
      total+=page.maps.reduce((q,m)=>q+m.rows.length,0)
      chain=digest(page)
      console.log(index,total,chain)
    }
    if(last===210)save(root,'summary',{total,chain},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  run(process.argv[2]?.slice(2),process.argv[3]?Number(process.argv[3]):undefined)
}
