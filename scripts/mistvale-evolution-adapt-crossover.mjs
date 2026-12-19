// Paired crossover at the first proposed redeployment suppressed by
// the restricted role list. This is a retrospective training experiment.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {home} from './mistvale-evolution-adapt-stats.mjs'
import {setup as original} from './mistvale-evolution-adapt-games.mjs'
import {setup as restricted} from './mistvale-evolution-adapt-line-games.mjs'
import {eligible} from './mistvale-evolution-adapt-line.mjs'
import {evaluate} from './mistvale-evolution-adapt-situation.mjs'
import {posture} from './mistvale-evolution-adapt-play.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {finish} from './mistvale-evolution-detach-policy.mjs'
import {following} from './mistvale-evolution-pressure-hold.mjs'
const revision=version([import.meta.url,...['adapt-line','adapt-games','adapt-line-games','adapt-play',
  'adapt-situation','rendezvous-play','pressure-hold','detach-policy','maneuver-stage'].map(k=>'mistvale-evolution-'+k+'.mjs')])

export function gate(variant,first){
  return variant==='include'?first:!first
}
export function crossover(M,ctx,intent,variant,log){
  const P=masked(M),base=staged(P,ctx,intent,'both')
  let last,seen=false
  return finish(M,ctx,live=>{
    const s=evaluate(P,live,last)
    last=s
    const defend=posture(s,live.gold.length,'guard').protect
    let initial=true,driver=base(live)
    return {next(v=live){
      if(initial&&defend){
        initial=false
        const a=s.move
        if(M.moves(v,a.id,false).some(p=>!p.z&&p.x===a.x&&p.y===a.y)){
          let permit=eligible(s.deployment.role)
          if(!permit){
            permit=gate(variant,!seen)
            log.push({round:v.round,action:a,role:s.deployment.role,permit})
            seen=true
          }
          if(permit){
            driver=null
            ctx.notify({action:a,stage:'crossover',round:v.round})
            return a
          }
        }
      }
      driver??=following(M,ctx,{id:s.move.id,round:v.round},v,{planning:0,released:[]})
      return driver.next(v)
    }}
  },()=>{})
}
export function run(n,i,seat,verify=false){
  const a=original(n),b=restricted(n)
  const t=a.db.tasks.find(t=>t.i===i&&t.seat===seat),src=input()(t)
  const read=(db,arm)=>{
    const r=packed(join(db.dir,arm,i+'-'+seat+'.json.gz'))
    assert.equal(r.link,digest([r.request,r.game]))
    assert.equal(r.request,digest([db.key,t,src.proof,src.env.config.policy,arm]))
    return r.game.data
  }
  const yes=read(a,'guard'),no=read(b,'line')
  const offset=yes.trace.findIndex((q,j)=>JSON.stringify(q)!==JSON.stringify(no.trace[j]))
  assert.ok(offset>0)
  const plan={revision,n,i,seat,offset,base:[a.key,b.key],branches:[yes.hash,no.hash]}
  const key=digest(plan),dir=join(home,'crossover',key)
  write(dir,'plan',plan,verify)
  const M=runtime(),release=installKnownForts(M),intent=frozen().model.x
  const summary={key,offset,guard:terminal(yes,seat),line:terminal(no,seat)}
  try{
    for(const variant of ['include','exclude']){
      const file=join(dir,variant+'.json.gz')
      const log=[],repairs=[]
      const data=match(M,src.proof,ctx=>{
        const team=parent(ctx,src.env.config.policy)
        return checked(M,team,crossover(M,team,intent,variant,log),r=>repairs.push(r))
      })
      const prefix=variant==='include'?yes:no
      assert.deepEqual(data.trace.slice(0,offset+1),prefix.trace.slice(0,offset+1))
      assert.equal(data.combat,prefix.combat)
      assert.equal(log[0].round,prefix.trace[offset][1])
      assert.deepEqual(log[0].action,yes.trace[offset][2])
      for(const e of data.events)assert.deepEqual(data.trace[e.offset],[seat,e.round,e.action])
      const result=terminal(data,seat)
      const link=digest([key,variant,data,log,repairs])
      if(!verify&&!existsSync(file))compress(file,{data,log,repairs,link})
      assert.deepEqual(packed(file),{data,log,repairs,link})
      summary[variant]={result,repairs,first:log[0],windows:log.length,link}
      console.log(variant,result,log[0],log.length)
    }
    write(dir,'summary',summary,verify)
    console.log(key)
  }finally{release()}
}
if(import.meta.main)run(...process.argv.slice(2,5).map(Number),process.argv.includes('--verify'))
