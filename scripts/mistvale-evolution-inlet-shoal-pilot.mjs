// Paired SEARCH pilot. At most one launch per game, then let exactly
// the same V13.12 controller continue from the actual resulting state.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {opponent,validate} from './mistvale-evolution-tideline-base.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {home,get,digest,save,grid} from './mistvale-evolution-inlet-purse-data.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {rollout} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {reachable} from './mistvale-evolution-inlet-shoal-reach.mjs'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-shoal-pilot.mjs')])
export const root=join(home,'shoal-pilot',revision)
const arms=['direct','screen']
export function select(M,v,arm){
  const x=reachable(M,v)
  if(!x)return null
  const s=M.v4Visible(v),own=s.units.filter(t=>!t.side&&t.hp>0&&!t.guard&&!t.z)
  const enemies=s.units.filter(t=>t.side&&t.hp>0&&!t.guard&&!t.z)
  let best=null,score=0
  for(const p of x.mobile){
    if(!p.move||p.gain<=0||p.loss>.15)continue
    const u=own.find(t=>t.id===p.id),target=enemies.find(t=>t.id===p.target)
    if(!u||u.type==='leader'||!target)continue
    const spot={x:p.x,y:p.y,z:0},d=M.distance
    const cover=own.filter(t=>t!==u&&d(t,spot)<=2&&['armor','line'].includes(M.formation(t)))
    const danger=enemies.filter(t=>d(t,spot)<=M.stats(t).mp+M.stats(t).reach).length
    const support=x.mobile.filter(t=>t.target===p.target&&t.id!==p.id).length
    if(arm==='screen'&&(!cover.length||p.loss>.03||danger>4&&!support))continue
    const value=p.score+(arm==='screen'?Math.min(3,support)*4-2*danger:0)
    if(value>score){
      score=value;best={...p,score,cover:cover.length,danger,support}
    }
  }
  return best
}
export function controller(arm){
  return (M,ctx,base,record)=>{
    let used=false
    return v=>{
      if(used||v.round<6||v.round>20)return base(v)
      const choice=select(M,v,arm)
      if(!choice)return base(v)
      used=true
      record({stage:'launch',arm,choice,round:v.round})
      const {id,x,y,target,attack}=choice
      let step=0,turn
      return {next(state){
        const issue=action=>{
          ctx.notify({stage:'launch',action,round:state.round})
          return action
        }
        if(step===0){
          step++
          return issue({kind:'move',id,x,y,z:0})
        }
        if(step===1){
          step++
          const action={kind:'attack',id,target,attack}
          if(M.v1311Exchange(M.v4Visible(state),action))return issue(action)
        }
        turn??=base(state)
        return turn.next(state)
      }}
    }
  }
}
export function schedule(){
  const jobs=[]
  for(let index=205;index<=210;index++){
    const key=get(grid,'batch-'+index).grid,dir=join(grid,String(index),key),plan=get(dir,'plan')
    eq([digest(plan),plan.index,plan.config.split],[key,index,'search'])
    for(const limited of [false,true]){
      const map=plan.maps.find(t=>t.players===2&&t.config.victory==='leaders'&&!!t.config.townLimits?.actions===limited)
      const j=plan.tasks.findIndex(t=>t.i===map.i)
      jobs.push({map,j,group:{dir,plan,grid:key}})
    }
  }
  const maps=jobs.map(t=>t.map)
  validate(maps,'search')
  return {jobs,plan:{revision,split:'search',engine:environment(),opponent,arms,maps,
    selection:'First open and limited duel leaders map per 205-210 batch. Both seats, both executions, no exclusion.'}}
}
export function summarize(rows){
  const out={n:rows.length,base:rows.filter(t=>t.base.win).length}
  for(const a of arms){
    const count=f=>rows.filter(t=>f(t[a],t.base)).length
    out[a]={changed:count(t=>t.diff),fired:count(t=>t.orders===2),wins:count(t=>t.y.win),
      saved:count((t,b)=>!b.win&&t.y.win),lost:count((t,b)=>b.win&&!t.y.win),
      polish:count((t,b)=>b.win&&improves(b,t.y))}
  }
  out.available=rows.filter(t=>arms.some(a=>improves(t.base,t[a].y))).length
  return out
}
export function run(verify){
  const {jobs,plan}=schedule(),key=digest(plan),rows=[]
  const unlock=verify?()=>{}:lock(root)
  let undo,mask
  try{
    save(root,'plan',plan,verify)
    console.log(root)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    for(const {map,j,group} of jobs){
      if(!verify&&existsSync(join(root,'STOP')))return
      const ref=artifact(group,j,'base'),d=join(root,String(map.i)),done=existsSync(join(d,'page.json'))
      const page=[]
      for(const seat of map.seats){
        const base=terminal(ref.one.data,seat),row={i:map.i,seat,base,source:ref.link}
        for(const arm of arms){
          const r=rollout(M,mask,map,seat,arm,d,key,controller(arm),ref,null,verify,done)
          const {one,link}=verified(d,key,map,seat,arm)
          eq(r.link,link)
          if(!r.orders)eq(one.data.trace,ref.one.data.trace)
          else{
            const {offset}=one.orders[seat][0]
            eq(one.data.trace.slice(0,offset),ref.one.data.trace.slice(0,offset))
            eq(offset,one.observations[0].offset)
          }
          row[arm]={...r,launch:one.observations[0]?.value??null}
        }
        page.push(row)
      }
      save(d,'page',page,verify||done)
      rows.push(...page)
      console.log(JSON.stringify({n:rows.length,hash:digest(page)}))
    }
    const summary={key,hash:digest(rows),stats:summarize(rows)}
    save(root,'rows',rows,verify);save(root,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
