import assert from 'node:assert/strict'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {native,sources,check} from './mistvale-evolution-toll-eval-control.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {runOne,validate,opponent} from './mistvale-evolution-tideline-base.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'
import {prefix} from './mistvale-evolution-inlet-finish-origin.mjs'

export const origin=join(home,'gap','3ec8cb971de9e601d9923b4edeb9798342faf038cbbcce3f99fe8f3628f17c02')
export const retry=join(home,'gap-retry','1ea8f7e15b102a9c37398c0fdd6eb6ec6be1202b12a7bc1e03dc1127d2f0bbd8')
export function baseline(j,arm,seat){
  const root=arm==='base'?origin:retry
  const ref=get(root,'map-'+j),dir=join(root,String(ref.i)),plan=get(dir,'plan'),rows=get(dir,'rows'),map=plan.map
  assert.deepEqual([ref.i,ref.key,ref.hash,plan.split],[map.i,digest(plan),digest(rows),'search'])
  validate([map],'search')
  const trial=verified(dir,ref.key,map,arm==='base'?null:seat,arm)
  assert.equal(trial.link,rows.find(t=>t.seat===seat).links[arm])
  return {map,trial}
}
function snapshot(M,mask,map,data,seat){
  const game=open(map.config),P=masked(visible(M)),shots=[],frames=[]
  let old=null,lord
  try{
    for(const [i,[k,r,a]] of data.trace.entries()){
      if(k===seat&&r!==old){
        old=r
        const v=game.view()
        v.config.seed=0
        const frame=mask.wrap(u=>({next(){
          const b=situation(P,u)
          if(!b)return
          const {lord:l,s,foes,friends}=b,d=P.distance
          lord=l.id
          const unit=u=>[u.id,u.type,u.x,u.y,u.hp,P.formation(u),d(u,l)]
          return {r,l:unit(l),gold:s.gold[0],bag:s.bag,forces:friends.length,
            near:friends.filter(t=>d(t,l)<=5).map(unit),foes:foes.map(f=>unit(f.u)),command:s.commands?.[0]}
        }}))(v).next(v)
        if(frame)frames.push(structuredClone(frame))
      }
      if(a.kind==='attack'&&a.target===lord){
        const units=game.s.units,enemy=units.find(t=>t.id===a.id),own=units.find(t=>t.id===lord),wep=M.stats(enemy).attacks[a.attack]
        const shot={i,r,k,enemy:[enemy.id,enemy.type,enemy.x,enemy.y],hp:own.hp,d:M.distance(enemy,own),magic:!!wep.magic,
          screen:units.filter(u=>M.canScreen(enemy,own,u)).map(t=>t.id)}
        game.act(a)
        shot.left=own.hp
        shots.push(shot)
      }else game.act(a)
    }
  }finally{game.dispose()}
  return {frames,shots}
}
export function run(verify=false){
  const m=native(),restore=installKnownForts(m),mask=protectedView(m)
  const plan={revision:version([...sources('mistvale-evolution-inlet-sanctum-origin.mjs')]),split:'search',engine:environment(),opponent,seat:1,arms:['base','guild','foundry','caravan','line']}
  const key=digest(plan),dir=join(home,'../inlet-sanctum-origin',key)
  write(dir,'plan',plan,verify)
  console.log(key)
  try{
    for(const name of plan.arms){
      const {map,trial:t}=baseline(1,name,plan.seat)
      assert.equal(map.i,432001)
      assert.deepEqual(check(m,map,t.one,name==='base'?null:plan.seat),t.receipt)
      const result=terminal(t.one.data,plan.seat)
      const report=snapshot(m,mask,map,t.one.data,plan.seat)
      console.log(name,result.rounds,report.frames.length,report.shots)
      write(dir,name,{name,link:t.link,result,...report},verify)
    }
  }finally{mask.close();restore()}
}
