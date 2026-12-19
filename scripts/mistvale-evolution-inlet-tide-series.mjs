// One counterfactual per eligible seat is sufficient. Both selectors
// observe exactly the same state until the first opportunity. A declined
// intervention follows the original player for the remainder of the game.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {opponent} from './mistvale-evolution-tideline-base.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {home,get,save,digest,grid,stage} from './mistvale-evolution-inlet-purse-data.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {rollout} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {loadModel} from './mistvale-evolution-inlet-tide-weights.mjs'
import {launch,scan} from './mistvale-evolution-inlet-tide-command.mjs'
import {report} from './mistvale-evolution-inlet-hex-react.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-tide-series.mjs')])
export const root=join(home,'tide-series',revision)
const exists=(d,k)=>existsSync(join(d,k+'.json'))
export function schedule(){
  const stages=[],maps=[]
  for(let index=205;index<=210;index++){
    const src=stage(index),dir=join(grid,String(index),src.stamp.grid)
    const group={plan:get(dir,'plan'),grid:src.stamp.grid,dir}
    stages.push(src.stamp.grid)
    for(const [i] of Map.groupBy(src.data.filter(t=>t.rule==='leaders'),t=>t.i)){
      const m=src.maps.get(i)
      assert.ok(m.config.townLimits.actions>0&&m.config.seed<0x80000000)
      maps.push({m,group,j:group.plan.tasks.findIndex(t=>t.i===i)})
    }
  }
  eq([maps.length,new Set(maps.map(t=>t.m.terrain)).size],[72,72])
  const model=loadModel()
  const plan={revision,engine:environment(),opponent,stages,split:'search',model:digest(model),
    purpose:'retrospective paired actions',primary:'intent vs V13.12',secondary:'first opportunity vs V13.12',
    maps:maps.map(({m})=>[m.i,m.terrain,m.players]),seats:216,window:[6,18]}
  return {maps,plan,model}
}
export function opportunities(M,mask,map,data,model){
  const g=open(map.config),decide=map.seats.map(()=>scan(M,model)),spots=map.seats.map(()=>null)
  const seen=new Set()
  try{
    eq([g.s.rng>>>0,data.terrain,data.repairs],[data.combat,map.terrain,[]])
    for(const [offset,[seat,round,a]] of data.trace.entries()){
      if(round>18||spots.every(Boolean))break
      eq([g.side,g.s.round],[seat,round])
      const tag=seat+'/'+round
      if(!spots[seat]&&round>=5&&!seen.has(tag)){
        seen.add(tag)
        const v=g.view()
        v.config.seed=0
        if(v.units.some(t=>!t.side&&t.type==='leader'&&t.hp>0)){
          const spot=mask.wrap(live=>({next:()=>decide[seat](live)}))(v).next(v)
          if(spot)spots[seat]={offset,spot}
        }
      }
      assert.ok(g.act(a))
    }
    return spots
  }finally{g.dispose()}
}
export function totals(rows){
  const paired=report(rows.map(t=>({base:t.base,ward:{y:t.any},formation:{y:t.intent}})))
  const count=f=>rows.filter(f).length
  return {n:rows.length,base:paired.base,timeout:paired.timeout,any:paired.ward,intent:paired.formation,
    offers:count(t=>t.pick),admit:count(t=>t.pick?.spot.admit),strict:count(t=>improves(t.base,t.any)),
    accepted:count(t=>improves(t.base,t.intent))}
}
function battle(M,mask,q,model,d,key,verify){
  const {m,group,j}=q,ref=artifact(group,j,'base')
  const found=opportunities(M,mask,m,ref.one.data,model)
  save(d,'choices',found,verify||exists(d,'choices'))
  const rows=m.seats.map(seat=>{
    const b=terminal(ref.one.data,seat),pick=found[seat]
    const row={i:m.i,n:m.players,seat,pick,original:ref.link,base:b}
    if(!pick)return {...row,link:ref.link,any:b,intent:b}
    const driver=(M,ctx,base,record)=>launch(M,ctx,base,record,model,false)
    const folder=join(d,'seat-'+seat)
    const raw=rollout(M,mask,m,seat,'any',folder,key,driver,ref,null,verify)
    const {one,receipt}=verified(folder,key,m,seat,'any')
    eq([one.observations,one.orders[seat].length,receipt.repairs],
      [[{offset:pick.offset,value:{stage:'intent',...pick.spot}}],1,0])
    eq(one.data.trace.slice(0,pick.offset),ref.one.data.trace.slice(0,pick.offset))
    eq(one.data.trace[pick.offset],[seat,pick.spot.round,pick.spot.op.action])
    return {...row,link:raw.link,any:raw.y,intent:pick.spot.admit?raw.y:b}
  })
  return {key,rows}
}
export function run(limit,verify){
  assert.ok(Number.isInteger(limit)&&limit>=1&&limit<=72)
  const release=verify?()=>{}:lock(root)
  let mask,undo,M
  try{
    const {plan,maps,model}=schedule()
    console.log(root)
    save(root,'plan',plan,verify)
    let chain=digest(plan)
    const rows=[]
    for(let j=0;j<limit;j++){
      const q=maps[j],d=join(root,'map-'+(j+1)),done=exists(d,'done')
      if(verify)assert.ok(done)
      if(!verify&&existsSync(join(root,'STOP')))return
      const ticket={chain,j,i:q.m.i,terrain:q.m.terrain},key=digest(ticket)
      save(d,'plan',ticket,verify||done)
      if(!M&&(verify||!done)){M=native();undo=installKnownForts(M);mask=protectedView(M)}
      const page=done&&!verify?get(d,'done'):battle(M,mask,q,model,d,key,verify)
      eq([page.key,page.rows.map(t=>[t.i,t.seat])],[key,q.m.seats.map(s=>[q.m.i,s])])
      save(d,'done',page,verify||done)
      rows.push(...page.rows);chain=digest(page)
      if(!done||j===limit-1)console.log(JSON.stringify({n:j+1,chain}))
    }
    if(limit===72){
      eq(rows.length,216)
      const summary={chain,all:totals(rows),players:[2,3,4].map(n=>totals(rows.filter(t=>t.n===n)))}
      save(root,'summary',summary,verify);console.log(JSON.stringify(summary))
    }
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main){
  assert.ok(['--verify','--run'].includes(process.argv[3]))
  run(Number(process.argv[2]),process.argv[3]==='--verify')
}
